# LibMates

## Beschreibung
LibMates ist eine Web-App fuer Studierende ab 16 Jahren in der EU, die gemeinsam lernen und ihre Produktivitaet steigern moechten — egal wo sie sich befinden. Die App bietet einen virtuellen, kollaborativen Lernraum, der auf jedem Computer laeuft.

## Tech-Stack (Lokal-First)
- **Frontend:** Next.js 14+ (App Router) mit TypeScript
- **UI:** Tailwind CSS + shadcn/ui Komponentenbibliothek
- **Backend:** Next.js API Routes (im selben Projekt)
- **Datenbank:** SQLite via Prisma ORM (laeuft lokal, keine Installation noetig)
- **Authentifizierung:** NextAuth.js (lokale Credentials, spaeter Social Login)
- **Echtzeit (lokal):** Polling / Server-Sent Events (spaeter WebSockets oder Supabase)
- **State Management:** React Context / Zustand (bei Bedarf)
- **Deployment:** Erstmal lokal, spaeter Vercel + Cloud-Datenbank
- **Sprache:** TypeScript durchgehend

### Spaetere Migration zu Cloud
Wenn die App online gehen soll, wird migriert:
- SQLite → Supabase (PostgreSQL) oder PlanetScale
- NextAuth Credentials → Supabase Auth oder Social Login
- Polling → Supabase Realtime / WebSockets
- Lokaler Dev-Server → Vercel Deployment

## Projektstruktur
```
libmates/
├── src/
│   ├── app/                  # Next.js App Router (Seiten & Layouts)
│   │   ├── (auth)/           # Login, Registrierung
│   │   ├── (dashboard)/      # Hauptbereich nach Login
│   │   ├── library/          # Virtueller Lernraum
│   │   ├── community/        # Community Room (Pausen-Chat)
│   │   ├── challenges/       # Shared Challenges
│   │   ├── store/            # In-App Store (Cosmetics, Streak Repairs)
│   │   └── profile/          # Nutzerprofil & Streaks
│   ├── components/           # Wiederverwendbare UI-Komponenten
│   │   ├── ui/               # shadcn/ui Basis-Komponenten
│   │   ├── library/          # Lernraum-spezifische Komponenten
│   │   ├── social/           # Friend List, Notifications, Chat
│   │   └── gamification/     # Streaks, Challenges, Rewards
│   ├── lib/                  # Hilfsfunktionen & Konfiguration
│   │   ├── db.ts             # Prisma Client Instance
│   │   ├── auth.ts           # NextAuth Konfiguration
│   │   ├── utils.ts          # Allgemeine Hilfsfunktionen
│   │   └── constants.ts      # App-weite Konstanten
│   ├── hooks/                # Custom React Hooks
│   └── types/                # TypeScript Typen & Interfaces
├── prisma/
│   └── schema.prisma         # Datenbank-Schema (SQLite)
├── public/                   # Statische Dateien (Icons, Bilder)
└── CLAUDE.md
```

## Datenbank-Schema (SQLite via Prisma)

### Kerntabellen
- **profiles** — Nutzerprofil (user_id, display_name, avatar, coins, created_at)
- **friendships** — Freundschaften (user_id, friend_id, status: pending/accepted)
- **study_sessions** — Lernsitzungen (user_id, started_at, ended_at, duration_minutes)
- **streaks** — Lernstreaks (user_id, current_streak, longest_streak, last_study_date)
- **challenges** — Gruppen-Challenges (id, title, description, goal_minutes, reward)
- **challenge_participants** — Teilnehmer an Challenges (challenge_id, user_id, progress)
- **community_room_messages** — Chat-Nachrichten im Community Room
- **notifications** — Push-Benachrichtigungen (user_id, type, message, read)
- **store_items** — Kaufbare Items (id, name, type, price_coins)
- **user_items** — Gekaufte Items pro Nutzer
- **user_transactions** — Coin-Transaktionen (Kaeufe, Rewards)

## Kernfeatures

### 1. Friend Notifications ("Gentle Nudge")
- Push-Benachrichtigung wenn ein Freund zu lernen beginnt
- Ziel: leichtes schlechtes Gewissen erzeugen ("Mein Freund lernt schon!")
- Implementierung (lokal): Polling auf study_sessions Tabelle, spaeter Supabase Realtime

### 2. Community Room (FOMO-Prinzip)
- Gemeinsamer Pausenraum mit Chat
- NUR sichtbar/benachrichtigt fuer Nutzer die gerade selbst lernen
- Belohnt fokussiertes Arbeiten

### 3. Shared Challenges
- Gruppen-Challenges (z.B. "3 Nutzer muessen 3 Stunden zusammen lernen")
- Belohnungen: Workspace-Dekorationen, In-Game Waehrung
- Fortschritt wird in Echtzeit geteilt

