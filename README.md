# BooQuest
Find the treasure. Fear the dark.

A third-person horror adventure set in the 52 × 52 m Hollow Archive. Find three seeded keys, read the librarian’s note, unlock the chest and take the treasure to the exit. In cooperative play, the first surviving explorer to extract the shared treasure wins for the party. A match lasts eight minutes. Solo records are saved in this browser. Levels 2–6 appear as Coming Soon.

## Run locally
Use Node 24 and pnpm (see packageManager in package.json).

```sh
pnpm install
test -f .env.local || cp .env.example .env.local
pnpm dev
```

Open localhost:3000 and choose **Play Solo**. WASD moves, drag rotates the camera, scroll zooms, Shift sprints, Space jumps and holding it beside a book stack climbs, E interacts and F toggles the lamp. I opens inventory, 1–6 select and use slots, G drops a spare battery at the supply point, Tab shows the team, and Esc opens the menu. Touch devices have on-screen movement and action controls. Choose the Tracker, Archivist or Warden in the lobby. Four apparitions patrol the records room, bindery and doll workshop. Cabinets and partitions break line of sight. Sprinting draws attention.

## Connect cooperative play
1. In the Supabase dashboard, enable anonymous sign-ins under Authentication. Keep signups enabled.
2. Run supabase/migrations/001_library.sql once in SQL Editor. Use a fresh project or check for existing tables with the same names. The migration uses auth.users, auth.uid() and realtime.messages supplied by Supabase.
3. Enable Realtime and disable public channel access in its settings. The migration authorizes private Broadcast and Presence topics based on room membership and sender identity. PostgreSQL change replication is unnecessary.
4. Set NEXT_PUBLIC_SUPABASE_URL to the project URL, and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the publishable key. NEXT_PUBLIC_APP_URL is the application origin. SUPABASE_SERVICE_ROLE_KEY is reserved for server administration. Gameplay uses the authenticated guest JWT and does not require the elevated key. Never prefix an administrative key with NEXT_PUBLIC.
5. Restart the dev process, or rebuild after changing public variables. Create a room, share its invitation link, and join from a second browser profile. Both explorers must ready up before the owner starts.
6. Refresh with the same browser profile to retain the anonymous identity. The lobby automatically rejoins the saved room. Clearing browser storage removes access to that anonymous identity.

## Runtime and trust
Next.js Route Handlers authenticate each command and validate its shape with Zod. The SQL command function independently checks identity, membership and state. Table writes are restricted. A room lock serializes capacity checks, objectives, lease changes, results and rewards. Database time governs countdown, expiry and reward eligibility. Local solo XP stays separate from online progress.

Rapier handles character collisions. The scene batches archive furniture into an instanced mesh. Each player broadcasts transient poses about ten times per second over their own authorized private topic. A database lease identifies the current ghost host. A replacement continues from its received ghost position when the lease expires. Match state and health reconcile on heartbeat. The receiver rejects stale sequence numbers within a sender stream and checks the host epoch for ghost movement.

Clients simulate movement, proximity and ghost navigation. The database validates dependencies, collection uniqueness, medical-kit ownership, attack cooldown, result and reward uniqueness, but cannot prove physical proximity or a trustworthy host. Cooperative play targets casual private parties.

## Verify
```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

The integration suite runs the migration against embedded PostgreSQL with test identity and Realtime schema fixtures. Playwright uses Brave (set BRAVE_PATH outside macOS) and an isolated production server on port 3396. To run the real multiplayer test, configure a disposable Supabase project, build with its public variables and run BOO_LIVE_TEST=1 pnpm test:e2e. This creates real anonymous guest accounts and test room records.

## Deploy
Import this repository into Vercel as a Next.js project. Configure the Supabase variables for the desired deployment environment and set NEXT_PUBLIC_APP_URL to its origin. Use pnpm build, deploy near the Supabase region where possible, and rebuild after changing NEXT_PUBLIC values. Set the deployed origin as Supabase Auth’s Site URL. Anonymous login needs no OAuth callback. The app requires no persistent Vercel process, storage bucket or custom WebSocket server.

## Art and audio
Investigators, apparitions, climbable books and cabinets use procedural geometry. The records room, bindery and doll workshop use original ImageGen scenic textures on 3D partitions. The lobby uses the records-room scene and three generated investigator portraits. Web Audio synthesizes the score and effects locally. IBM Plex Mono ships through Fontsource under the SIL Open Font License. Lucide icons use the ISC license.
