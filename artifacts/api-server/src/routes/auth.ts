import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, createToken } from "../lib/auth";
import { RegisterBody, LoginBody } from "@workspace/api-zod";
import { activityTable } from "@workspace/db";

const router: IRouter = Router();

router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { phone, name, password, avatarUrl } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.phone, phone)).limit(1);
  if (existing.length > 0) {
    res.status(400).json({ error: "Phone number already registered" });
    return;
  }

  const [user] = await db.insert(usersTable).values({
    phone,
    name,
    passwordHash: hashPassword(password),
    avatarUrl: avatarUrl ?? null,
    isOnline: true,
  }).returning();

  await db.insert(activityTable).values({
    type: "user_registered",
    description: `${name} registered (${phone})`,
    userId: user.id,
  });

  const token = createToken({ userId: user.id });
  const { passwordHash: _, ...safeUser } = user;
  res.status(201).json({ token, user: { ...safeUser, isBanned: safeUser.isBanned ?? false } });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { phone, password } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.phone, phone)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  if (user.isBanned) {
    res.status(403).json({ error: "Account is banned" });
    return;
  }

  await db.update(usersTable).set({ isOnline: true, lastSeenAt: new Date() }).where(eq(usersTable.id, user.id));

  const token = createToken({ userId: user.id });
  const { passwordHash: _, ...safeUser } = user;
  res.json({ token, user: { ...safeUser, isOnline: true } });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { verifyToken } = await import("../lib/auth");
  const token = authHeader.slice(7);
  const payload = verifyToken(token);
  if (!payload?.userId) {
    res.status(401).json({ error: "Invalid token" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, payload.userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const { passwordHash: _, ...safeUser } = user;
  res.json(safeUser);
});

export default router;
