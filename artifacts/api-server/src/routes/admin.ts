import { Router, type IRouter } from "express";
import { db, usersTable, conversationsTable, conversationMembersTable, messagesTable, callsTable, activityTable, adminsTable } from "@workspace/db";
import { eq, like, or, ilike, and, gte, count, inArray, desc } from "drizzle-orm";
import { requireAdmin } from "../middlewares/authMiddleware";
import {
  AdminLoginBody,
  AdminListUsersQueryParams,
  BanUserParams,
  BanUserBody,
  UnbanUserParams,
  AdminListConversationsQueryParams,
  AdminGetConversationMessagesParams,
  AdminGetConversationMessagesQueryParams,
  FlagConversationParams,
  FlagConversationBody,
  AdminDeleteMessageParams,
} from "@workspace/api-zod";
import { verifyPassword, createToken } from "../lib/auth";

const router: IRouter = Router();

router.post("/admin/login", async (req, res): Promise<void> => {
  const parsed = AdminLoginBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [admin] = await db.select().from(adminsTable).where(eq(adminsTable.username, parsed.data.username)).limit(1);
  if (!admin || !verifyPassword(parsed.data.password, admin.passwordHash)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = createToken({ adminId: admin.id, isAdmin: true });
  res.json({
    token,
    user: { id: admin.id, name: admin.username, phone: "admin", isOnline: true, isBanned: false, createdAt: admin.createdAt.toISOString() },
  });
});

router.get("/admin/stats", requireAdmin, async (req, res): Promise<void> => {
  const [totalUsersResult] = await db.select({ count: count() }).from(usersTable);
  const [activeUsersResult] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.isOnline, true));
  const [totalMessagesResult] = await db.select({ count: count() }).from(messagesTable);
  const [totalConversationsResult] = await db.select({ count: count() }).from(conversationsTable);
  const [totalCallsResult] = await db.select({ count: count() }).from(callsTable);
  const [flaggedConvsResult] = await db.select({ count: count() }).from(conversationsTable).where(eq(conversationsTable.isFlagged, true));
  const [bannedUsersResult] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.isBanned, true));

  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [msgs24hResult] = await db.select({ count: count() }).from(messagesTable).where(gte(messagesTable.createdAt, yesterday));

  res.json({
    totalUsers: Number(totalUsersResult.count),
    activeUsers: Number(activeUsersResult.count),
    totalMessages: Number(totalMessagesResult.count),
    totalConversations: Number(totalConversationsResult.count),
    totalCalls: Number(totalCallsResult.count),
    flaggedConversations: Number(flaggedConvsResult.count),
    bannedUsers: Number(bannedUsersResult.count),
    messagesLast24h: Number(msgs24hResult.count),
  });
});

router.get("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminListUsersQueryParams.safeParse(req.query);
  const search = params.success ? params.data.search : undefined;
  const page = params.success ? (params.data.page ?? 1) : 1;
  const limit = params.success ? (params.data.limit ?? 20) : 20;
  const offset = (page - 1) * limit;

  let whereClause = undefined;
  if (search) {
    whereClause = or(ilike(usersTable.name, `%${search}%`), ilike(usersTable.phone, `%${search}%`));
  }

  const [totalResult] = await db.select({ count: count() }).from(usersTable).where(whereClause);
  const users = await db.select().from(usersTable).where(whereClause).limit(limit).offset(offset);

  res.json({
    users: users.map(({ passwordHash: _, ...u }) => u),
    total: Number(totalResult.count),
    page,
    limit,
  });
});

router.post("/admin/users/:userId/ban", requireAdmin, async (req, res): Promise<void> => {
  const params = BanUserParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = BanUserBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const [user] = await db.update(usersTable)
    .set({ isBanned: true, banReason: body.data.reason })
    .where(eq(usersTable.id, params.data.userId))
    .returning();

  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  await db.insert(activityTable).values({
    type: "user_banned",
    description: `User ${user.name} was banned: ${body.data.reason}`,
    userId: user.id,
  });

  const { passwordHash: _, ...safeUser } = user;
  res.json(safeUser);
});

router.post("/admin/users/:userId/unban", requireAdmin, async (req, res): Promise<void> => {
  const params = UnbanUserParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [user] = await db.update(usersTable)
    .set({ isBanned: false, banReason: null })
    .where(eq(usersTable.id, params.data.userId))
    .returning();

  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  const { passwordHash: _, ...safeUser } = user;
  res.json(safeUser);
});

