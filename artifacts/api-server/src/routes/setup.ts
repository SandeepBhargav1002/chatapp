import { Router, type IRouter } from "express";
import { db, adminsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword } from "../lib/auth";

const router: IRouter = Router();

router.post("/admin/setup", async (req, res): Promise<void> => {
  if (process.env.NODE_ENV !== "development") {
    res.status(403).json({ error: "Setup only available in development" });
    return;
  }

  const existing = await db.select().from(adminsTable).where(eq(adminsTable.username, "admin")).limit(1);
  if (existing.length > 0) {
    res.json({ message: "Admin already exists" });
    return;
  }

  await db.insert(adminsTable).values({
    username: "admin",
    passwordHash: hashPassword("admin123"),
  });

  res.json({ message: "Admin seeded: username=admin password=admin123" });
});

export default router;
