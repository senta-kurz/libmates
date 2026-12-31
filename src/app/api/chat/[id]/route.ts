import { getUserId } from "@/lib/auth";
import { canUseChat, deleteOwnMessage, listMessages } from "@/lib/chat";

/** Delete one of your own chat messages (SPECS.md §5.3). */
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/chat/[id]">,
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
  if (!(await deleteOwnMessage(userId, id))) {
    return Response.json({ error: "Message not found." }, { status: 404 });
  }
  return Response.json({ messages: await listMessages(userId) });
}
