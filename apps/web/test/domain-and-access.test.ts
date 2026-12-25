import { describe, expect, it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import * as Arbitrary from "effect/Arbitrary";

import {
  escapeHtml,
  generateApiKey,
  generateShareId,
  negotiatePngRequest,
  parseByteRange,
  removeFromTopicsIndexPure,
  resolveVideoKey,
  sha256Hex,
  slugify,
  StorageError,
  updateTopicsIndexPure,
} from "../src/domain/media.js";
import type { TopicsIndex } from "../src/domain/media.js";
import { MediaStore, makeFakeMediaStoreLayer } from "../src/domain/ports.js";
import {
  ACCESS_AUD,
  ACCESS_TEAM_DOMAIN,
  extractAccessToken,
  verifyAccessJwt,
} from "../src/server/access-adapter.js";
import type { AccessJwk } from "../src/server/access-adapter.js";

const encodeSegment = (text: string): string =>
  Buffer.from(text).toString("base64url");

const signJwt = (
  privateKey: CryptoKey,
  headerText: string,
  payloadText: string
): Effect.Effect<string, StorageError> =>
  Effect.gen(function* signJwtEffect() {
    const header = encodeSegment(headerText);
    const payload = encodeSegment(payloadText);
    const signingInput = new TextEncoder().encode(`${header}.${payload}`);

    const signature = yield* Effect.tryPromise({
      catch: () =>
        new StorageError({
          detail: "test signing failed",
          operation: "test.signJwt",
        }),
      try: () =>
        globalThis.crypto.subtle.sign(
          "RSASSA-PKCS1-v1_5",
          privateKey,
          signingInput
        ),
    });

    const signatureText = Buffer.from(new Uint8Array(signature)).toString(
      "base64url"
    );

    return `${header}.${payload}.${signatureText}`;
  });

const totalSize = Arbitrary.schema(
  Schema.Int.check(Schema.isBetween({ maximum: 100_000, minimum: 1 }))
);

const byteStart = Arbitrary.schema(
  Schema.Int.check(Schema.isBetween({ maximum: 100_000, minimum: 0 }))
);

const fetchDestination = Schema.NullOr(
  Schema.Literals(["document", "script", "image", "empty"])
);

describe("domain properties", () => {
  it.prop(
    "parseByteRange accepts in-bounds start ranges and rejects starts past the end",
    { total: totalSize, start: byteStart },
    ({ total, start }) => {
      const parsed = parseByteRange(`bytes=${start}-`, total);

      if (start >= total) {
        expect(parsed).toBeNull();
      } else {
        expect(parsed).toStrictEqual({ end: total - 1, start });
      }
    }
  );

  it.prop(
    "slugify is idempotent and emits only lowercase, digits, and single hyphens",
    { text: Schema.String },
    ({ text }) => {
      const slug = slugify(text);

      expect(slugify(slug)).toBe(slug);
      expect(slug).toMatch(/^[a-z0-9-]*$/u);
      expect(slug).not.toMatch(/^-|-$|--/u);
    }
  );

  it.prop(
    "escapeHtml removes raw markup delimiters from arbitrary text",
    { text: Schema.String },
    ({ text }) => {
      const escaped = escapeHtml(text);

      expect(escaped).not.toMatch(/[<>"']/u);
      expect(escaped).toBe(
        text
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll('"', "&quot;")
          .replaceAll("'", "&#039;")
      );
    }
  );

  it.prop(
    "png negotiation always serves raw bytes when ?raw is set",
    {
      dest: fetchDestination,
      edit: Schema.Boolean,
      userAgent: Schema.String,
    },
    ({ dest, edit, userAgent }) => {
      expect(negotiatePngRequest(dest, userAgent, true, edit)).toBe("raw");
    }
  );

  it.prop(
    "bots and non-document fetches get raw bytes while browser navigation gets the viewer",
    {
      dest: fetchDestination,
      userAgent: Schema.String,
    },
    ({ dest, userAgent }) => {
      const botResult = negotiatePngRequest(
        "document",
        `${userAgent} bot`,
        false,
        false
      );

      expect(botResult).toBe("raw");

      const nonDocument = negotiatePngRequest(
        dest === "document" ? "image" : dest,
        "Mozilla/5.0 Safari/605",
        false,
        false
      );

      expect(nonDocument).toBe("raw");

      const browser = negotiatePngRequest(
        "document",
        "Mozilla/5.0 Safari/605",
        false,
        false
      );

      expect(browser).toBe("viewer");

      const edit = negotiatePngRequest(
        "document",
        "Mozilla/5.0 Safari/605",
        false,
        true
      );

      expect(edit).toBe("edit");
    }
  );
});

describe("domain functions", () => {
  it.effect("generateShareId returns five alphanumeric characters", () =>
    Effect.gen(function* shareId() {
      const id = yield* generateShareId();

      expect(id).toMatch(/^[A-Za-z0-9]{5}$/u);
    })
  );

  it.effect(
    "generateApiKey returns the project prefix and 32 lowercase hex characters",
    () =>
      Effect.gen(function* apiKey() {
        const key = yield* generateApiKey();

        expect(key).toMatch(/^sc2_live_[0-9a-f]{32}$/u);
      })
  );

  it.effect("sha256Hex matches the known abc digest", () =>
    Effect.gen(function* digest() {
      const value = yield* sha256Hex("abc");

      expect(value).toBe(
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
      );
    })
  );

  it("resolveVideoKey picks original, explicit, and active versions", () => {
    expect(resolveVideoKey("abc12", "webm", null, null)).toBe("abc12.webm");
    expect(resolveVideoKey("abc12", "webm", "original", "edit_1")).toBe(
      "abc12.webm"
    );
    expect(resolveVideoKey("abc12", "mp4", "edit_1", "edit_2")).toBe(
      "abc12_edit_1.mp4"
    );
    expect(resolveVideoKey("abc12", "webm", null, "edit_2")).toBe(
      "abc12_edit_2.webm"
    );
    expect(resolveVideoKey("abc12", "webm", "", "")).toBe("abc12.webm");
  });

  it("parseByteRange validates bounded and suffix ranges", () => {
    expect(parseByteRange("bytes=0-9", 100)).toStrictEqual({
      end: 9,
      start: 0,
    });
    expect(parseByteRange("bytes=90-", 100)).toStrictEqual({
      end: 99,
      start: 90,
    });
    expect(parseByteRange("bytes=-10", 100)).toStrictEqual({
      end: 99,
      start: 90,
    });
    expect(parseByteRange("bytes=50-500", 100)).toStrictEqual({
      end: 99,
      start: 50,
    });
    expect(parseByteRange("bytes=100-", 100)).toBeNull();
    expect(parseByteRange("bytes=9-2", 100)).toBeNull();
    expect(parseByteRange("items=0-1", 100)).toBeNull();
  });

  it("topics index updates keep counts exact and prune empty topics", () => {
    const empty: TopicsIndex = {
      topics: {},
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    };

    const updated = updateTopicsIndexPure(
      empty,
      "abc12",
      [
        { confidence: 0.9, label: "Effect", slug: "effect" },
        { confidence: 0.8, label: "Web", slug: "web" },
      ],
      "Demo",
      "video",
      "2026-01-02T00:00:00.000Z",
      "2026-01-02T00:00:01.000Z"
    );

    expect(updated.updatedAt).toBe("2026-01-02T00:00:01.000Z");
    expect(updated.topics.effect?.count).toBe(1);
    expect(updated.topics.web?.items[0]?.id).toBe("abc12");

    const replaced = updateTopicsIndexPure(
      updated,
      "abc12",
      [{ confidence: 0.7, label: "Effect", slug: "effect" }],
      "Demo 2",
      "video",
      "2026-01-02T00:00:00.000Z",
      "2026-01-02T00:00:02.000Z"
    );

    expect(replaced.topics.effect?.count).toBe(1);
    expect(replaced.topics.effect?.items[0]?.title).toBe("Demo 2");
    expect(replaced.topics.web).toBeUndefined();

    const removed = removeFromTopicsIndexPure(
      replaced,
      "abc12",
      "2026-01-02T00:00:03.000Z"
    );

    expect(removed.changed).toBe(true);
    expect(removed.index.topics).toStrictEqual({});

    const unchanged = removeFromTopicsIndexPure(
      removed.index,
      "abc12",
      "2026-01-02T00:00:04.000Z"
    );

    expect(unchanged.changed).toBe(false);
  });

  it.effect(
    "fake media store round-trips bytes, json, ranges, listing, and deletes",
    () =>
      Effect.gen(function* storeRoundTrip() {
        const store = yield* MediaStore;
        const bytes = new Uint8Array([1, 2, 3, 4]);

        yield* store.putBytes("abc12.png", bytes, "image/png", {
          title: "Shot",
        });
        yield* store.putJson("abc12.json", '{"ok":true}');
        yield* store.putBytes("snap.png", new Uint8Array([9]), "image/png");

        const head = yield* store.head("abc12.png");

        expect(head?.size).toBe(4);
        expect(head?.customMetadata.title).toBe("Shot");
        expect(yield* store.getBytes("abc12.png")).toStrictEqual(bytes);
        expect(yield* store.getRangeBytes("abc12.png", 1, 2)).toStrictEqual(
          new Uint8Array([2, 3])
        );
        expect(yield* store.getText("abc12.json")).toBe('{"ok":true}');

        const page = yield* store.listPage(2);
        const all = yield* store.listAll();

        expect(page.entries).toHaveLength(2);
        expect(page.truncated).toBe(true);
        expect(page.cursor).not.toBeNull();
        expect(all.map((entry) => entry.key)).toStrictEqual([
          "abc12.json",
          "abc12.png",
          "snap.png",
        ]);

        if (page.cursor !== null) {
          const next = yield* store.listPage(2, page.cursor);

          expect(next.entries).toHaveLength(1);
          expect(next.truncated).toBe(false);
        }

        yield* store.deleteKeys(["abc12.png", "abc12.json", "snap.png"]);

        expect(yield* store.listAll()).toStrictEqual([]);
        expect(yield* store.head("abc12.png")).toBeNull();
      }).pipe(Effect.provide(makeFakeMediaStoreLayer()))
  );

  it.effect(
    "verifyAccessJwt accepts a valid RS256 token and rejects forged claims",
    () =>
      Effect.gen(function* accessTokens() {
        const keyPair = yield* Effect.tryPromise({
          catch: () =>
            new StorageError({
              detail: "test key generation failed",
              operation: "test.generateKey",
            }),
          try: () =>
            globalThis.crypto.subtle.generateKey(
              {
                hash: "SHA-256",
                modulusLength: 2048,
                name: "RSASSA-PKCS1-v1_5",
                publicExponent: new Uint8Array([1, 0, 1]),
              },
              true,
              ["sign", "verify"]
            ),
        });

        const exported = yield* Effect.tryPromise({
          catch: () =>
            new StorageError({
              detail: "test key export failed",
              operation: "test.exportKey",
            }),
          try: () =>
            globalThis.crypto.subtle.exportKey("jwk", keyPair.publicKey),
        });

        const jwk: AccessJwk = {
          e: exported.e ?? "",
          kid: "test-kid",
          kty: exported.kty ?? "RSA",
          n: exported.n ?? "",
        };

        const keys: readonly AccessJwk[] = [jwk];
        const fetchKeys = Effect.succeed(keys);
        const nowMs = 1_800_000_000_000;
        const headerText = JSON.stringify({
          alg: "RS256",
          kid: "test-kid",
          typ: "JWT",
        });

        const exp = Math.floor(nowMs / 1000) + 300;
        const validToken = yield* signJwt(
          keyPair.privateKey,
          headerText,
          JSON.stringify({
            aud: ACCESS_AUD,
            exp,
            iss: ACCESS_TEAM_DOMAIN,
          })
        );

        expect(yield* verifyAccessJwt(validToken, fetchKeys, nowMs)).toBe(
          true
        );

        const expiredToken = yield* signJwt(
          keyPair.privateKey,
          headerText,
          JSON.stringify({
            aud: ACCESS_AUD,
            exp: Math.floor(nowMs / 1000) - 10,
            iss: ACCESS_TEAM_DOMAIN,
          })
        );

        expect(yield* verifyAccessJwt(expiredToken, fetchKeys, nowMs)).toBe(
          false
        );

        const wrongAudience = yield* signJwt(
          keyPair.privateKey,
          headerText,
          JSON.stringify({
            aud: "some-other-audience",
            exp,
            iss: ACCESS_TEAM_DOMAIN,
          })
        );

        expect(
          yield* verifyAccessJwt(wrongAudience, fetchKeys, nowMs)
        ).toBe(false);

        const wrongIssuer = yield* signJwt(
          keyPair.privateKey,
          headerText,
          JSON.stringify({
            aud: ACCESS_AUD,
            exp,
            iss: "https://other.cloudflareaccess.com",
          })
        );

        expect(yield* verifyAccessJwt(wrongIssuer, fetchKeys, nowMs)).toBe(
          false
        );

        const [tokenHeader, tokenPayload, tokenSignature] =
          validToken.split(".");

        if (
          tokenHeader !== undefined &&
          tokenPayload !== undefined &&
          tokenSignature !== undefined
        ) {
          const flipped =
            (tokenSignature.startsWith("A") ? "B" : "A") +
            tokenSignature.slice(1);
          const tampered = `${tokenHeader}.${tokenPayload}.${flipped}`;

          expect(yield* verifyAccessJwt(tampered, fetchKeys, nowMs)).toBe(
            false
          );
        }
      })
  );

  it("extractAccessToken reads the Access header before the cookie", () => {
    const headerRequest = new Request("https://screencast2.com/abc12", {
      headers: { "Cf-Access-Jwt-Assertion": "header-token" },
    });

    const cookieRequest = new Request("https://screencast2.com/abc12", {
      headers: { cookie: "other=1; CF_Authorization=cookie-token" },
    });

    expect(extractAccessToken(headerRequest)).toBe("header-token");
    expect(extractAccessToken(cookieRequest)).toBe("cookie-token");
    expect(
      extractAccessToken(new Request("https://screencast2.com/abc12"))
    ).toBeNull();
  });
});
