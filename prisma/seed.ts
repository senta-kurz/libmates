import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

async function main() {
  // Seats: 12 study desks (x/y map to a table in src/components/library/room.tsx; some are retired, see src/lib/seats.ts) + 4 lounge spots.
  const seats = [
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `study-${String(i + 1).padStart(2, "0")}`,
      zone: "study",
      x: i % 4,
      y: Math.floor(i / 4),
    })),
    ...Array.from({ length: 4 }, (_, i) => ({
      id: `lounge-${String(i + 1).padStart(2, "0")}`,
      zone: "lounge",
      x: i,
      y: 0,
    })),
  ];
  for (const seat of seats) {
    await db.seat.upsert({ where: { id: seat.id }, update: {}, create: seat });
  }

  const items = [
    {
      id: "item-streak-repair",
      name: "Streak Repair",
      type: "streak_repair",
      priceCoins: 50,
    },
    {
      id: "item-desk-plant",
      name: "Desk Plant",
      type: "desk_decoration",
      priceCoins: 20,
    },
    {
      id: "item-desk-lamp-gold",
      name: "Golden Lamp",
      type: "desk_decoration",
      priceCoins: 40,
    },
    {
      id: "item-theme-night",
      name: "Night Library",
      type: "room_theme",
      priceCoins: 100,
    },
  ] as const;
  for (const item of items) {
    await db.storeItem.upsert({
      where: { id: item.id },
      update: {},
      create: item,
    });
  }

  // Quests aren't seeded: src/lib/quests.ts creates them per period on its own.

  console.log(`Seeded ${seats.length} seats, ${items.length} store items.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
