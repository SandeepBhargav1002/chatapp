import { Router, type IRouter } from "express";
import { db, usersTable, conversationsTable, conversationMembersTable, messagesTable } from "@workspace/db";
import { eq, and, inArray, desc } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";
import { CreateConversationBody, CreateGroupBody, AddGroupMemberBody, RemoveGroupMemberBody, GetConversationParams, AddGroupMemberParams, RemoveGroupMemberParams } from "@workspace/api-zod";
import { Request } from "express";
import { activityTable } from "@workspace/db";

const router: IRouter = Router();

async function getConversationWithDetails(convId: number, userId?: number) {
  const conv = await db.select().from(conversationsTable).where(eq(conversationsTable.id, convId)).limit(1);
  if (!conv[0]) return null;

  const memberRows = await db.select().from(conversationMembersTable).where(eq(conversationMembersTable.conversationId, convId));
  const memberIds = memberRows.map(m => m.userId);
  const members = memberIds.length > 0
    ? await db.select().from(usersTable).where(inArray(usersTable.id, memberIds))
    : [];

  const lastMessages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, convId))
    .orderBy(desc(messagesTable.createdAt))
    .limit(1);

  const safeMembers = members.map(({ passwordHash: _, ...m }) => m);

  let unreadCount = 0;
  if (userId) {
    const unreadMsgs = await db.select().from(messagesTable)
      .where(and(eq(messagesTable.conversationId, convId), eq(messagesTable.isRead, false)));
    unreadCount = unreadMsgs.filter(m => m.senderId !== userId).length;
  }

  const lastMsg = lastMessages[0];
  let lastMessageData = undefined;
  if (lastMsg) {
    const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, lastMsg.senderId)).limit(1);
    const { passwordHash: _, ...safeSender } = sender ?? { passwordHash: "" } as any;
    lastMessageData = { ...lastMsg, sender: sender ? safeSender : undefined };
  }

  return {
    ...conv[0],
    members: safeMembers,
    lastMessage: lastMessageData,
    unreadCount,
  };
}

router.get("/conversations", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const userId = req.userId!;
  const memberRows = await db.select().from(conversationMembersTable).where(eq(conversationMembersTable.userId, userId));
  const convIds = memberRows.map(m => m.conversationId);

  if (convIds.length === 0) {
    res.json([]);
    return;
  }

  const convs = await Promise.all(convIds.map(id => getConversationWithDetails(id, userId)));
  const validConvs = convs.filter(Boolean);
  validConvs.sort((a, b) => {
    const aTime = a?.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
    const bTime = b?.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
    return bTime - aTime;
  });

  res.json(validConvs);
});

router.post("/conversations", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const userId = req.userId!;
  const parsed = CreateConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { participantId } = parsed.data;

  const myMemberships = await db.select().from(conversationMembersTable).where(eq(conversationMembersTable.userId, userId));
  const theirMemberships = await db.select().from(conversationMembersTable).where(eq(conversationMembersTable.userId, participantId));

  const myConvIds = new Set(myMemberships.map(m => m.conversationId));
  const sharedConvIds = theirMemberships.filter(m => myConvIds.has(m.conversationId)).map(m => m.conversationId);

  for (const convId of sharedConvIds) {
    const conv = await db.select().from(conversationsTable).where(and(eq(conversationsTable.id, convId), eq(conversationsTable.isGroup, false))).limit(1);
    if (conv[0]) {
      const details = await getConversationWithDetails(convId, userId);
      res.status(201).json(details);
      return;
    }
  }

  const [conv] = await db.insert(conversationsTable).values({ isGroup: false }).returning();
  await db.insert(conversationMembersTable).values([
    { conversationId: conv.id, userId },
    { conversationId: conv.id, userId: participantId },
  ]);

  const details = await getConversationWithDetails(conv.id, userId);
  res.status(201).json(details);
});

router.get("/conversations/:conversationId", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const params = GetConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const details = await getConversationWithDetails(params.data.conversationId, req.userId);
  if (!details) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  res.json(details);
});

router.post("/groups", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const userId = req.userId!;
  const parsed = CreateGroupBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { name, memberIds, avatarUrl } = parsed.data;

  const [conv] = await db.insert(conversationsTable).values({ name, isGroup: true, avatarUrl: avatarUrl ?? null }).returning();
  const allMemberIds = Array.from(new Set([userId, ...memberIds]));
  await db.insert(conversationMembersTable).values(allMemberIds.map(uid => ({ conversationId: conv.id, userId: uid })));

  const details = await getConversationWithDetails(conv.id, userId);
  res.status(201).json(details);
});

router.post("/groups/:groupId/members", requireAuth, async (req, res): Promise<void> => {
  const params = AddGroupMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = AddGroupMemberBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const existing = await db.select().from(conversationMembersTable)
    .where(and(eq(conversationMembersTable.conversationId, params.data.groupId), eq(conversationMembersTable.userId, body.data.userId)));
  if (existing.length === 0) {
    await db.insert(conversationMembersTable).values({ conversationId: params.data.groupId, userId: body.data.userId });
  }
  const details = await getConversationWithDetails(params.data.groupId);
  if (!details) { res.status(404).json({ error: "Group not found" }); return; }
  res.json(details);
});

router.delete("/groups/:groupId/members", requireAuth, async (req, res): Promise<void> => {
  const params = RemoveGroupMemberParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = RemoveGroupMemberBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  await db.delete(conversationMembersTable)
    .where(and(eq(conversationMembersTable.conversationId, params.data.groupId), eq(conversationMembersTable.userId, body.data.userId)));
  const details = await getConversationWithDetails(params.data.groupId);
  if (!details) { res.status(404).json({ error: "Group not found" }); return; }
  res.json(details);
});

export default router;
