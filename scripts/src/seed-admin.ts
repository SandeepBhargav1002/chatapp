import { db, adminsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const SECRET = process.env.SESSION_SECRET ?? "dev-secret-change-in-prod";

function hashPassword(password: string): string {
  return crypto.createHmac("sha256", SECRET).update(password).digest("hex");
}

async function seedAdmin() {
  const username = "admin";
  const password = "admin123";

  const existing = await db.select().from(adminsTable).where(eq(adminsTable.username, username)).limit(1);
  if (existing.length > 0) {
    console.log("Admin already exists, skipping seed.");
    process.exit(0);
  }

  await db.insert(adminsTable).values({
    username,
    passwordHash: hashPassword(password),
  });

  console.log(`Admin seeded: username=${username} password=${password}`);
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
