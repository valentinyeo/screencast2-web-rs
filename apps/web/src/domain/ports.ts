import { Context, Effect, Layer } from "effect";

import type {
  ListingEntry,
  StorageError,
  TranscriptSegment,
  UpstreamAiError,
} from "./media.js";

export interface MediaListPage {
  readonly entries: readonly ListingEntry[];
  readonly cursor: string | null;
  readonly truncated: boolean;
}

export interface MediaStoreService {
  readonly head: (
    key: string
  ) => Effect.Effect<ListingEntry | null, StorageError>;
  readonly getBytes: (
    key: string
  ) => Effect.Effect<Uint8Array | null, StorageError>;
  readonly getRangeBytes: (
    key: string,
    offset: number,
    length: number
  ) => Effect.Effect<Uint8Array | null, StorageError>;
  readonly getText: (key: string) => Effect.Effect<string | null, StorageError>;
  readonly putBytes: (
    key: string,
    bytes: Uint8Array,
    contentType: string,
    customMetadata?: Readonly<Record<string, string>>
  ) => Effect.Effect<void, StorageError>;
  readonly putJson: (
    key: string,
    jsonText: string,
    customMetadata?: Readonly<Record<string, string>>
  ) => Effect.Effect<void, StorageError>;
  readonly deleteKeys: (
    keys: readonly string[]
  ) => Effect.Effect<void, StorageError>;
  readonly listPage: (
    limit: number,
    cursor?: string
  ) => Effect.Effect<MediaListPage, StorageError>;
  readonly listAll: () => Effect.Effect<readonly ListingEntry[], StorageError>;
}

export class MediaStore extends Context.Service<
  MediaStore,
  MediaStoreService
>()("@screencast2/web/MediaStore") {}

export interface AccessVerifierService {
  readonly verifyToken: (token: string) => Effect.Effect<boolean>;
  readonly isAdminRequest: (request: Request) => Effect.Effect<boolean>;
}

export class AccessVerifier extends Context.Service<
  AccessVerifier,
  AccessVerifierService
>()("@screencast2/web/AccessVerifier") {}

export interface TranscriptionResult {
  readonly transcript: string;
  readonly segments: readonly TranscriptSegment[];
}

export interface AiTranscriberService {
  readonly transcribe: (
    audioBytes: Uint8Array
  ) => Effect.Effect<TranscriptionResult, UpstreamAiError>;
}

export class AiTranscriber extends Context.Service<
  AiTranscriber,
  AiTranscriberService
>()("@screencast2/web/AiTranscriber") {}

export interface AiChatMessage {
  readonly role: "assistant" | "system" | "user";
  readonly content: string;
}

export interface AiGeneratorService {
  readonly chat: (
    messages: readonly AiChatMessage[],
    maxTokens: number
  ) => Effect.Effect<string, UpstreamAiError>;
}

export class AiGenerator extends Context.Service<
  AiGenerator,
  AiGeneratorService
>()("@screencast2/web/AiGenerator") {}

export interface AppSecretsService {
  readonly uploadSecret: string | null;
  readonly geminiApiKey: string | null;
  readonly publicOrigin: string;
}

export class AppSecrets extends Context.Service<
  AppSecrets,
  AppSecretsService
>()("@screencast2/web/AppSecrets") {}

export interface FakeMediaEntry {
  readonly bytes: Uint8Array;
  readonly contentType?: string;
  readonly customMetadata?: Readonly<Record<string, string>>;
  readonly uploadedIso?: string;
}

interface StoredMediaEntry {
  readonly bytes: Uint8Array;
  readonly contentType: string;
  readonly customMetadata: Readonly<Record<string, string>>;
  readonly uploadedIso: string;
}

const FAKE_UPLOADED_ISO = "1970-01-01T00:00:00.000Z";

const toListingEntry = (
  key: string,
  entry: StoredMediaEntry
): ListingEntry => ({
  customMetadata: entry.customMetadata,
  key,
  size: entry.bytes.byteLength,
  uploadedIso: entry.uploadedIso,
});

