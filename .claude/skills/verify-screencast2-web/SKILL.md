---
name: verify-screencast2-web
description: End-to-end live verification skill for screencast2.com on Rat Stack. Drives public pages, PNG content negotiation, video byte-range streaming, Access 401 admin gates, 3-theme markup, and optional authenticated upload/playback/cleanup round-trips against a live Worker preview and compares against production screencast2.com.
---

# Verify Screencast2 Web

Prove that the Rat Stack Cloudflare Worker matches `https://screencast2.com` across every user-facing route, header contract, auth boundary, and Screencast2 Recorder upload path.

## Preconditions

- Target preview Worker URL (`PREVIEW_URL`, e.g. `https://screencast2-web-rs-preview.<account>.workers.dev`).
- Production reference URL (`PROD_URL`, default `https://screencast2.com`).
- Optional authenticated upload round-trip requires `SC2_UPLOAD_SECRET` in the environment (never printed or committed; uploaded probe objects are deleted in the same run).

## Steps

1. **Run the automated parity probe against the live preview:**
   ```bash
   PREVIEW_URL="https://screencast2-web-rs-preview.<account>.workers.dev" \
   PROD_URL="https://screencast2.com" \
   node .claude/skills/verify-screencast2-web/scripts/verify-preview.mjs
   ```
   Confirm every check exits `0`:
   - `GET /` returns HTTP 200 HTML with zero third-party CDN script/font links (`cdn.plyr.io`, `cdn.vercel.com`, `esm.sh`, `unpkg.com`).
   - `GET /api/health` returns HTTP 200 JSON `{ ok: true }`.
   - `GET /shortcuts` returns HTTP 200 HTML with `Cache-Control` public caching and all 12 Screencast2 Recorder shortcuts (upload + local).
   - `GET /hubs` returns HTTP 200 HTML with all three theme tokens (`light`, `dark`, `black`) and `sc2-theme` pre-paint bootstrap.
   - Unauthenticated `GET /admin`, `GET /settings`, `GET /api-keys`, and `POST /api/admin/*` return `401` (or `302` redirect to Access/login) with `Cache-Control: private, no-store` — never leaking admin content or keys.
   - Unauthenticated `GET /<existing>.png?edit` redirects `302` to `/admin/edit/<existing>.png` with `Cache-Control: private, no-store`.
   - `GET /<existing>.png` with `Sec-Fetch-Dest: document` and a browser `User-Agent` returns `text/html` viewer with `noindex, nofollow`; with `curl` UA or `?raw` returns `image/png` with public cache headers.
   - `GET /video/<existing>` with `Range: bytes=0-1023` returns `206 Partial Content` with `Content-Range` and `Accept-Ranges: bytes`.
   - `POST /api/upload` and `POST /api/upload-screenshot` without a Bearer token return `401 Unauthorized` with CORS headers.

2. **Run authenticated Screencast2 Recorder upload-to-delete round-trip (when `SC2_UPLOAD_SECRET` is set):**
   ```bash
   PREVIEW_URL="https://screencast2-web-rs-preview.<account>.workers.dev" \
   SC2_UPLOAD_SECRET="<secret>" \
   node .claude/skills/verify-screencast2-web/scripts/verify-preview.mjs --with-upload
   ```
   Verifies:
   - Multipart `POST /api/upload-screenshot` returns `{ success: true, url, id }`.
   - `GET /<id>.png?raw` returns the exact uploaded PNG bytes.
   - `GET /<id>.png` as a browser navigation renders the 3-theme viewer HTML.
   - Cleanup deletes the probe screenshot via authenticated delete and confirms `GET /<id>.png?raw` returns `404`.

3. **Capture before/after visual parity evidence:**
   Open `/` , `/shortcuts`, `/hubs`, a real screenshot link, and a real video link on both `PROD_URL` and `PREVIEW_URL` in a headless browser (Day, Dark, and AMOLED Black themes) and compare layout, console errors (must be 0), and network failures (must be 0).

## Evidence required before claiming done

- Full stdout of `verify-preview.mjs` showing `VERIFY_PREVIEW_OK`.
- Live `PREVIEW_URL`, HTTP status table for every checked route, and before/after visual parity screenshots when UI changed.
