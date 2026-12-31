"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { ChatMessage } from "@/lib/chat";
import { Avatar } from "./avatar";

/** Same limit as the server (src/lib/chat.ts); duplicated so this client file doesn't import server code. */
const MAX_LENGTH = 500;
/** SPECS.md §8: chat updates within about 5 s. */
const POLL_MS = 4_000;
const EMOJIS = [
  "😀",
  "😂",
  "🥲",
  "😅",
  "😎",
  "🤓",
  "😴",
  "🤯",
  "👍",
  "👏",
  "🙌",
  "💪",
  "🔥",
  "✨",
  "📚",
  "☕",
  "🎉",
  "❤️",
];

type Props = {
  /** True while the user has a study session: only then can they read and write (SPECS.md §5.3). */
  enabled: boolean;
};

/**
 * Community Room chat (SPECS.md §5.3, design/Community Room 3.png): a "Chat" button bottom left that opens the chat
 * panel. Without a study session it shows a teaser instead. Polls while open and the tab is visible. Mount it with
 * `key={String(enabled)}` so the panel closes when the session ends.
 */
export function ChatPanel({ enabled }: Props) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full bg-panel px-5 py-3 text-ink shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:bottom-8 sm:left-8 [color-scheme:light]"
      >
        <ChatIcon />
        Chat
      </button>
    );
  }

  return (
    <section
      aria-label="Chat"
      className="fixed bottom-4 left-4 z-40 flex max-h-[min(34rem,calc(100dvh-7rem))] w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 rounded-2xl bg-panel p-4 text-ink shadow-xl sm:bottom-8 sm:left-8 [color-scheme:light]"
    >
      <header className="flex items-center gap-3">
        <ChatIcon />
        <h2 className="flex-1 text-lg">Chat</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close chat"
          className="flex size-9 items-center justify-center rounded-full transition hover:bg-panel-active focus-visible:outline-2 focus-visible:outline-ink"
        >
          <CloseIcon />
        </button>
      </header>
      {enabled ? <Conversation /> : <Teaser />}
    </section>
  );
}

function Teaser() {
  return (
    <p className="rounded-xl bg-white px-4 py-6 text-center">
      Your friends are chatting.{" "}
      <span className="whitespace-nowrap">Pick a seat to join.</span>
    </p>
  );
}

