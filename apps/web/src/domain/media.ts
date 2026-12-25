import { Effect, Random, Schema } from "effect";
import { Hex } from "effect/encoding";

export const VideoVersionSchema = Schema.Struct({
  key: Schema.String,
  date: Schema.String,
  size: Schema.Finite,
});

export type VideoVersion = typeof VideoVersionSchema.Type;

export const TranscriptSegmentSchema = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  text: Schema.String,
});

export type TranscriptSegment = typeof TranscriptSegmentSchema.Type;

export const VideoSceneSchema = Schema.Struct({
  title: Schema.String,
  summary: Schema.String,
  startTime: Schema.Finite,
  endTime: Schema.Finite,
  transcriptText: Schema.optionalKey(Schema.String),
});

export type VideoScene = typeof VideoSceneSchema.Type;

export const VideoKeyframeSchema = Schema.Struct({
  timestamp: Schema.Finite,
  imageData: Schema.String,
  transcriptText: Schema.optionalKey(Schema.String),
});

export type VideoKeyframe = typeof VideoKeyframeSchema.Type;

export const TopicAssignmentSchema = Schema.Struct({
  slug: Schema.String,
  label: Schema.String,
  confidence: Schema.Finite,
});

export type TopicAssignment = typeof TopicAssignmentSchema.Type;

export const MediaMetadataSchema = Schema.Struct({
  filename: Schema.optionalKey(Schema.String),
  summary: Schema.optionalKey(Schema.String),
  transcript: Schema.optionalKey(Schema.String),
  transcriptSegments: Schema.optionalKey(Schema.Array(TranscriptSegmentSchema)),
  scenes: Schema.optionalKey(Schema.Array(VideoSceneSchema)),
  keyframes: Schema.optionalKey(Schema.Array(VideoKeyframeSchema)),
  topics: Schema.optionalKey(Schema.Array(TopicAssignmentSchema)),
  versions: Schema.optionalKey(Schema.Array(VideoVersionSchema)),
  activeVersion: Schema.optionalKey(Schema.NullOr(Schema.String)),
  date: Schema.optionalKey(Schema.String),
  source: Schema.optionalKey(Schema.String),
  processingNote: Schema.optionalKey(Schema.String),
});

export type MediaMetadata = typeof MediaMetadataSchema.Type;

export const TopicsIndexItemSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  type: Schema.Literals(["video", "screenshot"]),
  date: Schema.String,
  confidence: Schema.Finite,
});

export type TopicsIndexItem = typeof TopicsIndexItemSchema.Type;

export const TopicsIndexBucketSchema = Schema.Struct({
  slug: Schema.String,
  label: Schema.String,
  items: Schema.Array(TopicsIndexItemSchema),
  count: Schema.Finite,
});

export type TopicsIndexBucket = typeof TopicsIndexBucketSchema.Type;

export const TopicsIndexSchema = Schema.Struct({
  version: Schema.Finite,
  updatedAt: Schema.String,
  topics: Schema.Record(Schema.String, TopicsIndexBucketSchema),
});

export type TopicsIndex = typeof TopicsIndexSchema.Type;

export const ApiKeyEntrySchema = Schema.Struct({
  project: Schema.String,
  created: Schema.String,
  revoked: Schema.optionalKey(Schema.Boolean),
  lastUsed: Schema.optionalKey(Schema.String),
});

export type ApiKeyEntry = typeof ApiKeyEntrySchema.Type;

export const ApiKeysFileSchema = Schema.Struct({
  version: Schema.Finite,
  keys: Schema.Record(Schema.String, ApiKeyEntrySchema),
});

export type ApiKeysFile = typeof ApiKeysFileSchema.Type;

export const ListingEntrySchema = Schema.Struct({
  key: Schema.String,
  size: Schema.Finite,
  uploadedIso: Schema.String,
  customMetadata: Schema.Record(Schema.String, Schema.String),
});

export type ListingEntry = typeof ListingEntrySchema.Type;

