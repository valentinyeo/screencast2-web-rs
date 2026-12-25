# Vision

screencast2.com turns a screenshot or a screen recording into a link you can paste anywhere.

## What it is

The web half of Screencast2. The Windows capture app lives in its own product and uploads here. This site stores the file, plays it back, annotates it, edits it, and hands back a short link. One shortcut on the desktop becomes one URL on the clipboard.

## Who it is for

- People who send a screen to a teammate, a customer, a bug report or a chat.
- Agents and scripts that upload through a project key and get a public URL back.
- The admins who keep the bucket tidy and reprocess what the AI missed.

## Scope

This repository and the site at screencast2.com. The capture app is out of scope. The old site stays live until the last slice of the move matches it.

## What the site does

- **Screenshots.** `https://screencast2.com/{id}.png` returns the raw image to scripts, tools and image tags, and a light viewer to a person in a browser. `?edit` opens the annotator. `?raw` forces the file.
- **Videos.** `https://screencast2.com/{id}` plays the recording with its transcript, summary, scenes, topics and chat. The editor cuts and exports without touching the original.
- **Share links.** A five-character id. Links never expire and never change, including the links sent before this move.
- **Admin.** Sign in through Cloudflare Access. The dashboard lists and filters everything, deletes, reprocesses, switches video versions and manages project keys.
- **Themes.** Three of them: Day, Dark and AMOLED Black. Dark is the default.

## Themes

The theme is a reader preference, stored as `sc2-theme` in the browser and applied before the first paint so the page never flashes the wrong colour.

- **Day.** White background, black text, light borders.
- **Dark.** Dark grey background, white text. The default for everyone who has not chosen.
- **AMOLED Black.** Pure black background for OLED screens, with the same white text.

The admin area and every viewer follow the same three themes. A page that only supports one is unfinished.

## The look

Quiet chrome around loud content. The screenshot or the video is the brightest thing on the page. Black and grey surfaces, thin borders, no decoration, no gradients, no third-party script in the read path.

One blue accent, `#0070f3`, and only for the primary action and focus. Success is `#22c55e`, warning `#f59e0b`, danger `#ff4444`. Corners are 6px on controls and 8px on panels and cards. Spacing is a multiple of 4px. Colour and border changes take 200ms and nothing else moves.

Text is Geist, and Geist Mono for code, logs and metadata. Both fonts are self-hosted. Content grids use fixed 280px cards with a 16:9 thumbnail, a title clamped to two lines, and the date and size underneath. Lists page 12 at a time behind Load More.

`AGENTS.md` owns the exact tokens and the rules that keep the look consistent.

## Principles

1. **The link is the product.** It never breaks, never expires and never asks the viewer to sign in. A short link that stops working is the worst bug this site can ship.
2. **The original is sacred.** An edit is a new version with its own key. The uploaded file is never overwritten.
3. **Reading is cheap.** List views read object metadata, never the objects. Public pages cache at the edge. Fonts are served from our own origin.
4. **The look stays quiet.** The screen recording is the content. Chrome that competes with it is a bug.
5. **One path through the system.** A feature is a capability with one contract; the page, the API and the commands are projections of it.
6. **The old site stays live until the new one matches.** The move is eighteen slices. Every page and every share link keeps working through the cutover.

## How we build

Screencast2.com runs on Rat Stack, pinned at `10152920`: Effect 4.1.2, Foldkit 0.170.0, TypeScript 7.0.2 in strict mode, Alchemy 2.0.0-beta.85 for the cloud, and pnpm 11.3.0. The fence is the type-aware lint, the Effect language service and the hooks that block a bypass. `AGENTS.md` is the law for agents and contributors.

Nothing builds on our own server. GitHub checks run on every pull request and a merge deploys.

## Status

The move is in progress. The old site still serves every page and link. The new site builds, checks and deploys from this repository, and the slices from skeleton to cutover land one at a time: https://app.hypertask.ai/detail/project-2060/2017

## Boundaries

- Safe by default: docs, tests, a new capability, a page that keeps every existing link, a tightening of the fence.
- Needs owner sign-off: a new product promise, a dependency change, infrastructure that replaces or deletes a resource, and any loosening of the hooks or the secret scan.
- Never: break a share link, overwrite an original upload, print a key in a page or a log, weaken the secret scan, or delete the old site before the cutover proves it.

## Will not do for now

- Viewer accounts, comments or a social feed.
- A public gallery that competes with the share link.
- A second way to upload that skips the capability path.
- Building or testing on the server that hosts this repository.
