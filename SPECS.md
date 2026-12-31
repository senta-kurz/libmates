# LibMates — Product Specification

> **What this file is:** the product spec. It says *what* LibMates does and *why*: users, screens, features, rules and acceptance criteria.
> **What it is not:** instructions on *how* to build it. Tech stack, folder structure, coding conventions and design tokens live in [CLAUDE.md](CLAUDE.md).
>
> If the two files disagree about behaviour, this file wins. If they disagree about implementation, CLAUDE.md wins.

---

## 1. Vision

LibMates is a virtual library where students study "next to" their friends. Seeing friends at their desks, keeping a streak alive and finishing a shared quest make it easier to start studying and to keep going.

**Core loop:**
1. A friend starts studying → you get a gentle nudge.
2. You enter the library, pick a seat → your study session starts.
3. You study; your timer, your friends' presence and quest progress are visible.
4. During a break you can drop into the Community Room chat, which you can only reach because you are studying.
5. Study time feeds your streak and quests → you earn coins → you spend them in the vending machine on cosmetics and streak repairs.

## 2. Target users

- Students aged **16+** in the **EU** (school, university, vocational training).
- They study mostly on laptops and tablets, often alone at home, and are motivated by friends and light competition.
- GDPR applies in full. See [§7 Privacy & compliance](#7-privacy--compliance).

## 3. Glossary

| Term | Meaning |
|---|---|
| **Library** | The isometric main room that contains all seats and zones. |
| **Seat** | One spot at a desk in the library. Taking a seat starts a study session. |
| **Study session** | A continuous period of studying, from taking a seat to leaving it. |
| **Desk view** | Close-up, top-down view of your own desk while you study. |
| **Community Room** | The lounge zone with a chat. Only accessible during an active session. |
| **Quest** | A shared group goal with a deadline and rewards. In the code and database it's called a *challenge*. "Quest" is the UI term. |
| **Streak** | Consecutive days on which the user met the daily study minimum. |
| **Coins** | Soft currency earned through quests and spent in the store. |
| **Ticket** | A reward item (red ticket icon in the mockups). One ticket = a one-time discount on one store purchase (see [§5.6](#56-store-vending-machine--p1)). |
| **Vending machine** | The in-app store. |
| **Nudge** | A notification that a friend has started studying. |

## 4. Screens

Mockups are in [design/](design/). File names are given in brackets.

### 4.1 Home (`Home.png`)
The first screen after login.
- **Header:** LibMates logo (left); *Vending machine* and *Settings* buttons (right).
- **Profile card:** avatar, display name, current streak (flame + number), **coin balance** (coin icon + number) and ticket count (ticket icon + number, shown only if > 0). These chips sit under the avatar next to the streak chip. The profile card appears on every screen that shows it in the mockups (Home, Store).
- **Friends panel:** one row per friend with avatar, name, status and streak.
  - Studying friends show `studying for Xh YY min` and are listed first.
  - Offline friends are greyed out and show `offline`.
- **Study room preview:** a thumbnail of the library with the avatars of friends who are inside it, plus a **Join study room →** button.
- **Quests panel:** a scrollable list (see [§5.4](#54-quests-shared-challenges)).

### 4.2 Library (`Community Room 1–4.png`, `library-day.jpg`, `library-night.jpg`)
An isometric overview of the whole library.
- **Session timer card** (top left): `current session — 00 h 00 min`.
- Free seats show an orange **Pick seat** bubble. Occupied seats show the occupant's avatar.
- **Join community room →** bubble on the lounge zone. It's active only while the user has a seat. Clicking it moves the user's avatar into the Community Room (see [§5.3](#53-community-room--p0)).
- **Chat panel** (bottom left), only while the user is in the Community Room: message list, text input, emoji button, send button. It opens on entering and can be minimised to a **Chat** button. (Image button: P2.)
- **Quests** button (bottom right) opens the quest overlay.
- **Desk | Community room** segmented toggle (top centre), visible once the user has a seat.
- Header: logo, *Shop*, *Settings*, plus a compact **coin balance** chip left of *Shop*.

### 4.3 Desk view (`desk 1.png`, `desk 2.png`)
Your own desk, top-down: laptop, lamp, bottle, book, chair, backpack. Purchased decorations appear here.
- Session timer card (top left).
- Header with compact **coin balance** chip, as in the library.
- **Friends sidebar** (right): avatars and names of friends currently studying, each with an online dot.
- Chat button (bottom left), Quests button (bottom right) that opens the quest overlay (`desk 2.png`).
- *Desk | Community room* toggle switches between this view and the library or lounge.

### 4.4 Vending machine / Store (`Shop.png`)
The store is drawn as a vending machine with a 4×4 grid of item slots and a keypad.
- Each slot shows an item, its name and its price in coins.
- Selecting an item shows its details and a **Buy** action. The purchased item "drops" into the output tray (animation).
- The profile card (streak, **coin balance**, tickets) stays visible.
- The machine's small display (top of the keypad) shows the selected item and its price. If a ticket is applied, it shows the discounted price.

### 4.5 Settings *(no mockup yet)*
Reached from Home (⚙️ Settings). Profile (display name; avatars come with the store), library look (Auto by local time, Day, Night), nudges on/off, data export (JSON download), account deletion (password + confirmation), logout.

### 4.6 Auth *(no mockup yet)*
Register (email, password, display name, date of birth, privacy consent), log in, reset password.

## 5. Features

Priority: **P0** = MVP, **P1** = soon after, **P2** = later.

### 5.1 Study sessions & seats — P0
- A user starts a session by picking a free seat. Only one session per user can run at a time.
- The session ends when the user leaves the seat, logs out, or is inactive. *Inactive* means no heartbeat from the client for 5 minutes. In that case the session ends at the last heartbeat.
- `duration_minutes` is stored when the session ends. Sessions shorter than 1 minute are discarded.
- **Breaks:** during a session the user can pause the timer for 5, 10, 15 or 30 minutes (☕ Break on the timer card).
  - The seat stays theirs and the session stays open; the inactivity timeout counts from the end of the break, so closing the laptop during a break is fine.
  - The card shows a countdown and "Back to studying". The break ends early on that button, or on its own when the time is up, and the timer continues.
  - Break time is not study time: it doesn't count towards `duration_minutes`, streaks or quests.
  - Friends see "on a break" instead of "studying for …", and the seat shows a ☕.
  - A break interrupts the session for *Focus buddies* ("without a pause", see Q7).
- Each seat holds at most one user. If two users pick the same seat at once, the first wins and the second sees "Seat just taken".
- **Acceptance:**
  - After the user picks a seat, the timer starts at `00 h 00 min`, and within one polling interval the user appears in that seat for everyone else.
  - After the user closes the tab, their seat is free again within 5 minutes.

### 5.2 Friends & gentle nudge — P0
- Users can send, accept and decline friend requests, and can remove friends. Requests are made by display name or by invite link.
- Each friend has one of three states: `studying` (with live duration), `online`, or `offline`.
- **Nudge:** when a friend starts a session, the user gets a toast: "Mia just started studying 📚". It appears top right and dismisses itself.
  - Nudges are limited to 1 per friend per 2 hours.
  - The user can turn nudges off globally or per friend.
  - Nudges are only sent to users who are not studying themselves.
  - Only starting a new session nudges; moving to another seat doesn't.
  - The toast has **Join** (→ library), **Mute <name>** and ✕. It closes after 8 s, but not while it's hovered or focused. At most 3 are shown at once.
  - A nudge is dropped silently if, by the time it would show, it's older than 10 minutes, the friend has stopped studying, or the user has started studying.
  - Mute controls: a global "Nudges on/off" toggle in the Friends panel header and a bell per friend row. Settings (P1) will show the same switches.
- **Acceptance:**
  - If A and B are friends and B starts a session, A gets a nudge within 30 seconds (polling), unless A is studying or has muted B.

### 5.3 Community Room — P0
- Only a user with a seat can enter the Community Room, via **Join community room →** in the library. That's the FOMO mechanic: you're rewarded with social contact for focusing.
- **Being in the Community Room is a break.** The timer stops and the time there doesn't count towards `duration_minutes`, streaks or quests. The seat stays reserved (it shows a ☕, its lamp is off) and the user's avatar sits in the Community Room instead.
  - The break has no fixed length. It ends with **Back to studying** on the timer card, by picking another seat, or when the session ends. The inactivity timeout counts from the last heartbeat.
  - Timed breaks (§5.1) aren't offered while in the Community Room. Entering it ends a running timed break.
- The chat is visible and writable **only in the Community Room**. Outside it there's no chat panel; leaving the room closes it.
- Messages have text (max. 500 characters) and emoji. Image upload is **P2**.
- Messages are kept for 7 days and then deleted. Users can't delete or edit their messages.
- Users can report a message. Reported messages are hidden from the reporter straight away. *Moderation tools: see Q6.*
- **Acceptance:**
  - Leaving the Community Room or ending the session closes the chat panel.
  - A user who isn't in the Community Room can't read or send messages through the UI or the API (the API returns 403).
  - Minutes spent in the Community Room don't add to study time.

### 5.4 Quests (Shared Challenges) — P0
- A quest has a title, a description, a goal, a deadline and a coin reward. (Ticket rewards come with the store, P1.)
- Example quests from the mockups:
  - *Study-Marathon*: "study together for 5h" (the group's combined minutes).
  - *Focus buddies*: "study 1h without a pause" (one uninterrupted session of at least 60 minutes per participant).
- **Quest types:**
  - `group_total_minutes`: the participants' minutes are added up towards the goal.
  - `single_session_minutes`: each participant needs one session of at least N minutes.
- **The system runs the quests (Q5)** and starts each one over on its own: *Study-Marathon 5h* (+20 coins) and *Focus buddies* (+10 coins) every week from Monday 00:00 UTC, *Study-Marathon 3h* (+15 coins) every 3 days.
- Quests are shared by everyone in the library: a group quest adds up the minutes of all its participants.
- Users join with **Join quest**. Only study minutes logged *after* joining count. Break time and time in the Community Room never count.
- *Focus buddies* is per person: each participant who studies one stretch of N minutes without a break gets the reward. Any break (timed or Community Room) ends the stretch.
- Progress bar and "X days left" are updated live (polling).
- When the goal is reached before the deadline, every participant gets the reward exactly once, logged as a `user_transaction`.
- Quests that expire unfinished give no reward.
- **Acceptance:**
  - After the quest completes, every participant's coin balance has gone up by the reward amount, and a toast says so.
  - Rewards are never paid twice, even if the completion check runs twice.

### 5.5 Streaks — P0
- A day counts towards the streak if the user studied at least **25 minutes** in total that day. The day is measured in the user's local time zone.
- `current_streak` increases when the first qualifying day after the last one is reached. If a full calendar day is missed, it resets to 0.
- `longest_streak` is kept forever.
- The streak is shown on the profile card, in the friends list and on Home.
- **Streak repair** (store item): restores a streak that was broken in the last 48 hours, for one missed day.
- Shared group streaks are **P2**.

### 5.6 Store (Vending machine) — P1
- Item types are `avatar`, `desk_decoration`, `room_theme` and `streak_repair`.
- Each item is either bought once (cosmetics) or used up (streak repair).
- **Tickets:** at checkout the user may apply one ticket. It reduces the price by **20 %** (rounded down to whole coins). It can't be used on streak repairs and can't be combined. The ticket is used up when the purchase succeeds.
- A purchase is atomic: coins (and the ticket, if used) are deducted, the item is added to `user_items` and a `user_transaction` is logged, all in one transaction. If the balance is too low, the purchase is refused with a friendly message.
- Purchased cosmetics can be equipped in Settings or in the desk view and are visible to others.
- Paying with real money and the *Study habit analysis* premium feature are **P2**. They need a payment provider and further legal review.

### 5.7 Notifications — P1
- In-app toasts (top right, unobtrusive), plus a notifications list.
- Types: `friend_started` (nudge), `friend_request`, `quest_completed`, `quest_ending_soon`, `streak_at_risk`.
- Browser push notifications are **P2**.

### 5.8 Day/night theme — P1
- By default the room art follows the local time (night from 18:00 to 7:00). In Settings the user can pick always day or always night instead.
- Library art comes in a day and a night variant.

## 6. Data model (conceptual)

This section describes entities, not exact Prisma types. The schema itself lives in `prisma/schema.prisma`.

| Entity | Key fields | Notes |
|---|---|---|
| `users` / `profiles` | id, email, password_hash, display_name, avatar, date_of_birth, coins, tickets, theme, created_at | display_name unique |
| `friendships` | user_id, friend_id, status (`pending`/`accepted`) | one row per pair |
| `seats` | id, zone, x, y, occupied_by | static layout + live occupancy |
| `study_sessions` | user_id, seat_id, started_at, last_heartbeat_at, ended_at, duration_minutes, break_seconds, break_started_at, break_ends_at, in_lounge | at most one open session per user; `in_lounge` = in the Community Room (open-ended break) |
| `streaks` | user_id, current_streak, longest_streak, last_study_date | |
| `challenges` | id, title, description, type, goal_minutes, deadline, reward_coins, reward_tickets | UI name: Quest |
| `challenge_participants` | challenge_id, user_id, joined_at, progress, rewarded_at | `rewarded_at` makes payout idempotent |
| `community_room_messages` | id, user_id, body, created_at, deleted_at, reported | 7-day retention |
| `community_room_message_reports` | message_id, user_id, created_at | who reported what; hides the message for the reporter |
| `notifications` | user_id, type, message, read, created_at | |
| `store_items` | id, name, type, price_coins, asset | |
| `user_items` | user_id, item_id, quantity, equipped | |
| `user_transactions` | user_id, amount, reason, ref_id, created_at | append-only coin ledger |

## 7. Privacy & compliance

- **Age check:** date of birth is required at registration. Under-16s are rejected, which avoids the need for parental consent under GDPR Art. 8. The DOB is stored only for this check.
- **Consent:** privacy policy and terms must be accepted explicitly at signup. Nothing is pre-ticked.
- **Data minimisation:** studying presence is shown only to accepted friends and to users in the same room. Exact session history is private.
- **User rights:** users can export their data as JSON and delete their account from Settings. Deletion removes personal data, chat messages and sessions, and anonymises ledger entries.
- **No tracking:** no third-party analytics or ads in the MVP.

## 8. Non-functional requirements

- **Platforms:** current Chrome, Firefox, Safari and Edge on laptops and tablets. Phones must be usable but aren't the main target.
- **Responsiveness of live data:** presence, chat and quest progress update within about 5 seconds (polling first, Supabase Realtime later).
- **Visual style:** pixel font and light-teal floating panels, as in the mockups (details in CLAUDE.md). Panels look the same in day and night mode; only the room art and background change.
- **Accessibility:** all actions can be done with the keyboard, text contrast meets WCAG AA on UI panels, and the isometric art has text alternatives such as a list of seats.
- **Language:** the UI is in English for the MVP. Texts should be easy to translate later.

## 9. Release plan

| Phase | Scope |
|---|---|
| **MVP (hosted on Vercel + Supabase)** | Auth + age check, Home, library with seats, sessions + timer, desk view, friends + nudges, Community Room chat, quests (2 types), streaks, seed data |
| **P1** | Store + cosmetics, streak repair, notifications list, day/night theme, settings |
| **P2** | Supabase Realtime, browser push, image messages, group streaks, real-money purchases, premium habit analysis |

## 10. Open questions

| # | Question | Current assumption |
|---|---|---|
| Q6 | How is chat moderated (word filter, report queue, admin role)? | Basic word filter + report flag for the MVP. |
| Q7 | Does "without a pause" for *Focus buddies* allow short interruptions? | No. It means one uninterrupted session. |
| Q8 | Is there one shared library for everyone, or one per friend group? | One shared library where friends are highlighted. |

### Resolved

| # | Decision |
|---|---|
| Q1 | Use the mockups' **pixel font** and **light teal panels** everywhere. (Nunito with dark panels was tried on 2026-12-16 and rejected: the pixel look is preferred.) |
| Q2 | A streak day needs **25 minutes** of study. |
| Q3 | A **ticket** is a one-time store discount (20 %). |
| Q5 | Only the system creates quests, from fixed templates that repeat per period (§5.4). |
| Q4 | The **coin balance** is shown on the profile card, in the room header and on the vending-machine display. |
