import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Data export (SPECS.md §7, GDPR Art. 15/20): everything LibMates stores about the signed-in user, as a JSON
 * download. The password hash is left out.
 */
export async function GET() {
  const userId = await getUserId();
  if (!userId)
    return Response.json({ error: "Not signed in." }, { status: 401 });

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      avatar: true,
      dateOfBirth: true,
      coins: true,
      tickets: true,
      theme: true,
      timeZone: true,
      nudgesMuted: true,
      deskLayout: true,
      consentedAt: true,
      createdAt: true,
      streak: {
        select: {
          currentStreak: true,
          longestStreak: true,
          lastStudyDate: true,
        },
      },
      seat: { select: { id: true } },
      friendshipsSent: {
        select: {
          status: true,
          createdAt: true,
          friend: { select: { displayName: true } },
        },
      },
      friendshipsReceived: {
        select: {
          status: true,
          createdAt: true,
          user: { select: { displayName: true } },
        },
      },
      sessions: {
        orderBy: { startedAt: "asc" },
        select: {
          seatId: true,
          startedAt: true,
          endedAt: true,
          durationMinutes: true,
          breakSeconds: true,
          longestStretchSeconds: true,
        },
      },
      challenges: {
        select: {
          joinedAt: true,
          progress: true,
          rewardedAt: true,
          challenge: {
            select: { title: true, description: true, deadline: true },
          },
        },
      },
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          body: true,
          createdAt: true,
          deletedAt: true,
          reported: true,
        },
      },
      messageReports: {
        select: { createdAt: true, message: { select: { body: true } } },
      },
      notifications: {
        orderBy: { createdAt: "asc" },
        select: { type: true, message: true, read: true, createdAt: true },
      },
      items: {
        select: {
          quantity: true,
          equipped: true,
          item: { select: { name: true, type: true } },
        },
      },
      transactions: {
        orderBy: { createdAt: "asc" },
        select: { amount: true, reason: true, refId: true, createdAt: true },
      },
    },
  });
  if (!user) return Response.json({ error: "Not found." }, { status: 404 });

  const date = new Date().toISOString().slice(0, 10);
  return new Response(
    JSON.stringify({ exportedAt: new Date().toISOString(), ...user }, null, 2),
    {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="libmates-data-${date}.json"`,
        "Cache-Control": "no-store",
      },
    },
  );
}
