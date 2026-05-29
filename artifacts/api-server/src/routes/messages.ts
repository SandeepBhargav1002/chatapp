import { Router, type IRouter } from "express";
import { db, messagesTable, usersTable, conversationMembersTable } from "@workspace/db";
import { eq, and, desc, lt, ne } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";
import { ListMessagesParams, ListMessagesQueryParams, SendMessageParams, SendMessageBody, DeleteMessageParams, MarkMessageReadParams } from "@workspace/api-zod";
import { Request } from "express";
import { activityTable } from "@workspace/db";
import { sendPushNotifications } from "../lib/pushNotifications";

const router: IRouter = Router();

async function messageWithSender(msg: typeof messagesTable.$inferSelect) {
  const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, msg.senderId)).limit(1);
  const { passwordHash: _, ...safeSender } = sender ?? {} as any;
  return { ...msg, sender: sender ? safeSender : undefined };
}

router.get("/conversations/:conversationId/messages", requireAuth, async (req, res): Promise<void> => {
  const pathParams = ListMessagesParams.safeParse(req.params);
  if (!pathParams.success) { res.status(400).json({ error: pathParams.error.message }); return; }

  const query = ListMessagesQueryParams.safeParse(req.query);
  const limit = query.success ? (query.data.limit ?? 50) : 50;
  const before = query.success ? query.data.before : undefined;

  const conditions = [eq(messagesTable.conversationId, pathParams.data.conversationId)];
  if (before) conditions.push(lt(messagesTable.id, before));

  const msgs = await db.select().from(messagesTable)
    .where(and(...conditions))
    .orderBy(desc(messagesTable.createdAt))
    .limit(limit);

  const withSenders = await Promise.all(msgs.map(messageWithSender));
  res.json(withSenders.reverse());
});

router.post("/conversations/:conversationId/messages", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const pathParams = SendMessageParams.safeParse(req.params);
  if (!pathParams.success) { res.status(400).json({ error: pathParams.error.message }); return; }

  const body = SendMessageBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const userId = req.userId!;
  const [msg] = await db.insert(messagesTable).values({
    conversationId: pathParams.data.conversationId,
    senderId: userId,
    content: body.data.content,
    type: body.data.type,
    mediaUrl: body.data.mediaUrl ?? null,
  }).returning();

  await db.insert(activityTable).values({
    type: "message_sent",
    description: `Message sent in conversation #${pathParams.data.conversationId}`,
    userId,
  });

  const full = await messageWithSender(msg);
  res.status(201).json(full);

  const sender = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const senderName = sender[0]?.name ?? "Someone";

  const recipients = await db
    .select({ pushToken: usersTable.pushToken })
    .from(conversationMembersTable)
    .innerJoin(usersTable, eq(usersTable.id, conversationMembersTable.userId))
    .where(and(
      eq(conversationMembersTable.conversationId, pathParams.data.conversationId),
      ne(conversationMembersTable.userId, userId)
    ));

  const tokens = recipients.map(r => r.pushToken).filter(Boolean) as string[];
  if (tokens.length > 0) {
    sendPushNotifications(tokens.map(token => ({
      to: token,
      title: senderName,
      body: body.data.content,
      sound: "default" as const,
      data: { conversationId: pathParams.data.conversationId },
    }))).catch(() => {});
  }
});

router.delete("/messages/:messageId", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const params = DeleteMessageParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [msg] = await db.select().from(messagesTable).where(eq(messagesTable.id, params.data.messageId)).limit(1);
  if (!msg) { res.status(404).json({ error: "Message not found" }); return; }
  if (msg.senderId !== req.userId) { res.status(403).json({ error: "Not authorized" }); return; }

  await db.update(messagesTable).set({ isDeleted: true, content: "This message was deleted" }).where(eq(messagesTable.id, params.data.messageId));
  res.sendStatus(204);
});

router.post("/messages/:messageId/read", requireAuth, async (req, res): Promise<void> => {
  const params = MarkMessageReadParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [msg] = await db.update(messagesTable).set({ isRead: true }).where(eq(messagesTable.id, params.data.messageId)).returning();
  if (!msg) { res.status(404).json({ error: "Message not found" }); return; }
  const full = await messageWithSender(msg);
  res.json(full);
});

export default router;
