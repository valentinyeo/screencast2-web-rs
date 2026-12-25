import * as Cloudflare from "@alchemy.run/cloudflare";
import { adopt } from "alchemy/AdoptPolicy";
import { retain } from "alchemy/RemovalPolicy";
import * as Effect from "effect/Effect";

export const SCREENCAST2_RESOURCE_NAMES = {
  videosBucket: "screencast2-videos",
} as const;

export const SCREENCAST2_BINDING_NAMES = {
  ai: "AI",
  videos: "VIDEOS",
} as const;

export const SCREENCAST2_DOMAIN = "screencast2.com" as const;

export const isProdStage = (stage: string): boolean => stage === "prod";

export const stageResourcePolicy = (stage: string) => ({
  adoptExisting: isProdStage(stage),
  retainOnDestroy: isProdStage(stage),
});

export const videosBucketProps = (
  stage: string
): Cloudflare.R2.BucketProps =>
  isProdStage(stage)
    ? { name: SCREENCAST2_RESOURCE_NAMES.videosBucket }
    : {};

export const declareScreencast2Resources = Effect.fn(
  "infra.declareScreencast2Resources"
)(function* declareScreencast2Resources(stage: string) {
  const policy = stageResourcePolicy(stage);

  const videosBucket = yield* Cloudflare.R2.Bucket(
    "VideosBucket",
    videosBucketProps(stage)
  ).pipe(adopt(policy.adoptExisting), retain(policy.retainOnDestroy));

  return { videosBucket };
});
