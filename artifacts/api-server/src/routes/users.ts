import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, ilike, or } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";
import { UpdateUserStatusBody, GetUserParams, UpdateUserStatusParams, ListUsersQueryParams, RegisterPushTokenBody } from "@workspace/api-zod";
import { Request } from "express";

const router: IRouter = Router();

router.get("/users", requireAuth, async (req, res): Promise<void> => {
  const params = ListUsersQueryParams.safeParse(req.query);
  const search = params.success ? params.data.search : undefined;

  let users;
  if (search) {
    users = await db.select().from(usersTable).where(
      or(ilike(usersTable.name, `%${search}%`), ilike(usersTable.phone, `%${search}%`))
    ).limit(50);
  } else {
    users = await db.select().from(usersTable).limit(50);
  }

  res.json(users.map(({ passwordHash: _, ...u }) => u));
});

router.get("/users/:userId", requireAuth, async (req, res): Promise<void> => {
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const { passwordHash: _, ...safeUser } = user;
  res.json(safeUser);
});

router.put("/users/push-token", requireAuth, async (req: Request & { userId?: number }, res): Promise<void> => {
  const body = RegisterPushTokenBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  await db.update(usersTable)
    .set({ pushToken: body.data.token })
    .where(eq(usersTable.id, req.userId!));
  res.json({ message: "Push token registered" });
});

router.patch("/users/:userId/status", requireAuth, async (req, res): Promise<void> => {
  const pathParams = UpdateUserStatusParams.safeParse(req.params);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }
  const body = UpdateUserStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [user] = await db.update(usersTable)
    .set({ isOnline: body.data.isOnline, status: body.data.status ?? null, lastSeenAt: new Date() })
    .where(eq(usersTable.id, pathParams.data.userId))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const { passwordHash: _, ...safeUser } = user;
  res.json(safeUser);
});

export default router;
