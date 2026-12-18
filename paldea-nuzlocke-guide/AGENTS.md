# App Instructions

Read these instructions for changes under `paldea-nuzlocke-guide/`. The app is an offline-first
React application; keep persistence and data access behind the existing package
boundaries.

## Runtime

- The app imports `react` and `react-dom`, but `redact-plugin` in
  `bundler.config.cjs` redirects those requires to TanStack Redact at build time.
  Types still come from `@types/react`, so an API Redact lacks is not a type error.
- The plugin's `include` list names the features the app uses; the rest become
  stubs, which fail quietly. Add a feature before using `memo`, `lazy`,
  `forwardRef`, `Suspense`, `Activity` or hydration. `class` must stay in for
  `UnexpectedErrorBoundary`.
- Redact's `useId` uses BigInt literals, so ES2020 is the real browser floor and
  the bundler `target` matches it.

## Architecture and Data Access

- `src/router.ts` defines the `ActiveView` union. Top-level navigation is held
  in app state and synchronized with browser history; overlays and expandable
  content remain local component state. Static pages are linkable by hash
  (`/#/about`); the view<->hash table is in `src/view-hash.ts`, so add new
  static views there. Games are not linkable.
- Keep the Pokémon data DB read-only and separate from the writable game DB.
  Put database operations in their owning `src/db/pokemon-data/` or
  `src/db/game-db/` module; do not issue query-builder operations from views or
  components. A database-specific module should not silently combine both DBs.
- Games are addressed by name everywhere outside `src/db/game-db/`. The
  game id (and the `game_run_id` foreign key) is internal to that layer:
  only `queries.ts` and `export-import.ts` may import `internal.ts`, and ids
  never appear in exported types, query keys or component props. Names are
  unique among live games but can be reused after a delete, so deleting a game
  must remove its cached queries and persisted UI state (see `useDeleteGame`).
- Backend-shaped DB functions return serializable domain data. Prefer stable
  names/keys to storage IDs when callers do not need the IDs. Make cross-DB
  composition explicit at the frontend or at a deliberate service boundary.
- Put each query call behind its own named query hook in the relevant
  `queries.ts` or `src/hooks/` module. Do not call raw `useQuery` inside a
  component or another hook. Keep query keys consistent with the data shape
  they cache; mutations should invalidate the resources they change.
- Keep mutations behind named mutation hooks and domain actions. `GameProvider`
  receives ready game data and exposes it through `useGame()`; it is not a
  query owner. Encounter lifecycle actions and party/box transitions belong
  to the existing action/manager hooks, not individual UI components.
- The experimental mono type planner is isolated in `src/views/MonoPlanner/`;
  follow [its instructions](src/views/MonoPlanner/AGENTS.md) for anything that
  touches it.
- The runtime progression order is owned by
  `src/views/Game/progression/progression-items.ts`. Keep exceptional
  progression behavior in direct components under that directory rather than
  introducing generic registries or configuration layers without a clear need.

## Persisted Game Data

- `src/db/game-db/schema.ts` owns the game DB schema and
  `GAME_DB_SCHEMA_VERSION`. Bump the version when the schema or persisted data
  contract changes. A mismatched version starts a fresh schema; this is not an
  automatic migration system.
- The localStorage-backed game DB uses a single-writer guard. A second tab can
  make an older tab unable to save; do not imply that tabs merge or transact
  changes with one another.
- The Game view asks the browser for persistent storage through
  `src/storage-persistence.ts` (once per page load). This is best-effort: a
  denial or missing support is normal and must never block saving.
- Encounter rows distinguish persisted lifecycle states from frontend-only
  display states. Keep `notRolled` frontend-only; do not conflate a rolled
  `pending` encounter with query loading. A skipped encounter is resolved but
  is not a caught Pokémon or a party/box member. Preserve `rolled_as` as the
  original encounter identity when the current Pokémon name later changes.
- Keep app-owned randomizer and form-selection behavior in `src/randomizer.ts`
  and `src/pokemon-species.ts`; keep presentation and data access separate.

## Storage Places

Games live in exactly one place at a time, chosen with the "Stored in" select
on Home (`StorageSelect`): this browser (`LocalStoragePlugin`, the default) or
the player's own Google Drive (`GoogleDriveStoragePlugin`). They are two
separate sets of games. The app shows and edits only the selected set, nothing
is copied or merged between them, and changing the place restarts the app
(`src/storage/switch-storage.ts`). Moving a game is the existing
export/import. There is no backend: the browser talks to Google directly. The
select only exists in builds with `GOOGLE_CLIENT_ID` (a public id;
`release.sh` prompts for it and Playwright sets a fake one).

- The mode is `getStorageMode()` (`src/db/game-db/storage-mode.ts`), read once
  by `initGameDb()` in `client.ts`. Drive read failures must propagate there:
  an empty database in place of an unreachable one would hide the player's
  games. The mode is only saved after a successful Google sign-in.
