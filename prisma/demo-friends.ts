/**
 * Demo friends for testing the Home screen.
 *
 *   npm run db:demo-friends -- <your display name>   add/refresh demo friends for that account
 *   npm run db:demo-friends -- --remove              delete all demo users again
 *
 * Demo users get a random password nobody knows, so no one can log in as them.
 * "Studying" demo sessions go stale after 5 minutes without heartbeat. Run the script again to refresh them.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }) });

const DEMO_DOMAIN = "@demo.libmates.invalid";
const DEMO = [
  { name: "Mia", streak: 12, studyingMinutes: 65 },
  { name: "Tom", streak: 15, studyingMinutes: 55 },
  { name: "Manuel", streak: 14, studyingMinutes: 95 },
  { name: "Emilia", streak: 9, studyingMinutes: 35 },
  { name: "Thomas", streak: 7, studyingMinutes: null },
  { name: "Lia", streak: 6, studyingMinutes: null },
];

async function remove() {
  const { count } = await db.user.deleteMany({ where: { email: { endsWith: DEMO_DOMAIN } } });
  console.log(`Removed ${count} demo users.`);
}

async function add(displayName: string) {
  const me = await db.user.findFirst({
    where: { displayName: { equals: displayName, mode: "insensitive" } },
    select: { id: true, displayName: true },
  });
  if (!me) throw new Error(`No user with display name "${displayName}". Register first, then run this again.`);

  const now = Date.now();
  for (const demo of DEMO) {
    const email = `${demo.name.toLowerCase()}${DEMO_DOMAIN}`;
    const user = await db.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        displayName: demo.name,
        passwordHash: await bcrypt.hash(randomUUID(), 10),
        dateOfBirth: new Date("2000-01-01"),
        consentedAt: new Date(),
      },
    });

    await db.streak.upsert({
      where: { userId: user.id },
      update: { currentStreak: demo.streak },
      create: { userId: user.id, currentStreak: demo.streak, longestStreak: demo.streak },
    });

    await db.studySession.deleteMany({ where: { userId: user.id, endedAt: null } });
    if (demo.studyingMinutes !== null) {
      await db.studySession.create({
        data: { userId: user.id, startedAt: new Date(now - demo.studyingMinutes * 60_000), lastHeartbeatAt: new Date(now) },
      });
    }

    await db.friendship.upsert({
      where: { userId_friendId: { userId: user.id, friendId: me.id } },
      update: { status: "accepted" },
      create: { userId: user.id, friendId: me.id, status: "accepted" },
    });
  }
  console.log(`${DEMO.length} demo friends ready for ${me.displayName}. Studying status lasts 5 minutes; rerun to refresh.`);
}

const arg = process.argv[2];
(arg === "--remove" ? remove() : arg ? add(arg) : Promise.reject(new Error("Usage: npm run db:demo-friends -- <display name> | --remove")))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
