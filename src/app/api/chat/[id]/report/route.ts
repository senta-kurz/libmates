import { getUserId } from "@/lib/auth";
import { canUseChat, listMessages, reportMessage } from "@/lib/chat";

/** Report someone else's chat message: it disappears for you at once (SPECS.md §5.3). */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/chat/[id]/report">,
) {
  const userId = await getUserId();
  if (!userId)
    return Response.json({ error: "Not signed in." }, { status: 401 });
  if (!(await canUseChat(userId))) {
    return Response.json(
      { error: "Join the community room to chat." },
      { status: 403 },
    );
  }
  const { id } = await ctx.params;
  if (!(await reportMessage(userId, id))) {
    return Response.json({ error: "Message not found." }, { status: 404 });
  }
  return Response.json({ messages: await listMessages(userId) });
}
