import { getUserId } from "@/lib/auth";
import {
  canUseChat,
  cleanBody,
  listMessages,
  MAX_MESSAGE_LENGTH,
  postMessage,
} from "@/lib/chat";

/** Community Room chat (SPECS.md §5.3). Only users in the Community Room may read or write: everyone else gets 403. */
async function chatUser() {
  const userId = await getUserId();
  if (!userId)
    return {
      error: Response.json({ error: "Not signed in." }, { status: 401 }),
    };
  if (!(await canUseChat(userId))) {
    return {
      error: Response.json(
        { error: "Join the community room to chat." },
        { status: 403 },
      ),
    };
  }
  return { userId };
}

export async function GET() {
  const { userId, error } = await chatUser();
  if (error) return error;
  return Response.json({ messages: await listMessages(userId) });
}

export async function POST(request: Request) {
  const { userId, error } = await chatUser();
  if (error) return error;
  const data = await request.json().catch(() => null);
  const body = cleanBody(data?.body);
  if (!body) {
    return Response.json(
      { error: `Messages need 1 to ${MAX_MESSAGE_LENGTH} characters.` },
      { status: 400 },
    );
  }
  if (!(await postMessage(userId, body))) {
    return Response.json({ error: "Slow down a little." }, { status: 429 });
  }
  return Response.json(
    { messages: await listMessages(userId) },
    { status: 201 },
  );
}