- Drive mode keeps the whole game DB, gzipped, in one file in the Drive
  `appDataFolder` (scope `drive.appdata`, so only the app's own hidden folder),
  named `game-db-v<GAME_DB_SCHEMA_VERSION>.bin`. A schema bump starts a fresh
  file, as it does locally.
- Saves never merge. An upload takes a second or two, so the plugin keeps only
  the newest database, uploads it about a second after the last edit, and runs
  one upload at a time. Before uploading, it checks that the file still has the
  revision this tab last read or wrote; if not, it throws `GameDbOwnershipError`,
  the same newest-writer-wins rule and dialog as multiple tabs. The upload runs
  from a timer, so any failed save is an unhandled rejection and reaches
  `UnexpectedErrorBoundary`; there is no status store. `driveFetch` retries a
  quick network failure or a 429/5xx three times (0.5, 1 and 2 s apart), so a
  short blip passes silently while an outage is reported within seconds. Each
  attempt times out after 10 s, which is reported at once. Creating the file
  is not retried: a lost answer would make a duplicate. A request that gets no
  answer, or an error status, is a `DriveRequestError`, which the boundary
  shows as "Couldn't reach Google Drive" without a crash report.
- Google's browser flow has no refresh token. Access lasts about an hour and is
  kept in `sessionStorage`. `google-auth.ts` counts the user as signed out two
  minutes before it lapses (and re-checks when the tab becomes visible), and
  `App` then shows `GoogleLoginModal` in any view. Reading and saving games
  wait on `whenSignedIn()` instead of failing, so signing in again carries on
  where it was, with no reload. Timers run late after sleep, so `driveFetch`
  also signs out and waits when it finds the token has lapsed. A different account, or a change of place,
  reloads.
- The last account's name and email are remembered in localStorage
  (`google-account.ts`) for "Continue as ...", which passes `login_hint` to
  Google. They come from Drive's `about` call, so no extra permissions.
- `tests/fake-google.ts` stands in for Google's sign-in script (two accounts)
  and the Drive API, so the real Drive code runs in `tests/storage.spec.ts`.

## Release News

`src/release-news.ts` holds the news shown to returning browsers in one
"What's new" popup (`ReleaseNewsModal`). To announce a feature, add an entry
with the next number; never reuse or renumber entries. Each entry's body is a
component in `src/views/release-news/`, written as plain markup that takes
its styles from the modal; `openView` opens a view and counts as dismissal.
When removing old entries, raise `RETIRED_THROUGH` to their highest number so
numbers stay unique. A browser's first visit starts at the latest number, so
news only reaches browsers that opened an earlier build. Any dismissal,
including an entry's action, counts as seen for everything shown. All news is shown regardless of build settings, so
release builds are expected to set `GOOGLE_CLIENT_ID`.

## UI and Styling

- Global tokens and theme values live in `src/index.css`. Component styles use
  `css()` from `@project-dragalge/css-in-js`; use the existing tokens instead of
  hardcoding component colors.
- Keep component-specific styles and markup with the component. In TSX files,
  retain the local convention of declaring the exported component before its
  style constants and helpers.
- Reuse existing primitives such as `ProgressionCard`, `StatusChip`, and
  `OverflowMenu`; preserve their keyboard and dismissal behavior. Tables use
  the established alternate-row surface token. Use emoji only where they
  clarify a primary action or toggle.
- Keep responsive behavior and accessible button-based alternatives when
  adding interactions such as drag-and-drop.

## Notices and Assets

- Keep the Licenses & Notices page and Home attribution link visible. Full
  notices are app-owned static files under `public/notices/` and must ship in
  production output.
- `public/privacy.html` is the public privacy policy that Google's OAuth
  consent screen links to, so it has to be a real page at its own URL, not a
  view inside the app. Keep it, the "Storage and privacy" section in
  `Licenses.tsx` and the analytics events in step with what the app actually
  stores and sends; change the "Last updated" date when the policy changes.
- Scope Bulbapedia licensing statements to material confirmed to be covered;
  source pages and revisions can have different terms. Keep sprite attribution
  and rights notes distinct from Bulbapedia data licensing.
- Use the existing Pokémon icon helper and asset-sync flow rather than
  constructing asset paths ad hoc. The bundler copies the app's `public/`
  assets, not files directly from another workspace package.

## Tests and Commands

App behavior is primarily covered by focused Playwright user flows. Extend the
existing canonical progression tests and focused regression tests where they
cover the behavior; do not remove supporting coverage just because a canonical
run exercises a related path. Shared browser helpers live in `tests/helpers.ts`.
An isolated feature may keep its spec in its own folder, listed in
`testMatch` in `playwright.config.ts`.
Game DB writes are debounced, so call `waitForPersistence()` before reloading
when a test needs to observe saved state.

`playwright.config.ts` starts `npm run playwright-dev` on a dynamic port with
watching disabled for tests. Use these commands from the repository root:

```powershell
npm run build --prefix paldea-nuzlocke-guide
npm run test --prefix paldea-nuzlocke-guide
npm run lint --prefix paldea-nuzlocke-guide
```

The app build does not type-check; `npm run lint --prefix paldea-nuzlocke-guide` runs TypeScript.
Run root `npm run lint` for the workspace Biome check as described in the root
instructions.