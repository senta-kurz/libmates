/**
 * Demo friends for testing the Home screen.
 *
 *   npm run db:demo-friends -- <your display name>   add/refresh demo friends for that account
 *   npm run db:demo-friends -- --remove              delete all demo users again
 *
 * Demo users get a random password nobody knows, so no one can log in as them.
 * "Studying" demo sessions go stale after 5 minutes without heartbeat. Run the script again to refresh them.
 * Emilia "just started" and sends you a nudge (toast on Home/Library within 20 s) unless you muted nudges.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

const DEMO_DOMAIN = "@demo.libmates.invalid";
const DEMO = [
  { name: "Mia", streak: 12, studyingMinutes: 65, seat: "study-02" },
  { name: "Tom", streak: 15, studyingMinutes: 55, seat: "study-05" },
  { name: "Manuel", streak: 14, studyingMinutes: 95, seat: "study-07" },
  {
    name: "Emilia",
    streak: 9,
    studyingMinutes: 2,
    seat: "study-08",
    nudge: true,
  },
  { name: "Thomas", streak: 7, studyingMinutes: null, seat: null },
  { name: "Lia", streak: 6, studyingMinutes: null, seat: null },
];

async function remove() {
  const { count } = await db.user.deleteMany({
    where: { email: { endsWith: DEMO_DOMAIN } },
  });
  console.log(`Removed ${count} demo users.`);
}

async function add(displayName: string) {
  const me = await db.user.findFirst({
    where: { displayName: { equals: displayName, mode: "insensitive" } },
    select: { id: true, displayName: true, nudgesMuted: true },
  });
  if (!me)
    throw new Error(
      `No user with display name "${displayName}". Register first, then run this again.`,
    );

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

    // Last study day = today, so the streak counts as current.
    const today = new Date(
      `${new Date(now).toISOString().slice(0, 10)}T00:00:00Z`,
    );
    await db.streak.upsert({
      where: { userId: user.id },
      update: { currentStreak: demo.streak, lastStudyDate: today },
      create: {
        userId: user.id,
        currentStreak: demo.streak,
        longestStreak: demo.streak,
        lastStudyDate: today,
      },
    });

    await db.studySession.deleteMany({
      where: { userId: user.id, endedAt: null },
    });
    await db.seat.updateMany({
      where: { occupiedBy: user.id },
      data: { occupiedBy: null },
    });
    if (demo.studyingMinutes !== null) {
      // Sit down only if the seat is free (a real user may be there).
      const { count } = await db.seat.updateMany({
        where: { id: demo.seat!, occupiedBy: null },
        data: { occupiedBy: user.id },
      });
      await db.studySession.create({
        data: {
          userId: user.id,
          seatId: count ? demo.seat : null,
          startedAt: new Date(now - demo.studyingMinutes * 60_000),
          lastHeartbeatAt: new Date(now),
        },
      });
    }

    const friendship = await db.friendship.upsert({
      where: { userId_friendId: { userId: user.id, friendId: me.id } },
      update: { status: "accepted" },
      create: { userId: user.id, friendId: me.id, status: "accepted" },
    });

    // Demo nudge: respects your mutes, but skips the 2-hour limit so every run can show one.
    if ("nudge" in demo && !me.nudgesMuted && !friendship.friendMuted) {
      await db.notification.create({
        data: {
          userId: me.id,
          actorId: user.id,
          type: "friend_started",
          message: `${demo.name} just started studying 📚`,
        },
      });
    }
  }
  console.log(
    `${DEMO.length} demo friends ready for ${me.displayName}. Studying status lasts 5 minutes; rerun to refresh.`,
  );
}

const arg = process.argv[2];
(arg === "--remove"
  ? remove()
  : arg
    ? add(arg)
    : Promise.reject(
        new Error(
          "Usage: npm run db:demo-friends -- <display name> | --remove",
        ),
      )
)
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
