# Agent instructions

For a non-trivial task, start with `skills/rat-stack-mode`.

This file is the repo law for agents and contributors. It holds commands, validation rules, architecture constraints, and project stop rules. Read `VISION.md` for intent before planning substantial work. `VISION.md` does not override this file. Pi sessions also load `.pi/APPEND_SYSTEM.md` and the repo-local extension `.pi/extensions/project.ts`.

This repository is screencast2.com: the site that stores, plays, edits and shares what the Screencast2 capture app sends. `VISION.md` is the product intent; this file is the product law.

## Stack contract

Workspace `package.json` files declare the pinned stack. [README.md](./README.md#what-is-in-the-stack) summarizes it. Keep dependencies exact. Repo-local config wins. Record drift instead of silently migrating the project.

- pnpm workspaces + Turborepo (`apps/*`, `packages/*`)
- Node `>=24.18.0` and pnpm `11.3.0`; do not replace pnpm with another package manager for installs
- Effect `4.1.2` and `@effect/platform-node` `4.1.2`. Foldkit `0.170.0` peers on `effect ~4.1.0`, so no peer allowances or patches remain. Every Effect package resolves to one runtime. Crypto lives in `effect/crypto/*`: `SecureRandom` and `Digest` replace the removed `effect/Crypto`, and `NodeServices` no longer provides them.
- XState `6.0.0-beta.1` for finite lifecycles, retries, cancellation, and resumability
- `@xstate/effect` `1.0.0-beta.0` bridges the two: machines run as scoped Effects via `createEffectActor`, side effects are declared `createEffectLogic` actors. `vendor/README.md` keeps the rules for the next unpublished pin
- Foldkit `0.170.0` with `@foldkit/ui` and `@foldkit/devtools` `0.170.0`, `@foldkit/markdown` `0.15.0`, and `@foldkit/vite-plugin` `0.29.0` for the web UI, server-rendered and prerendered by default
- Alchemy `2.0.0-beta.85` with the `@alchemy.run/cloudflare`, `@alchemy.run/drizzle`, and `@alchemy.run/sql` providers (Infrastructure as Effects) for every cloud resource; declared in `apps/infra/alchemy.run.ts`, authenticated through Alchemy profiles, never through env vars in this repo. `@alchemy.run/test` `2.0.0-beta.85` runs the Worker runtime tests
- TypeScript `7.0.2` in strict mode, patched by `@effect/tsgo` `0.67.5` in `prepare` so the Effect language service diagnostics in `tsconfig.base.json` fail `tsc`, not just the editor. Escape hatch for a real boundary: `// @effect-diagnostics-next-line <rule>:off` with a reason
- `@yielded/effect-tsrs` `0.2.3` runs `typecheck` and `check` with `diagnostics --project tsconfig.json --strict --type-check`. `--type-check` includes ordinary TypeScript diagnostics; `--strict` makes Effect warnings fail. It bundles tsrs revision `8f135f106a63`, contained in plain tsrs `0.20.0`. Keep `ignoreEffectWarningsInTscExitCode` false. Patched TypeScript `7.0.2` with `@effect/tsgo` `0.67.5` runs through `typecheck:tsc` and `typecheck:parity` at the switch and on checker bumps (`pnpm bump:checkers`), not on every CI run. Report any checker disagreement.
- Plain tsrs `0.23.0-ts7.1.0-beta` stays in `typecheck:fast`, targeting TypeScript `7.1.0-beta`. It still has no Effect diagnostics; use `typecheck` or `check` for those.
- `@effect/vitest` `4.1.2` for every Effect test: `it.effect` and `it.layer(layer)`; `Effect.run*` and `ManagedRuntime.make` in test files are a lint error
- `@oxlint/plugins` `1.92.0` for the two typed lint rules in `scripts/oxlint-plugin-*.ts` and the vendored [anti-slop](https://github.com/dmmulroy/anti-slop) rules in `tools/oxlint/anti-slop/` (all generic rules plus the Effect group, at `error`). The copy is ours; `UPSTREAM.md` there says where it came from and how to take upstream fixes
- Oxlint `1.92.0` with Ultracite `8.1.1`, Oxfmt `0.77.0`, and Turborepo `2.11.10`
- varlock `1.24.0`: declare every env var in `.env.schema`, never read `.env.local` directly, run `pnpm env:check` after schema edits

The base Effect plugin owns diagnostic severity. Child configs may add exact `allowedUnstableApis` only for modules warned about in that scope. Do not use subtree prefixes, copy severity maps, or set `ignoreEffectWarningsInTscExitCode` to true.

## Packages

- **`@screencast2/web`**:
  - Path: `apps/web`
  - Role: Foldkit site: the landing feature in `src/features`, the program in `src/client`, the server entry in `src/entry.server.ts`, and the `Website` Alchemy resource in `src/website.ts`
- **`@screencast2/infra`**:
  - Path: `apps/infra`
  - Role: Alchemy Stack: the project's cloud footprint as one Effect program
- **`@rat-stack/capability`**:
  - Path: `packages/capability`
  - Role: `defineContract`, `implement`, and the `toCommand`, `toHttpApi`, `toToolkit`, `toRpc`, and `toCodeMode` projections. No contract is registered yet; the media slices add them.

## Nouns

- **Share link**: The public address of one screenshot or video. Five characters, never expires, never changes.
- **Screenshot**: `{id}.png` plus `{id}.json` metadata. The raw file and its viewer share one link.
- **Video**: `{id}.mp4` or `{id}.webm` plus `{id}.json` metadata. An edit is a version, never a replacement.
- **Asset key**: The R2 object name. `{id}.png`, `{id}.mp4`, `{id}.json`, `{id}_edit_{timestamp}.{ext}`.
- **Metadata**: The `{id}.json` object: title, summary, transcript, scenes, topics, versions and active version.
- **Contract**:
  - Home: `packages/capability/src/contract.ts`
  - Runtime job: Shared name, schemas, failure, annotations and approval setting.
- **Capability**:
  - Home: `packages/capability/src/<name>.ts`
  - Runtime job: Binds one contract to its server-side handler with `implement`.
- **Projection**:
  - Home: `packages/capability/src/to-<surface>.ts`
  - Runtime job: Expose implemented capabilities on one runtime surface.
- **Feature**:
  - Home: `apps/web/src/features/<name>/`
  - Runtime job: Thin route and view that read the Model and send Messages.
- **Client**:
  - Home: `apps/web/src/client/<name>/`
  - Runtime job: Own the Foldkit program's Model, Messages, update and named Commands; Commands call an `RpcClient` over the contract group.
- **Theme**: One of Day, Dark or AMOLED Black. A reader preference, never a per-page choice.
- **Admin**: A person signed in through Cloudflare Access. The `CF_Authorization` claim is the whole identity.

## Commands

- **`pnpm install`**: Install workspace dependencies
- **`pnpm dev`**: Run `apps/web` under `vite dev` through portless at `http://screencast2.localhost:1355` (worktrees get their own prefix); `portless list` shows the route
- **`pnpm check`**: Typecheck, verify formatting, and run type-aware linting
- **`pnpm lint`**: Type-aware lint plus format check only; `turbo run check` runs this once at the root as `//#lint`
- **`pnpm fix`**: Apply Oxfmt and safe Oxlint fixes
- **`pnpm test`**: Build and run the Vitest suite once
- **`pnpm build`**: Compile package outputs
- **`pnpm typecheck`**: Strict effect-tsrs checks for workspaces and root scripts
- **`pnpm typecheck:tsc`**: Patched `tsc` for workspaces and root scripts; runs at checker bumps, not in CI
- **`pnpm typecheck:fast`**: Fast feedback in seconds; no Effect diagnostics; `pnpm check` is still the gate
- **`pnpm bump:checkers`**: Bump both checker pins to the latest release, install without scripts, report bundled revision alignment, and run both parity pairs; never commit or push
- **`pnpm vendor:agent-sources`**: Shallow-clone Effect, effect-solutions, xstate, alchemy, better-auth, and Foldkit mirrors
- **`pnpm infra:plan`**: Preview the Alchemy Stack diff without applying
- **`pnpm infra:deploy` / `pnpm infra:destroy`**: Apply or tear down the Stack (asks for approval)
- **`pnpm exec lefthook install`**: Install git hooks (also via `prepare`)
- **`pnpm turbo run check test build`**: Required validation before claiming a change is ready

Run `pnpm fix` only when you intend to rewrite files. Finish with `pnpm turbo run check test build`.

## Deploy

Follow [ship](/skills/ship) and `skills/ship/references/project.md` for deployment commands, approval, checks, and recovery.

## Fence (cheating is uncomfortable)

Why lives in `AGENTS.md` / `VISION.md`. The stack and hooks are the enforceable fence. Fence wins over prose.

- Lefthook pre-commit runs `pnpm check` and `pnpm test`. `check` runs strict effect-tsrs; floating Effects and warning-level Effect diagnostics fail. CI type-checks through `check` only.
- Agents must not use `git … --no-verify` (or equivalent hook bypass)
- Blocked by: Pi `.pi/extensions/git-interceptor`, Cursor `.cursor/hooks.json`, Claude Code `.claude/settings.json`
- Policy source: `scripts/vcs-command-policy.js`

If a hook fails, fix the failure. Do not disable the fence.

## Source-first Effect / XState work

Before writing, reviewing, or refactoring Effect or XState code, read the installed Effect package's `AGENTS.md` first, for example `node_modules/effect/AGENTS.md`. It ships with the installed version, so it is never stale. Then inspect vendored source for the pinned versions. Populate mirrors:

```sh
pnpm vendor:agent-sources
# or
./scripts/vendor-agent-sources.sh --refresh
```

Inventory: `.agent_sources/README.md` is generated in the local source mirror and is not part of this repository.

- **Effect Schema, Context.Service, CLI**: `.agent_sources/github.com/Effect-TS/effect/`
- **Idiomatic Effect**: `.agent_sources/github.com/kitlangton/effect-solutions/`
- **XState**: `.agent_sources/github.com/statelyai/xstate/`
- **`@xstate/effect` (v6 Effect bridge)**: `.agent_sources/github.com/statelyai/xstate/packages/xstate-effect/` (`README.md`, `docs/`, `src/*.test.ts`)
- **Alchemy resources, Cloudflare, AWS**: `.agent_sources/github.com/alchemy-run/alchemy/` and https://alchemy.run/llms.txt

Refs are derived from the workspace pins, so bumping a package and re-running the script keeps them matched. The `pi-effect` tool reads the Effect mirror in place; it needs no link.

Mirrors are reference material, not runtime dependencies. Exclude them from typecheck, test, lint, and format. Do not vendor product-specific corpora here.

## Source control

Preserve existing work. Inspect status before editing, stage only files changed for the current task, and do not commit generated output, secrets, or populated `.agent_sources/github.com/` trees. Use the repository's existing source-control tool; do not initialize or migrate one without approval. Never pass `--no-verify` to git.

Do not commit a key, a token, a real upload URL or a populated `.agent_sources/github.com/` tree. The secret scan checks every push; a local green tree is not evidence that the commit is clean.

## Product law

These are this site's rules. Rat Stack's template product law is not law here.

### Share links

- A share id is five characters from `[A-Za-z0-9]`. Do not lengthen it, reuse it or recycle it.
- A screenshot is `https://screencast2.com/{id}.png`. A video page is `https://screencast2.com/{id}`.
- A share link never expires, never changes and never asks the viewer to sign in. Links sent before the move keep working after it.
- `/{id}.png` negotiates on `Sec-Fetch-Dest` and user agent: a browser navigation gets the viewer, everything else gets the raw PNG. `?edit` opens the annotator, `?raw` forces the PNG.
- Every viewer sends `noindex, nofollow`. A public response caches with `public, max-age` and `s-maxage` plus `stale-while-revalidate`; an admin response is `private, no-store`.
- An upload that would collide with an existing id gets a fresh id. Never overwrite a share link.

### Screenshots

- The screenshot is `{id}.png` in the `screencast2` bucket; its metadata is `{id}.json`.
- The upload answers `{ success: true, url, id }`. `url` is the screenshot share link.
- The annotator writes `{id}.png`; the raw link stays the same.
- AI writes title, description and topic into the metadata. A missing `filename` falls back to the id in every template.

### Videos

- The video is `{id}.mp4` or `{id}.webm`. An edit is `{id}_edit_{timestamp}.{ext}`. Originals are never overwritten.
- `{id}.json` holds `activeVersion` and `versions`. A missing or null `activeVersion` serves the original; otherwise the version suffix is served.
- Playback supports range requests. `?version=original` and `?version=edit_xxx` switch versions without copying a file.
- Transcript, title, summary, scenes and topics land in the same metadata. A recording over 25 MB skips transcription and records `processingNote` instead of failing the upload.
- Deleting a video removes every version, the original and the metadata.
- The AI provider is an adapter behind the capability. A page or a feature never calls a provider.

### Admin area

- Sign-in is Cloudflare Access. The `CF_Authorization` cookie carries a JWT; a valid, unexpired `email` claim means admin. There is no second password and no role table.
- Admin-only: delete, reprocess, the versions panel, project keys and settings. Those responses send `Cache-Control: private, no-store`.
- A project key is `sc2_live_` plus 32 hex characters. Store only its SHA-256 hash, in `_api-keys.json`; show the plaintext once, at creation.
- An upload accepts either the shared `UPLOAD_SECRET` bearer or a project key. A project-key upload records `source: "<project-name>"` in the metadata.
- The dashboard reads R2 `list()` metadata and never GETs each object. It caches at the edge for 30 seconds with 60 seconds of `stale-while-revalidate`.

### Themes

Every page supports all three. A page that only works in one theme is unfinished.

- **Day.** `#ffffff` background, `#000000` text, `#eaeaea` borders, `#cccccc` hover borders.
- **Dark.** `#2a2a2a` background, `#ffffff` text, `#444444` borders. The default.
- **AMOLED Black.** `#000000` background, `#ffffff` text, `#222222` borders.

The choice lives in `localStorage` under `sc2-theme` as `light`, `dark` or `black`, applied by an inline script before the first paint. `color-scheme` follows the theme.

### The look

Quiet chrome around the screenshot or the video. One blue accent, `#0070f3`, for the primary action and focus. Success `#22c55e`, warning `#f59e0b`, danger `#ff4444`.

- Surfaces: Day `#ffffff` / `#fafafa` / `#f5f5f5`, Dark `#2a2a2a` / `#222222` / `#333333`, AMOLED `#000000` / `#000000` / `#111111`.
- Text: primary, secondary `#888888`, tertiary `#666666` on dark. Day uses `#000000`, `#666666`, `#888888`.
- Radii: 6px on buttons, inputs and small controls; 8px on cards, panels and dropdowns; 4px on chips and rows; 999px on pills and circles.
- Spacing is a multiple of 4px. Page padding 16px, section gap 24px or 32px.
- Motion: 200ms on colour and border changes. No other movement.
- Type: Geist for UI, Geist Mono for code, logs and metadata. Both fonts are self-hosted; no third-party font host.
- Content grids: fixed 280px cards, `repeat(auto-fill, 280px)`, a 16:9 thumbnail, a title clamped to two lines, date and size underneath.
- Pagination: 12 items, then Load More. Embed the data as JSON and render progressively.
- Admin stats: 28px, weight 600 numbers over 12px uppercase labels.
- Process logs: a collapsible bottom drawer, monospace, colour-coded entries.
- Review the look by eye and by tests. A test that encodes one token is a change detector; a test that proves every page renders in all three themes is not.

### One capability path

- One contract, every surface. Define schemas and metadata with `defineContract`; bind a server-side handler with `implement` and add the capability to `capabilities`. The page, the HTTP API, the MCP toolkit, RPC and code mode are projections in `packages/capability`. Do not add a command, route or tool handler that bypasses a capability.
- Schemas are the contract. Input, output and failure are Effect `Schema`; JSON Schema, OpenAPI and the code-mode declarations derive from them, never hand-written.
- Lifecycles are machines. Finite modes, retries and cancellation live in XState machines started with `createEffectActor`; side effects live in declared `createEffectLogic` actors, never inline.
- The sandbox is a surface, not a bypass. Anything reachable from a code-mode program is a capability and goes through that capability's schemas and handler.
- Gardener rule: add a lint rule before cleaning up a bad pattern; lint baselines only shrink. The routine is `skills/gardener`; before simplifying or replacing a design, run `skills/uncomplect`.

### Tests and errors

- Tautological tests and change-detector tests are harmful. Do not add a regression test for a bug fix without a genuine gap in behaviour coverage.
- Prefer property and model tests over example tests. A domain rule is an `it.prop` over Effect `Arbitrary` inputs; anything with history (sessions, retries, lifecycles) is a model checked over generated command sequences. Plant a bug before trusting a new property: it must fail.
- Errors are part of the interface. Name the failure, keep its source context, say how to fix it and fail at the boundary. A fence message reads `<what>. <why>. Fix: <step>` and the step names a command, file or replacement in a code span.
- A build-time code reference accumulates every independent failure before emitting output. Drift is a warning, never a fallback.

### No comments in code

`no-comments/no-comments` (`scripts/oxlint-plugin-no-comments.ts`) bans comments, after Lauren Tan's Dune rule: agents copy comments and a comment that explains a workaround spreads the workaround. Say it in a name, a type, a test, a commit message or this file. Two kinds survive: tool directives with the reason after `--`, and a one-line `SAFETY:` invariant above a type assertion. Write `// @ts-expect-error -- <reason>`. Credit for borrowed code lives in `PROVENANCE.md`.

### Lint and diagnostics

- Diagnostic overrides are targeted and explained: `// @effect-diagnostics-next-line <rule>:off -- <reason>`. File-level overrides exist only at projection boundaries (`packages/capability/src/to-toolkit.ts`, `to-code-mode.ts`, `to-rpc.ts`) and in process-spawning test files.
- Lint overrides follow the same rule: `// oxlint-disable-next-line <rule> -- <reason>`. Every type assertion carries a one-line `SAFETY:` comment naming the invariant it relies on. Anti-slop overrides exist only where a type is erased on purpose; anywhere else, parse the value at its boundary with Effect `Schema`.
- `no-comments/directive-reason` enforces the reason: every `oxlint-disable*` or `eslint-disable*` comment without text after `--` fails lint.
- Pins stay exact. A vendored dependency carries a matching `minimumReleaseAgeExclude` entry and a removal rule in `vendor/README.md`.

## Secret scan

Every push and every pull request runs `.github/workflows/gitleaks.yml`, plus a full-history scan once a week. Any hit fails the check.

Why: a key-shaped string in a doc, a fixture or a commit is a real leak the moment it is a real key. Gitleaks catches unknown key shapes and trufflehog recognises known key types and can verify a key live; a live check can call a working key dead, so a hit fails and is never left out of the report. The scan looks only at the commits a push or a pull request adds; the weekly run covers all history, because a key removed from the tip is still in the graph. A false hit gets `trufflehog:ignore` on its line, or an entry in `.gitleaks.toml` with a comment saying why it is a false hit. Never widen the allowlist to make a real key pass.

## Architecture

- `apps/web/src/features/<name>/` is a thin route and view. It reads the Model and sends Messages. Components never handle transport, retries or process startup.
- `apps/web/src/client/<name>/` owns the Foldkit program: Model, Messages, `update` and named `Command.define` definitions. Remote state lives in the Model as Foldkit `AsyncData` or a `foldkit/experimental` `Query`.
- `apps/web/src/entry.server.ts` prerenders `/` at build time. Every other path answers 404 until its slice adds the route. Do not add a second server entry.
- `apps/web/src/website.ts` declares the `Website` resource. `apps/infra/alchemy.run.ts` is the whole cloud footprint as one Effect program, and `apps/infra/src/state-store.ts` owns deployment state. No resource is created outside the Stack.
- Share links are routes, not files. A viewer reads metadata from the bucket and streams the object; it never copies a file to make a link work.
- A capability in `packages/capability` is the shared typed edge, imported by both sides. The capability owns the read or write; the browser only renders the result.
- Dependency direction: `apps/web` → `packages/capability` → Effect and Foldkit. `packages/capability` never imports an app. `apps/infra` owns its Stack wiring.
- R2 owns files and metadata. The Alchemy state store owns deployment state. There is no database until a slice needs one, and then the vendor sits behind a job-shaped port.
- Admin auth is Cloudflare Access at the edge. The page reads the `CF_Authorization` claim; it does not implement sign-in.
- The old site keeps serving every page and link until the cutover slice. A new page matches the old one before it replaces it.

One send: feature → Message → `update` → named Command → `RpcClient` over the contract group → shared capability → R2 or the Stack. The server stays authoritative. The Command returns a result Message and `update` folds it into the Model.

## Web feature blueprint

`apps/web/src/features/<name>/` holds a thin route and view. It reads the Model and sends Messages; components never handle transport, retries or process startup. `apps/web/src/client/<name>/` owns the Foldkit program: Model, Messages, `update` and named `Command.define` definitions. Remote state lives in the Model as Foldkit `AsyncData` or a `foldkit/experimental` `Query`. A capability in `packages/capability` is the shared typed edge, imported by both sides. Durable behaviour lives behind the capability, not in the view.

One send follows one path: feature → Message → `update` → named Command → `RpcClient` over the contract's `toRpcGroup` → shared capability → R2 or the Stack. The server stays authoritative. The Command returns a result Message and `update` folds it into the Model.

## Boundaries and sign-off

- Safe by default: docs and `VISION.md` / `AGENTS.md` / `.pi` edits; new or tightened tests; a targeted diagnostic override with a written reason; tightening a lint rule; adding a capability; a page or route that keeps every existing share link; `pnpm infra:plan`; any change under `apps/infra`, and `pnpm infra:deploy` once the plan shows only the intended diff and the gate passes.
- Needs owner sign-off: adding or changing a dependency version (pins are exact and CI installs cold); any edit to `oxlint.config.ts`, the diagnostics map in `tsconfig.base.json`, `lefthook.yml`, `.github/workflows/`, or `scripts/vcs-command-policy.js` that loosens the fence or the secret scan; changing the share link format or the id length; `pnpm infra:destroy`, and a deploy whose plan replaces or deletes a resource; deleting the old site; widening sandbox permissions or adding a runtime that reaches the network; exposing `serve` or `mcp` beyond localhost; vendoring a package as a `file:` tarball; deleting `.agent_sources/` or `vendor/`.
- The worker autonomy ladder below applies. Rung 3 covers everything in Needs owner sign-off; the runner never merges or deploys as a worker except through the project's ship path.

## Worker autonomy ladder

A worker acts at the lowest rung that applies. Climb only when the rung below does not cover the step.

- **0 — Do it**: Fix your own red CI, failing hook, or stale git snapshot. Arm a wait watch. Read, edit, and test inside your write scope.
- **1 — Do it and report**: Commit on your branch. Tighten a test. Edit docs. Report what changed and which checks ran.
- **2 — Ask the desk or owner**: A choice that changes scope, a guarantee, or the design, where the repo does not decide.
- **3 — Owner sign-off**: Everything in "Needs owner sign-off" below.
- **Never — Do not do this**: `--no-verify` or any hook bypass. Merging or deploying as a worker. Force-pushing. Secrets or customer data in a PR.

At rung 2 or 3, ask one question with a recommendation. Keep doing independent work while you wait. Red CI is work, not a question: reproduce it, fix it, and push.

Never end a turn "waiting" without a wake. Procedure: `skills/rat-stack-mode/principles/own-your-wait.md`.
