# screencast2-web

[screencast2.com](https://screencast2.com) on Rat Stack, started from [joelhooks/rat-stack](https://github.com/joelhooks/rat-stack) at `10152920`.

The site is a Foldkit app in `apps/web`, deployed as a Cloudflare Worker by the Alchemy Stack in `apps/infra`. Capabilities project onto a command, an HTTP API, an MCP toolkit, an RPC surface, and code mode through `packages/capability`.

`AGENTS.md` is the law for agents. `VISION.md` carries intent. The product rules, the three themes and the look live in `AGENTS.md`. The old Pages site in `valentinyeo/screencast2-web` keeps serving until the cutover slice.

## Local setup

Node `24.18.0` and pnpm `11.3.0` are the supported versions.

```sh
corepack enable
pnpm install
pnpm dev
```

## Commands

```sh
pnpm check          # lockfile, env schema, typecheck, type-aware lint, format
pnpm test           # security-audit checks, then the Vitest suites
pnpm build          # Foldkit client, SSR entry, and prerendered HTML
pnpm fix            # apply Oxfmt and safe Oxlint fixes
pnpm infra:plan     # preview the Alchemy Stack diff
pnpm infra:deploy   # apply the Stack
```

The same gates run in GitHub Actions on every pull request (`.github/workflows/ci.yml`). Every push and pull request also runs the secret scan (`.github/workflows/gitleaks.yml`); the reason is in `AGENTS.md`. Nothing builds on our own server.