router.get("/admin/conversations", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminListConversationsQueryParams.safeParse(req.query);
  const page = params.success ? (params.data.page ?? 1) : 1;
  const limit = params.success ? (params.data.limit ?? 20) : 20;
  const offset = (page - 1) * limit;
  const flagged = params.success ? params.data.flagged : undefined;

  let whereClause = undefined;
  if (flagged === true) whereClause = eq(conversationsTable.isFlagged, true);

  const [totalResult] = await db.select({ count: count() }).from(conversationsTable).where(whereClause);
  const convs = await db.select().from(conversationsTable).where(whereClause).orderBy(desc(conversationsTable.createdAt)).limit(limit).offset(offset);

  const fullConvs = await Promise.all(convs.map(async (conv) => {
    const memberRows = await db.select().from(conversationMembersTable).where(eq(conversationMembersTable.conversationId, conv.id));
    const memberIds = memberRows.map(m => m.userId);
    const members = memberIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, memberIds)) : [];
    const safeMembers = members.map(({ passwordHash: _, ...m }) => m);

    const [lastMsg] = await db.select().from(messagesTable)
      .where(eq(messagesTable.conversationId, conv.id))
      .orderBy(desc(messagesTable.createdAt))
      .limit(1);

    return { ...conv, members: safeMembers, lastMessage: lastMsg ?? undefined, unreadCount: 0 };
  }));

  res.json({ conversations: fullConvs, total: Number(totalResult.count), page, limit });
});

router.get("/admin/conversations/:conversationId/messages", requireAdmin, async (req, res): Promise<void> => {
  const pathParams = AdminGetConversationMessagesParams.safeParse(req.params);
  if (!pathParams.success) { res.status(400).json({ error: pathParams.error.message }); return; }

  const queryParams = AdminGetConversationMessagesQueryParams.safeParse(req.query);
  const page = queryParams.success ? (queryParams.data.page ?? 1) : 1;
  const limit = queryParams.success ? (queryParams.data.limit ?? 50) : 50;
  const offset = (page - 1) * limit;

  const [totalResult] = await db.select({ count: count() }).from(messagesTable).where(eq(messagesTable.conversationId, pathParams.data.conversationId));
  const msgs = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, pathParams.data.conversationId))
    .orderBy(desc(messagesTable.createdAt))
    .limit(limit).offset(offset);

  const withSenders = await Promise.all(msgs.map(async (msg) => {
    const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, msg.senderId)).limit(1);
    const { passwordHash: _, ...safeSender } = sender ?? {} as any;
    return { ...msg, sender: sender ? safeSender : undefined };
  }));

  res.json({ messages: withSenders.reverse(), total: Number(totalResult.count), page, limit });
});

router.post("/admin/conversations/:conversationId/flag", requireAdmin, async (req, res): Promise<void> => {
  const params = FlagConversationParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = FlagConversationBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const [conv] = await db.update(conversationsTable)
    .set({ isFlagged: true, flagReason: body.data.reason })
    .where(eq(conversationsTable.id, params.data.conversationId))
    .returning();

  if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }

  await db.insert(activityTable).values({
    type: "conversation_flagged",
    description: `Conversation #${conv.id} flagged: ${body.data.reason}`,
  });

  const memberRows = await db.select().from(conversationMembersTable).where(eq(conversationMembersTable.conversationId, conv.id));
  const memberIds = memberRows.map(m => m.userId);
  const members = memberIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, memberIds)) : [];
  const safeMembers = members.map(({ passwordHash: _, ...m }) => m);

  res.json({ ...conv, members: safeMembers, unreadCount: 0 });
});

router.delete("/admin/messages/:messageId", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminDeleteMessageParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  await db.update(messagesTable).set({ isDeleted: true, content: "[Deleted by admin]" }).where(eq(messagesTable.id, params.data.messageId));
  res.sendStatus(204);
});

router.get("/admin/activity", requireAdmin, async (req, res): Promise<void> => {
  const events = await db.select().from(activityTable).orderBy(desc(activityTable.createdAt)).limit(100);
  res.json(events);
});

export default router;
