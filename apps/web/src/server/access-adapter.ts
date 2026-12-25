import { Clock, Effect, Layer, Result, Schema } from "effect";
import { Base64Url } from "effect/encoding";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";

import { StorageError } from "../domain/media.js";
import { AccessVerifier } from "../domain/ports.js";
import type { AccessVerifierService } from "../domain/ports.js";

export const ACCESS_TEAM_DOMAIN = "https://vwo-analyzer.cloudflareaccess.com";

export const ACCESS_AUD =
  "cb2b40b860ee2cd7fa716d200b05161503d71029157863f2f62d4993f546b077";

const ACCESS_KEYS_URL = `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`;

const textDecoder = new TextDecoder();

const textEncoder = new TextEncoder();

const JwtHeaderSchema = Schema.Struct({
  alg: Schema.String,
  kid: Schema.optionalKey(Schema.String),
});

const JwtPayloadSchema = Schema.Struct({
  aud: Schema.Union([Schema.String, Schema.Array(Schema.String)]),
  exp: Schema.Finite,
  iss: Schema.String,
});

export const AccessJwkSchema = Schema.Struct({
  e: Schema.String,
  kid: Schema.String,
  kty: Schema.String,
  n: Schema.String,
});

export type AccessJwk = typeof AccessJwkSchema.Type;

const AccessCertsSchema = Schema.Struct({
  keys: Schema.Array(AccessJwkSchema),
});

const emptyKeys: readonly AccessJwk[] = [];

const decodeSegment = (segment: string): Uint8Array | null => {
  const decoded = Base64Url.decode(segment);

  return Result.isFailure(decoded) ? null : decoded.success;
};

export const extractAccessToken = (request: Request): string | null => {
  const header = request.headers.get("Cf-Access-Jwt-Assertion");

  if (header !== null && header.trim().length > 0) {
    return header.trim();
  }

  const cookie = request.headers.get("cookie");

  if (cookie === null) {
    return null;
  }

  for (const part of cookie.split(";")) {
    const trimmed = part.trim();

    if (trimmed.startsWith("CF_Authorization=")) {
      const value = trimmed.slice("CF_Authorization=".length);

      return value.length > 0 ? value : null;
    }
  }

  return null;
};

export const verifyAccessJwt = (
  token: string,
  fetchKeys: Effect.Effect<readonly AccessJwk[], StorageError>,
  nowMs: number
): Effect.Effect<boolean> =>
  Effect.gen(function* verifyAccessJwtEffect() {
    const parts = token.split(".");

    if (parts.length !== 3) {
      return false;
    }

    const encodedHeader = parts[0];
    const encodedPayload = parts[1];
    const encodedSignature = parts[2];

    if (
      encodedHeader === undefined ||
      encodedPayload === undefined ||
      encodedSignature === undefined
    ) {
      return false;
    }

    const headerBytes = decodeSegment(encodedHeader);

    if (headerBytes === null) {
      return false;
    }

    const headerDecoded = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(JwtHeaderSchema)
    )(textDecoder.decode(headerBytes)).pipe(Effect.result);

    if (Result.isFailure(headerDecoded)) {
      return false;
    }

    const header = headerDecoded.success;

    if (header.alg !== "RS256") {
      return false;
    }

    const payloadBytes = decodeSegment(encodedPayload);

    if (payloadBytes === null) {
      return false;
    }

    const payloadDecoded = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(JwtPayloadSchema)
    )(textDecoder.decode(payloadBytes)).pipe(Effect.result);

    if (Result.isFailure(payloadDecoded)) {
      return false;
    }

    const payload = payloadDecoded.success;
    const audiences = Array.isArray(payload.aud)
      ? payload.aud
      : [payload.aud];

    if (!audiences.includes(ACCESS_AUD)) {
      return false;
    }

    if (payload.iss !== ACCESS_TEAM_DOMAIN) {
      return false;
    }

    if (!(payload.exp * 1000 > nowMs)) {
      return false;
    }

    const keys = yield* fetchKeys.pipe(
      Effect.orElseSucceed(() => emptyKeys)
    );

    const jwk = keys.find((key) => key.kid === header.kid);

    if (jwk === undefined) {
      return false;
    }

    const signature = decodeSegment(encodedSignature);

    if (signature === null) {
      return false;
    }

    const cryptoKeyDecoded = yield* Effect.tryPromise({
      catch: () =>
        new StorageError({
          detail: "Access JWK import failed",
          operation: "access.importKey",
        }),
      try: () =>
        globalThis.crypto.subtle.importKey(
          "jwk",
          jwk,
          { hash: "SHA-256", name: "RSASSA-PKCS1-v1_5" },
          false,
          ["verify"]
        ),
    }).pipe(Effect.result);

    if (Result.isFailure(cryptoKeyDecoded)) {
      return false;
    }

    const signingInput = textEncoder.encode(
      `${encodedHeader}.${encodedPayload}`
    );

    return yield* Effect.tryPromise({
      catch: () =>
        new StorageError({
          detail: "Access signature verification failed",
          operation: "access.verify",
        }),
      try: () =>
        globalThis.crypto.subtle.verify(
          "RSASSA-PKCS1-v1_5",
          cryptoKeyDecoded.success,
          signature,
          signingInput
        ),
    }).pipe(Effect.orElseSucceed(() => false));
  });

const fetchAccessKeys: Effect.Effect<readonly AccessJwk[], StorageError> =
  Effect.gen(function* fetchAccessKeysEffect() {
    const client = yield* HttpClient.HttpClient;

    const response = yield* client.get(ACCESS_KEYS_URL).pipe(
      Effect.mapError(
        () =>
          new StorageError({
            detail: "Access certs request failed",
            operation: "access.fetchKeys",
          })
      )
    );

    if (response.status < 200 || response.status >= 300) {
      return yield* new StorageError({
        detail: `HTTP ${response.status}`,
        operation: "access.fetchKeys",
      });
    }

    const body = yield* response.text.pipe(
      Effect.mapError(
        () =>
          new StorageError({
            detail: "Access certs body failed",
            operation: "access.fetchKeys",
          })
      )
    );

    const certs = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(AccessCertsSchema)
    )(body).pipe(
      Effect.mapError(
        () =>
          new StorageError({
            detail: "Access certs JSON is invalid",
            operation: "access.fetchKeys",
          })
      )
    );

    return certs.keys;
  }).pipe(Effect.provide(FetchHttpClient.layer));

export const makeCloudflareAccessVerifierLayer =
  (): Layer.Layer<AccessVerifier> => {
    const service: AccessVerifierService = {
      isAdminRequest: (request) =>
        Effect.gen(function* isAdminRequestEffect() {
          const token = extractAccessToken(request);

          if (token === null) {
            return false;
          }

          const nowMs = yield* Clock.currentTimeMillis;

          return yield* verifyAccessJwt(token, fetchAccessKeys, nowMs);
        }),
      verifyToken: (token) =>
        Effect.gen(function* verifyTokenEffect() {
          const nowMs = yield* Clock.currentTimeMillis;

          return yield* verifyAccessJwt(token, fetchAccessKeys, nowMs);
        }),
    };

    return Layer.succeed(AccessVerifier, AccessVerifier.of(service));
  };