function Conversation() {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);

  /** Every chat endpoint answers with the current message list. */
  const apply = useCallback(async (response: Response) => {
    if (response.status === 403) {
      setLocked(true);
      return false;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error ?? "Something went wrong. Try again.");
      return false;
    }
    setError(null);
    setMessages(data.messages);
    return true;
  }, []);

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/chat", { cache: "no-store" });
        if (!stopped) await apply(response);
      } catch {
        // offline for a moment: the next poll tries again
      }
    };
    poll();
    const id = window.setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [apply]);

  // Follow new messages, unless the user scrolled up to read older ones.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const list = listRef.current;
    if (list)
      stickToBottom.current =
        list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  };

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      stickToBottom.current = true;
      if (await apply(response)) {
        setDraft("");
        setEmojiOpen(false);
      }
    } catch {
      setError("Couldn't send. Check your connection.");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift+Enter adds a line (not while an IME is composing).
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      send();
    }
  };

  const remove = async (message: ChatMessage) => {
    try {
      await apply(
        await fetch(`/api/chat/${encodeURIComponent(message.id)}`, {
          method: "DELETE",
        }),
      );
    } catch {
      setError("Couldn't delete. Check your connection.");
    }
  };

  const report = async (message: ChatMessage) => {
    if (
      !window.confirm(
        `Report this message from ${message.author.displayName}? It will be hidden for you.`,
      )
    )
      return;
    try {
      await apply(
        await fetch(`/api/chat/${encodeURIComponent(message.id)}/report`, {
          method: "POST",
        }),
      );
    } catch {
      setError("Couldn't report. Check your connection.");
    }
  };

  const addEmoji = (emoji: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    const next = (draft.slice(0, start) + emoji + draft.slice(end)).slice(
      0,
      MAX_LENGTH,
    );
    setDraft(next);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  if (locked) return <Teaser />;

  const length = [...draft].length;

  return (
    <>
      <ol
        ref={listRef}
        onScroll={onScroll}
        aria-live="polite"
        aria-label="Messages"
        className="-mx-1 flex min-h-24 flex-1 flex-col gap-3 overflow-y-auto px-1"
      >
        {messages === null ? (
          <li className="py-6 text-center text-muted">Loading…</li>
        ) : messages.length === 0 ? (
          <li className="py-6 text-center text-muted">
            No messages yet. Say hi!
          </li>
        ) : (
          messages.map((m) => (
            <Message
              key={m.id}
              message={m}
              onDelete={remove}
              onReport={report}
            />
          ))
        )}
      </ol>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-ticket/10 px-3 py-2 text-sm text-ticket"
        >
          {error}
        </p>
      )}

      <form
        onSubmit={send}
        className="flex flex-col gap-2 rounded-xl bg-white p-3"
      >
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MAX_LENGTH}
          rows={2}
          placeholder="Write a message…"
          className="w-full resize-none bg-transparent outline-none placeholder:text-muted"
        />
        {emojiOpen && (
          <div
            role="group"
            aria-label="Emoji"
            className="grid grid-cols-6 gap-1"
          >
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => addEmoji(emoji)}
                className="rounded-lg py-1 text-xl transition hover:bg-panel focus-visible:outline-2 focus-visible:outline-ink"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEmojiOpen((v) => !v)}
            aria-label="Emoji"
            aria-expanded={emojiOpen}
            className="flex size-9 items-center justify-center rounded-full transition hover:bg-panel focus-visible:outline-2 focus-visible:outline-ink"
          >
            <SmileIcon />
          </button>
          <span
            className={`flex-1 text-right text-sm ${length > MAX_LENGTH - 50 ? "text-ink" : "invisible"}`}
          >
            {length}/{MAX_LENGTH}
          </span>
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send"
            className="flex size-10 items-center justify-center rounded-full border-2 border-ink transition hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
          >
            <SendIcon />
          </button>
        </div>
      </form>
    </>
  );
}

function Message({
  message,
  onDelete,
  onReport,
}: {
  message: ChatMessage;
  onDelete: (m: ChatMessage) => void;
  onReport: (m: ChatMessage) => void;
}) {
  const { author, mine } = message;
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <li
      className={`group flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}
    >
      <Avatar name={author.displayName} src={author.avatar} size="sm" />
      <div className="flex min-w-0 max-w-[75%] flex-col gap-1 rounded-xl bg-white px-3 py-2">
        <span className="flex items-center gap-2 text-sm text-muted">
          <span className="truncate">{mine ? "Me" : author.displayName}</span>
          <time dateTime={message.createdAt} className="ml-auto shrink-0">
            {time}
          </time>
        </span>
        <p className="break-words whitespace-pre-wrap">{message.body}</p>
      </div>
      {/* Shown on hover or keyboard focus, so the bubbles stay clean. */}
      <button
        type="button"
        onClick={() => (mine ? onDelete(message) : onReport(message))}
        aria-label={
          mine
            ? "Delete my message"
            : `Report message from ${author.displayName}`
        }
        title={mine ? "Delete" : "Report"}
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted opacity-0 transition group-hover:opacity-100 hover:bg-panel-active hover:text-ink focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ink [@media(hover:none)]:opacity-100"
      >
        {mine ? <TrashIcon /> : <FlagIcon />}
      </button>
    </li>
  );
}

// Small outlined icons in the rounded Lucide style (CLAUDE.md), inline so no icon package is needed.
function Icon({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}
const ChatIcon = () => (
  <Icon size={26}>
    <path d="M4 5h16v11H9l-5 4z" />
  </Icon>
);
const CloseIcon = () => (
  <Icon>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
);
const SendIcon = () => (
  <Icon>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Icon>
);
const SmileIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
  </Icon>
);
const TrashIcon = () => (
  <Icon size={18}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Icon>
);
const FlagIcon = () => (
  <Icon size={18}>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </Icon>
);
