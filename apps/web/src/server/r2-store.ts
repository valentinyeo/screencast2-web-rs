import { Effect, Layer } from "effect";

import { StorageError } from "../domain/media.js";
import type { ListingEntry } from "../domain/media.js";
import { MediaStore } from "../domain/ports.js";
import type { MediaListPage } from "../domain/ports.js";

export interface CloudflareR2Object {
  readonly key: string;
  readonly size: number;
  readonly uploaded: Date;
  readonly customMetadata?: Readonly<Record<string, string>>;
  readonly httpMetadata?: Readonly<{ readonly contentType?: string }>;
}

export interface CloudflareR2ObjectBody extends CloudflareR2Object {
  readonly body: ReadableStream<Uint8Array> | null;
  readonly arrayBuffer: () => Promise<ArrayBuffer>;
  readonly text: () => Promise<string>;
}

export interface CloudflareR2Objects {
  readonly objects: readonly CloudflareR2Object[];
  readonly truncated: boolean;
  readonly cursor?: string;
}

export interface CloudflareR2ListOptions {
  readonly limit?: number;
  readonly cursor?: string;
  readonly include?: readonly ("httpMetadata" | "customMetadata")[];
}

export interface CloudflareR2GetOptions {
  readonly range?: {
    readonly offset: number;
    readonly length: number;
  };
}

export interface CloudflareR2PutOptions {
  readonly httpMetadata?: { readonly contentType?: string };
  readonly customMetadata?: Record<string, string>;
}

export interface CloudflareR2Bucket {
  head(key: string): Promise<CloudflareR2Object | null>;
  get(
    key: string,
    options?: CloudflareR2GetOptions
  ): Promise<CloudflareR2ObjectBody | null>;
  put(
    key: string,
    value: Uint8Array | string,
    options?: CloudflareR2PutOptions
  ): Promise<CloudflareR2Object | null>;
  delete(keys: readonly string[]): Promise<void>;
  list(options?: CloudflareR2ListOptions): Promise<CloudflareR2Objects>;
}

const toListingEntry = (object: CloudflareR2Object): ListingEntry => ({
  customMetadata: { ...(object.customMetadata ?? {}) },
  key: object.key,
  size: object.size,
  uploadedIso: object.uploaded.toISOString(),
});

export const makeR2MediaStoreLayer = (
  bucket: CloudflareR2Bucket
): Layer.Layer<MediaStore> => {
  const failure = (operation: string): StorageError =>
    new StorageError({
      detail: "R2 request failed",
      operation,
    });

  const put = (
    key: string,
    value: Uint8Array | string,
    contentType: string,
    customMetadata?: Readonly<Record<string, string>>
  ): Effect.Effect<void, StorageError> => {
    const options: CloudflareR2PutOptions =
      customMetadata === undefined
        ? { httpMetadata: { contentType } }
        : {
            customMetadata: { ...customMetadata },
            httpMetadata: { contentType },
          };

    return Effect.tryPromise({
      catch: () => failure("r2.put"),
      try: () => bucket.put(key, value, options),
    }).pipe(Effect.asVoid);
  };

  const listPageEffect = (
    limit: number,
    cursor?: string
  ): Effect.Effect<MediaListPage, StorageError> => {
    const options: CloudflareR2ListOptions =
      cursor === undefined
        ? { include: ["customMetadata"], limit }
        : { cursor, include: ["customMetadata"], limit };

    return Effect.tryPromise({
      catch: () => failure("r2.list"),
      try: () => bucket.list(options),
    }).pipe(
      Effect.map((listed) => ({
        cursor: listed.cursor ?? null,
        entries: listed.objects.map(toListingEntry),
        truncated: listed.truncated,
      }))
    );
  };

  const service = {
    deleteKeys: (keys: readonly string[]) =>
      keys.length === 0
        ? Effect.void
        : Effect.tryPromise({
            catch: () => failure("r2.delete"),
            try: () => bucket.delete(keys),
          }).pipe(Effect.asVoid),
    getBytes: (key: string) =>
      Effect.gen(function* getBytes() {
        const object = yield* Effect.tryPromise({
          catch: () => failure("r2.get"),
          try: () => bucket.get(key),
        });

        if (object === null) {
          return null;
        }

        const buffer = yield* Effect.tryPromise({
          catch: () => failure("r2.get.arrayBuffer"),
          try: () => object.arrayBuffer(),
        });

        return new Uint8Array(buffer);
      }),
    getRangeBytes: (key: string, offset: number, length: number) =>
      Effect.gen(function* getRangeBytes() {
        const object = yield* Effect.tryPromise({
          catch: () => failure("r2.get.range"),
          try: () =>
            bucket.get(key, {
              range: { length, offset },
            }),
        });

        if (object === null) {
          return null;
        }

        const buffer = yield* Effect.tryPromise({
          catch: () => failure("r2.get.range.arrayBuffer"),
          try: () => object.arrayBuffer(),
        });

        return new Uint8Array(buffer);
      }),
    getText: (key: string) =>
      Effect.gen(function* getText() {
        const object = yield* Effect.tryPromise({
          catch: () => failure("r2.get"),
          try: () => bucket.get(key),
        });

        if (object === null) {
          return null;
        }

        return yield* Effect.tryPromise({
          catch: () => failure("r2.get.text"),
          try: () => object.text(),
        });
      }),
    head: (key: string) =>
      Effect.tryPromise({
        catch: () => failure("r2.head"),
        try: () => bucket.head(key),
      }).pipe(
        Effect.map((object) =>
          object === null ? null : toListingEntry(object)
        )
      ),
    listAll: () =>
      Effect.gen(function* listAll() {
        const entries: ListingEntry[] = [];
        let page = yield* listPageEffect(1000);

        entries.push(...page.entries);

        while (page.truncated && page.cursor !== null) {
          page = yield* listPageEffect(1000, page.cursor);
          entries.push(...page.entries);
        }

        return entries;
      }),
    listPage: listPageEffect,
    putBytes: (
      key: string,
      bytes: Uint8Array,
      contentType: string,
      customMetadata?: Readonly<Record<string, string>>
    ) => put(key, bytes, contentType, customMetadata),
    putJson: (
      key: string,
      jsonText: string,
      customMetadata?: Readonly<Record<string, string>>
    ) => put(key, jsonText, "application/json", customMetadata),
  };

  return Layer.succeed(MediaStore, MediaStore.of(service));
};