export class NotFoundError extends Schema.TaggedError<
  NotFoundError,
  { readonly brand: unique symbol }
>()("NotFoundError", {
  resource: Schema.String,
  id: Schema.String,
}) {}

export class UnauthorizedError extends Schema.TaggedError<
  UnauthorizedError,
  { readonly brand: unique symbol }
>()("UnauthorizedError", {
  reason: Schema.String,
}) {}

export class BadRequestError extends Schema.TaggedError<
  BadRequestError,
  { readonly brand: unique symbol }
>()("BadRequestError", {
  message: Schema.String,
}) {}

export class StorageError extends Schema.TaggedError<
  StorageError,
  { readonly brand: unique symbol }
>()("StorageError", {
  operation: Schema.String,
  detail: Schema.String,
}) {}

export class UpstreamAiError extends Schema.TaggedError<
  UpstreamAiError,
  { readonly brand: unique symbol }
>()("UpstreamAiError", {
  operation: Schema.String,
  detail: Schema.String,
}) {}

export const SHARE_ID_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export const SHARE_ID_LENGTH = 5;

export const API_KEY_PREFIX = "sc2_live_";

const MEDIA_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/u;

const BOT_USER_AGENT_PATTERN =
  /bot|crawl|spider|claude|anthropic|openai|gpt|chatgpt|perplexity|cohere|ai2|wget|curl|httpie|python|node|go-http|java\/|ruby|perl|php/iu;

const textEncoder = new TextEncoder();

export type PngNegotiationResult = "raw" | "viewer" | "edit";

export interface ByteRange {
  readonly start: number;
  readonly end: number;
}

export const isValidMediaId = (id: string): boolean =>
  MEDIA_ID_PATTERN.test(id);

export const generateShareId = Effect.fn("domain.generateShareId")(
  function* generateShareId() {
    let id = "";

    for (let index = 0; index < SHARE_ID_LENGTH; index += 1) {
      const pick = yield* Random.nextIntBetween(0, SHARE_ID_CHARS.length - 1);

      id += SHARE_ID_CHARS.charAt(pick);
    }

    return id;
  }
);

export const generateApiKey = Effect.fn("domain.generateApiKey")(
  function* generateApiKey() {
    const bytes = new Uint8Array(16);

    yield* Effect.sync(() => {
      globalThis.crypto.getRandomValues(bytes);
    });

    return `${API_KEY_PREFIX}${Hex.encode(bytes)}`;
  }
);

export const sha256Hex = Effect.fn("domain.sha256Hex")(function* sha256Hex(
  input: string
) {
  const data = textEncoder.encode(input);

  const digest = yield* Effect.tryPromise({
    catch: () =>
      new StorageError({
        operation: "domain.sha256Hex",
        detail: "Web Crypto SHA-256 digest failed",
      }),
    try: () => globalThis.crypto.subtle.digest("SHA-256", data),
  });

  return Hex.encode(new Uint8Array(digest));
});

export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/gu, "")
    .replace(/[\s_]+/gu, "-")
    .replace(/-+/gu, "-")
    .replace(/^-|-$/gu, "");

const clipText = (value: string, maxLength: number): string =>
  value.replace(/\s+/gu, " ").trim().slice(0, maxLength);

