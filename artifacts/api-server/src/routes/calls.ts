import { Router, type IRouter } from "express";
import { db, callsTable, usersTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";
import { InitiateCallBody, UpdateCallParams, UpdateCallBody } from "@workspace/api-zod";
import { Request } from "express";
import { activityTable } from "@workspace/db";
import { sendPushNotifications } from "../lib/pushNotifications";

const router: IRouter = Router();

async function callWithUsers(call: typeof callsTable.$inferSelect) {
  const [caller] = await db.select().from(usersTable).where(eq(usersTable.id, call.callerId)).limit(1);
  const [receiver] = await db.select().from(usersTable).where(eq(usersTable.id, call.receiverId)).limit(1);
  const { passwordHash: _c, ...safeCaller } = caller ?? {} as any;
  const { passwordHash: _r, ...safeReceiver } = receiver ?? {} as any;
  return { ...call, caller: caller ? safeCaller : undefined, receiver: receiver ? safeReceiver : undefined };
}

router.post("/calls", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const userId = req.userId!;
  const body = InitiateCallBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const [call] = await db.insert(callsTable).values({
    callerId: userId,
    receiverId: body.data.receiverId,
    type: body.data.type,
    status: "ringing",
  }).returning();

  await db.insert(activityTable).values({
    type: "call_started",
    description: `${body.data.type} call initiated`,
    userId,
  });

  const full = await callWithUsers(call);
  res.status(201).json(full);

  const [caller] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const [receiver] = await db.select({ pushToken: usersTable.pushToken }).from(usersTable).where(eq(usersTable.id, body.data.receiverId)).limit(1);
  if (receiver?.pushToken) {
    sendPushNotifications([{
      to: receiver.pushToken,
      title: `Incoming ${body.data.type} call`,
      body: `${caller?.name ?? "Someone"} is calling you`,
      sound: "default",
      data: { type: "incoming_call", callId: call.id, callerName: caller?.name ?? "", callType: body.data.type },
    }]).catch(() => {});
  }
});

router.get("/calls", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const userId = req.userId!;
  const calls = await db.select().from(callsTable)
    .where(or(eq(callsTable.callerId, userId), eq(callsTable.receiverId, userId)));

  const withUsers = await Promise.all(calls.map(callWithUsers));
  res.json(withUsers);
});

router.patch("/calls/:callId", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateCallParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const body = UpdateCallBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const updates: Record<string, unknown> = { status: body.data.status };
  if (body.data.status === "active") updates.startedAt = new Date();
  if (body.data.status === "ended") {
    updates.endedAt = new Date();
    const [existing] = await db.select().from(callsTable).where(eq(callsTable.id, params.data.callId)).limit(1);
    if (existing?.startedAt) {
      updates.durationSeconds = Math.floor((Date.now() - new Date(existing.startedAt).getTime()) / 1000);
    }
  }

  const [call] = await db.update(callsTable).set(updates).where(eq(callsTable.id, params.data.callId)).returning();
  if (!call) { res.status(404).json({ error: "Call not found" }); return; }
  const full = await callWithUsers(call);
  res.json(full);
});

export default router;
