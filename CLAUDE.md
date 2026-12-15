# LibMates

## Beschreibung
LibMates ist eine Web-App fuer Studierende ab 16 Jahren in der EU: ein virtueller, kollaborativer Lernraum zum gemeinsamen Lernen.

> **Diese Datei = WIE gebaut wird** (Stack, Struktur, Konventionen, Design-Regeln, Befehle).
> **[SPECS.md](SPECS.md) = WAS gebaut wird** (Screens, Features, Regeln, Akzeptanzkriterien, Datenmodell, DSGVO, offene Fragen).
> Vor jeder Feature-Arbeit den passenden Abschnitt in SPECS.md lesen. Produktentscheidungen dort eintragen, nicht hier.

## Tech-Stack (gehostet ab Tag 1)
- **Frontend:** Next.js 16 (App Router, Turbopack, `cacheComponents` aktiv) mit TypeScript
  - WICHTIG: Next 16 weicht von aelterem Wissen ab. Vor neuem Next-Code die Doku in `node_modules/next/dist/docs/` lesen (siehe AGENTS.md)
  - Kein `export const dynamic`; dynamische Daten in `<Suspense>` + `await connection()` oder `"use cache"`
- **UI:** Tailwind CSS v4 (Tokens in `src/app/globals.css`). Basis-Komponenten (Panel, Button, Field) in `src/components/ui/form.tsx`; shadcn/ui erst bei Bedarf
- **Backend:** Next.js Route Handlers / Server Actions (im selben Projekt)
- **Datenbank:** Supabase PostgreSQL (EU, eu-west-1) via Prisma 7
  - Config: `prisma7.config.ts` (CLI nutzt `DIRECT_URL`, Session-Pooler 5432)
  - Runtime: `src/lib/db.ts` mit `@prisma/adapter-pg` (nutzt `DATABASE_URL`, Transaction-Pooler 6543)
  - Generierter Client: `src/generated/prisma` (git-ignored, Import `@/generated/prisma/client`)
- **Authentifizierung:** NextAuth.js v4 (stabil; v5 ist noch Beta), Credentials + JWT-Session
  - Config: `src/lib/auth.ts`; Server-seitig `getUserId()` (liest Cookies -> nur innerhalb `<Suspense>`)
  - Routenschutz: `src/proxy.ts` (Next 16 Nachfolger von middleware.ts); oeffentliche Seiten in `PUBLIC_PATHS`
  - Validierung (Zod 4): `src/lib/validation.ts` – inkl. Altersgrenze 16 (`MIN_AGE`)
  - Prisma-Fehler P2002: Spaltenname steht bei adapter-pg in `meta.driverAdapterError`, nicht `meta.target`
- **Echtzeit:** zunaechst Polling, spaeter Supabase Realtime
- **State Management:** React Context / Zustand (bei Bedarf)
- **Deployment:** Vercel (Region Dublin `dub1`, nahe der DB). Push auf `main` = Production, andere Branches = Preview
- **Sprache:** TypeScript durchgehend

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
│   │   ├── db.ts             # Prisma Client (Supabase via adapter-pg)
│   │   ├── auth.ts           # NextAuth Konfiguration
│   │   ├── utils.ts          # Allgemeine Hilfsfunktionen
│   │   └── constants.ts      # App-weite Konstanten
│   ├── hooks/                # Custom React Hooks
│   └── types/                # TypeScript Typen & Interfaces
├── prisma/
│   ├── schema.prisma         # Datenbank-Schema (PostgreSQL)
│   ├── migrations/           # Prisma-Migrationen (committen!)
│   └── seed.ts               # Seed-Daten
├── public/                   # Statische Dateien (Icons, Bilder)
└── CLAUDE.md
```

## Datenbank
- Konzeptionelles Datenmodell: siehe SPECS.md §6. Die Quelle der Wahrheit fuer Typen ist `prisma/schema.prisma`.
- Namen: Tabellen snake_case im Plural (`@@map`), Prisma-Modelle PascalCase im Singular.
- "Quest" (UI) = `challenge` (Code/DB).
- Coin-Aenderungen immer ueber `user_transactions` in einer Prisma-Transaktion (nie `coins` direkt ohne Ledger-Eintrag aendern).

## Design & Visueller Stil

### Allgemeiner Stil
- **Isometrische 2.5D-Perspektive** fuer den virtuellen Lernraum (wie Habbo Hotel / Animal Crossing)
- Cozy, einladende Atmosphaere — warm und freundlich, nicht steril
- Illustrativer Cartoon-Stil mit weichen Konturen und warmen Farben
- Referenzbilder liegen in /design/ (Nacht- und Tag-Variante der Bibliothek)
- Referenzbilder in /design/ dienen NUR als Stil-Referenz, nicht als Asset
- Welcher Screen welches Mockup ist: siehe SPECS.md §4. Bei Widerspruechen gelten die Mockups.

### Farbpalette
- **Dark Mode ist Standard** fuer die ganze UI (Panels, Seiten). Die Mockups zeigen helle Panels; hier gilt der Style Guide, nicht das Mockup.
- **UI-Panels im Dark Mode** (Tokens in `globals.css`):
  - Panel-Hintergrund: #2D2B55 (mit feinem hellem Rand), aktiv/hover/ausgewaehlter Tab und Chips: #3B3970, Eingabefelder: #1A1B2E
  - Session-Timer-Karte: dunkles Teal (#1F4744)
  - Primaer-Akzent (Pick seat, Join, Buttons): Lampenlicht-Orange (#F4A261) mit dunklem Text (`text-on-accent`, #1A1B2E)
  - Coins: Gold (#E9C46A), Tickets/Fehler: Rot (#FF6B66), Freunde/Online: Teal (#4ECDC4)
  - Text: Weiches Weiss (#F0EDEE), sekundaerer Text: #AEACCB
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
- Schriftart: freundliche, runde Schrift **Nunito** (via `next/font/google`) fuer alle UI-Texte; Ueberschriften extra-bold. Mindestgroesse 14px fuer Lesbarkeit
- Panels: dunkel (siehe Farbpalette), schweben ueber dem Raum-Artwork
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
- DSGVO: keine Third-Party-Tracker/Analytics; personenbezogene Daten nur wie in SPECS.md §7 beschrieben speichern/anzeigen

## Lokale Entwicklung
- Env: `.env` (git-ignored) nach Vorlage `.env.example` – `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`. Gleiche Variablen in Vercel setzen
- Dev-Server: `npm run dev`
- Schema aendern: `prisma/schema.prisma` bearbeiten, dann `npm run db:migrate -- --name <name>` und Migration committen (kein `db push`)
- Production-Migrationen laufen automatisch im Vercel-Build (`vercel-build`: `prisma migrate deploy && next build`)
- Seed-Daten: `npm run db:seed` (Sitze, Store-Items, Quests; idempotent)
- Datenbank ansehen: `npm run db:studio`
- Demo-Freunde (Mia, Tom, …) fuer einen Account: `npm run db:demo-friends -- <Anzeigename>`; entfernen mit `-- --remove`. Emilia schickt dabei einen Nudge (Toast auf Home/Library). Achtung: es gibt nur EINE Datenbank (auch Production)
- Vor dem Commit: `npm run lint` und `npm run build`
