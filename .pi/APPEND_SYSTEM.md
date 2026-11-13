# Project context

Pi appends this file to its system prompt for sessions in this repository. It is product context, not law. `AGENTS.md` is the law and `VISION.md` is the intent.

- This repository is screencast2.com: the site that stores, plays, edits and shares screenshots and recordings sent by the Screencast2 capture app.
- Product rules live in `AGENTS.md`: share links, screenshots, videos, the admin area, the three themes and the look. Read them before a page, a route or a capability.
- The three themes are Day, Dark and AMOLED Black. Dark is the default. The one accent is `#0070f3`. Never add a second accent.
- Share links: a screenshot is `/{id}.png`, a video page is `/{id}`, and the id is five characters. Links never expire and never change. Old links keep working through the move.
- The original upload is never overwritten. A video edit is a new version in the metadata, not a replacement file.
- Admin is Cloudflare Access through the `CF_Authorization` claim. Admin responses are `private, no-store`.
- The site runs on Rat Stack, pinned at `10152920`: Effect `4.1.2`, Foldkit `0.170.0` with `@foldkit/ui` and `@foldkit/vite-plugin`, Alchemy `2.0.0-beta.85`, TypeScript `7.0.2` strict, and pnpm `11.3.0` on Node `24.18.0`.
- `apps/web/src/entry.server.ts` prerenders `/` at build time and answers every other path with 404 until its slice adds the route. Keep one server entry.
- `apps/web/src/website.ts` and `apps/infra/alchemy.run.ts` are the only place the cloud is declared. Do not create a resource outside the Stack.
- The fence is `pnpm check`, `pnpm test`, `pnpm build`, lefthook, and the hooks that block `git --no-verify`. If a hook fails, fix it.
- Every push and pull request runs the secret scan. A key-shaped string is a leak; never widen the allowlist for a real key. The reason is in `AGENTS.md`.
- No comments in code. A tool directive needs a reason after `--`; a type assertion needs one `SAFETY:` line. Everything else goes in a name, a test, the commit or `AGENTS.md`.
- Current focus: the eighteen-slice move at https://app.hypertask.ai/detail/project-2060/2017. The old site stays live until the cutover slice. No page replaces an old one until it matches.
