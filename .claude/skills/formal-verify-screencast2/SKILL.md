---
name: formal-verify-screencast2
description: Formal BFS model checker for screencast2.com safety invariants: original video immutability, share-link collision safety, Cloudflare Access auth boundary, full multi-version delete completeness, and PNG content negotiation determinism.
---

# Formal Verification for Screencast2 Web

Exhaustively model-checks the state space of `screencast2.com` media storage, versioning, authentication, and content negotiation via `formal/check_screencast2_invariants.py`.

## Covered code

- `apps/web/src/domain/media.ts`
- `apps/web/src/server/access-adapter.ts`
- `apps/web/src/server/r2-store.ts`

## Invariants checked

1. **Original Video Immutability:** No sequence of uploads, edits, version switches, or reverts overwrites the original `{id}.{ext}` object bytes.
2. **Share Link Collision Safety:** Re-uploading a colliding ID allocates a fresh ID and never overwrites an existing live share link.
3. **Admin Auth Boundary:** Unauthenticated, expired, wrong-audience, or wrong-issuer requests never authorize admin mutations.
4. **Delete Completeness:** Deleting a video removes original, every edit version, `{id}.json`, and every topic-index reference (zero orphaned keys).
5. **PNG Content Negotiation Determinism:** `?raw` and bot/CLI user agents always get raw PNG bytes; unauthenticated `?edit` always redirects to `/admin/edit/{id}` and never serves editor HTML.

## Run

```bash
python3 formal/check_screencast2_invariants.py --self-test
```

Must print `FORMAL_OK` and `SELF_TEST_OK` (confirming planted faults fail every invariant).