export const listingMeta = (
  filename: string | undefined,
  summary: string | undefined
): Readonly<Record<string, string>> => {
  const metadata: Record<string, string> = {};

  if (filename !== undefined && filename.length > 0) {
    metadata.title = clipText(filename, 512);
  }

  if (summary !== undefined && summary.length > 0) {
    metadata.summary = clipText(summary, 1024);
  }

  return metadata;
};

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export const escapeHtml = (value: string): string =>
  value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;")
    .replace(/'/gu, "&#039;");

export const parseByteRange = (
  rangeHeader: string,
  totalSize: number
): ByteRange | null => {
  if (!Number.isSafeInteger(totalSize) || totalSize <= 0) {
    return null;
  }

  const match = /^bytes=(\d*)-(\d*)$/u.exec(rangeHeader.trim());

  if (match === null) {
    return null;
  }

  const startText = match[1] ?? "";
  const endText = match[2] ?? "";

  if (startText === "" && endText === "") {
    return null;
  }

  if (startText === "") {
    const suffixLength = Number(endText);

    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return null;
    }

    return {
      end: totalSize - 1,
      start: Math.max(0, totalSize - suffixLength),
    };
  }

  const start = Number(startText);

  if (!Number.isSafeInteger(start) || start < 0 || start >= totalSize) {
    return null;
  }

  if (endText === "") {
    return { end: totalSize - 1, start };
  }

  const rawEnd = Number(endText);

  if (!Number.isSafeInteger(rawEnd) || rawEnd < start) {
    return null;
  }

  return {
    end: Math.min(rawEnd, totalSize - 1),
    start,
  };
};

export const negotiatePngRequest = (
  secFetchDest: string | null,
  userAgent: string | null,
  hasRaw: boolean,
  hasEdit: boolean
): PngNegotiationResult => {
  const lowerAgent = (userAgent ?? "").toLowerCase();
  const isBot = BOT_USER_AGENT_PATTERN.test(lowerAgent);
  const isBrowserNav = secFetchDest === "document" && !isBot;

  if (hasRaw) {
    return "raw";
  }

  if (!hasEdit && !isBrowserNav) {
    return "raw";
  }

  if (isBrowserNav && !hasEdit) {
    return "viewer";
  }

  return "edit";
};

export const resolveVideoKey = (
  id: string,
  ext: "mp4" | "webm",
  versionParam: string | null,
  activeVersion: string | null
): string => {
  if (versionParam !== null && versionParam.length > 0) {
    if (versionParam === "original") {
      return `${id}.${ext}`;
    }

    return `${id}_${versionParam}.${ext}`;
  }

  if (activeVersion !== null && activeVersion.length > 0) {
    return `${id}_${activeVersion}.${ext}`;
  }

  return `${id}.${ext}`;
};

export const updateTopicsIndexPure = (
  index: TopicsIndex,
  id: string,
  topics: readonly TopicAssignment[],
  title: string,
  mediaType: "video" | "screenshot",
  dateIso: string,
  nowIso: string
): TopicsIndex => {
  const topicsBySlug: Record<string, TopicsIndexBucket> = {};

  for (const [slug, bucket] of Object.entries(index.topics)) {
    const items = bucket.items.filter((item) => item.id !== id);

    if (items.length > 0) {
      topicsBySlug[slug] = { ...bucket, count: items.length, items };
    }
  }

  for (const assignment of topics) {
    const existing = topicsBySlug[assignment.slug];
    const base =
      existing ??
      ({
        count: 0,
        items: [],
        label: assignment.label,
        slug: assignment.slug,
      } satisfies TopicsIndexBucket);

    const items = [
      ...base.items,
      {
        confidence: assignment.confidence,
        date: dateIso,
        id,
        title,
        type: mediaType,
      },
    ];

    topicsBySlug[assignment.slug] = {
      ...base,
      count: items.length,
      items,
    };
  }

  return { ...index, topics: topicsBySlug, updatedAt: nowIso };
};

export const removeFromTopicsIndexPure = (
  index: TopicsIndex,
  id: string,
  nowIso: string
): { readonly changed: boolean; readonly index: TopicsIndex } => {
  const topicsBySlug: Record<string, TopicsIndexBucket> = {};
  let changed = false;

  for (const [slug, bucket] of Object.entries(index.topics)) {
    const items = bucket.items.filter((item) => item.id !== id);

    if (items.length !== bucket.items.length) {
      changed = true;
    }

    if (items.length > 0) {
      topicsBySlug[slug] =
        items.length === bucket.items.length
          ? bucket
          : { ...bucket, count: items.length, items };
    }
  }

  if (!changed) {
    return { changed: false, index };
  }

  return {
    changed: true,
    index: { ...index, topics: topicsBySlug, updatedAt: nowIso },
  };
};