### 4. Study Streaks (Duolingo-Prinzip)
- Taegliche Lernstreaks aufbauen
- Streaks koennen in der Gruppe geteilt werden
- Streak Repairs im Store kaufbar

### 5. In-App Store
- Kosmetische Items (Workspace-Themes, Avatare, Dekorationen)
- Streak Repairs
- Study Habit Analyse (Premium-Feature)
- Bezahlt mit In-Game Coins (verdient durch Challenges) oder echtem Geld

## Design & Visueller Stil

### Allgemeiner Stil
- **Isometrische 2.5D-Perspektive** fuer den virtuellen Lernraum (wie Habbo Hotel / Animal Crossing)
- Cozy, einladende Atmosphaere — warm und freundlich, nicht steril
- Illustrativer Cartoon-Stil mit weichen Konturen und warmen Farben
- Referenzbilder liegen in /design/ (Nacht- und Tag-Variante der Bibliothek)
- Referenzbilder in /design/ dienen NUR als Stil-Referenz, nicht als Asset

### Farbpalette
- **Dark Mode (Nacht/Abend — Standard):**
  - Hintergrund: Tiefes Blau-Lila (#1A1B2E, #2D2B55)
  - Akzent: Warmes Lampenlicht-Orange (#F4A261, #E9C46A)
  - Sekundaer: Gedaempftes Teal (#4ECDC4)
  - Text: Weiches Weiss (#F0EDEE)
- **Light Mode (Tag):**
  - Hintergrund: Warmes Beige/Creme (#FAF3E0, #F5F0E8)
  - Akzent: Frisches Gruen (#7CB342, #AED581) fuer Natur/Pflanzen
  - Sekundaer: Sanftes Blau (#64B5F6)
  - Text: Dunkles Braun (#3E2723)

### Virtuelle Bibliothek (Hauptansicht)
- Isometrische Raumansicht von oben
- Verschiedene Zonen, die Nutzer sehen/betreten koennen:
  - **Lernbereich**: Einzeltische und Gruppentische mit Laptops, Lampen, Buechern
  - **Lounge/Community Room**: Sofas, Sitzsaecke, Couchtische — fuer Pausen-Chat
  - **Buecherregale**: Hintergrund-Dekoration, kaufbare Varianten im Store
- Jeder Nutzer hat einen kleinen Avatar an seinem Platz
- Avatare und Schreibtisch-Dekorationen sind im Store kaufbar (Cosmetics)

### UI-Elemente (ausserhalb des Lernraums)
- Abgerundete Ecken (border-radius: 12px-16px)
- Weiche Schatten, keine harten Kanten
- Freundliche, runde Schriftart (z.B. Nunito oder Quicksand)
- Buttons: pill-shaped, sanfte Hover-Animationen
- Icons: Rounded/Outlined Stil (z.B. Lucide Icons)
- Notifications: Toast-Style, unaufdringlich, oben rechts
- Gamification-Elemente (Streaks, Challenges): spielerisch gestaltet mit kleinen Animationen

### Design-Referenzen
- Habbo Hotel / Animal Crossing (isometrischer Raum, Avatare, Dekorationen)
- Duolingo (Gamification UI, Streak-Anzeige, froehliche Farben)
- Forest App (Fokus-Timer Aesthetik, beruhigende Natur-Elemente)
- Discord (Chat/Community-Bereich, Dark-Mode Farbschema)

## Konventionen
- Sprache im Code: Englisch (Variablen, Funktionen, Kommentare)
- UI-Texte: Englisch (EU-weite Zielgruppe)
- Komponenten: Funktionale React-Komponenten mit TypeScript
- Styling: Tailwind CSS Utility Classes, keine separaten CSS-Dateien
- Datenbankzugriff: Prisma Client in API Routes und Server Components
- Authentifizierung: NextAuth.js mit lokalen Credentials (Email + Passwort)
- Fehlerbehandlung: Try-Catch mit benutzerfreundlichen Fehlermeldungen
- Responsive Design: Mobile-First (viele Studierende nutzen Laptops/Tablets)

## Zielgruppe
- Muessen DSGVO-konform behandelt werden
- Altersverifikation bei Registrierung

## Lokale Entwicklung
- Datenbank: SQLite-Datei liegt in /prisma/dev.db (wird automatisch erstellt)
- Schema aendern: prisma/schema.prisma bearbeiten, dann `npx prisma db push`
- Datenbank ansehen (oeffnet Browser-UI auf Port 5555)
- Seed-Daten: `npx prisma db seed` fuer Testdaten (Demo-Nutzer, Items, Challenges)