export const makeFakeMediaStoreLayer = (
  initialEntries: Readonly<Record<string, FakeMediaEntry>> = {}
): Layer.Layer<MediaStore> =>
  Layer.effect(
    MediaStore,
    Effect.sync(() => {
      const stored = new Map<string, StoredMediaEntry>();

      for (const [key, entry] of Object.entries(initialEntries)) {
        stored.set(key, {
          bytes: new Uint8Array(entry.bytes),
          contentType: entry.contentType ?? "application/octet-stream",
          customMetadata: entry.customMetadata ?? {},
          uploadedIso: entry.uploadedIso ?? FAKE_UPLOADED_ISO,
        });
      }

      const putEntry = (
        key: string,
        bytes: Uint8Array,
        contentType: string,
        customMetadata: Readonly<Record<string, string>> | undefined
      ): void => {
        stored.set(key, {
          bytes: new Uint8Array(bytes),
          contentType,
          customMetadata: customMetadata ?? {},
          uploadedIso: FAKE_UPLOADED_ISO,
        });
      };

      const listPage = (
        limit: number,
        cursor?: string
      ): Effect.Effect<MediaListPage> =>
        Effect.gen(function* listPageEffect() {
          const keys = [...stored.keys()].toSorted();
          const parsed = cursor === undefined ? 0 : Number.parseInt(cursor, 10);
          const start =
            Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;

          const end = Math.min(start + Math.max(0, limit), keys.length);
          const entries: ListingEntry[] = [];

          for (const key of keys.slice(start, end)) {
            const entry = stored.get(key);

            if (entry !== undefined) {
              entries.push(toListingEntry(key, entry));
            }
          }

          const truncated = end < keys.length;

          return {
            cursor: truncated ? String(end) : null,
            entries,
            truncated,
          };
        });

      const store: MediaStoreService = {
        deleteKeys: (keys) =>
          Effect.sync(() => {
            for (const key of keys) {
              stored.delete(key);
            }
          }),
        getBytes: (key) =>
          Effect.sync(() => {
            const entry = stored.get(key);

            return entry === undefined ? null : new Uint8Array(entry.bytes);
          }),
        getRangeBytes: (key, offset, length) =>
          Effect.sync(() => {
            const entry = stored.get(key);

            if (entry === undefined || offset < 0 || length < 0) {
              return null;
            }

            return entry.bytes.slice(offset, offset + length);
          }),
        getText: (key) =>
          Effect.sync(() => {
            const entry = stored.get(key);

            return entry === undefined
              ? null
              : new TextDecoder().decode(entry.bytes);
          }),
        head: (key) =>
          Effect.sync(() => {
            const entry = stored.get(key);

            return entry === undefined ? null : toListingEntry(key, entry);
          }),
        listAll: () =>
          Effect.sync(() => {
            const entries: ListingEntry[] = [];

            for (const key of [...stored.keys()].toSorted()) {
              const entry = stored.get(key);

              if (entry !== undefined) {
                entries.push(toListingEntry(key, entry));
              }
            }

            return entries;
          }),
        listPage,
        putBytes: (key, bytes, contentType, customMetadata) =>
          Effect.sync(() => {
            putEntry(key, bytes, contentType, customMetadata);
          }),
        putJson: (key, jsonText, customMetadata) =>
          Effect.sync(() => {
            putEntry(
              key,
              new TextEncoder().encode(jsonText),
              "application/json",
              customMetadata
            );
          }),
      };

      return MediaStore.of(store);
    })
  );

export const makeFakeAccessVerifierLayer = (
  adminFlag: boolean
): Layer.Layer<AccessVerifier> =>
  Layer.succeed(
    AccessVerifier,
    AccessVerifier.of({
      isAdminRequest: () => Effect.succeed(adminFlag),
      verifyToken: (token) => Effect.succeed(adminFlag && token.length > 0),
    })
  );

export const makeFakeAiTranscriberLayer = (
  result: TranscriptionResult = { segments: [], transcript: "" }
): Layer.Layer<AiTranscriber> =>
  Layer.succeed(
    AiTranscriber,
    AiTranscriber.of({
      transcribe: () => Effect.succeed(result),
    })
  );

export const makeFakeAiGeneratorLayer = (
  response = "ok"
): Layer.Layer<AiGenerator> =>
  Layer.succeed(
    AiGenerator,
    AiGenerator.of({
      chat: () => Effect.succeed(response),
    })
  );

export const makeFakeAppSecretsLayer = (
  secrets: AppSecretsService = {
    geminiApiKey: null,
    publicOrigin: "https://screencast2.com",
    uploadSecret: "test-upload-secret",
  }
): Layer.Layer<AppSecrets> =>
  Layer.succeed(AppSecrets, AppSecrets.of(secrets));
