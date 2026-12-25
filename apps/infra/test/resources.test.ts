import { expect, it } from "@effect/vitest";
import { Schema } from "effect";

import {
  isProdStage,
  SCREENCAST2_BINDING_NAMES,
  SCREENCAST2_DOMAIN,
  SCREENCAST2_RESOURCE_NAMES,
  stageResourcePolicy,
  videosBucketProps,
} from "../src/resources.js";

const NonProdStage = Schema.NonEmptyString.check(
  Schema.makeFilter((stage) => stage !== "prod")
);

it.prop(
  "a non-production stage never adopts, retains, or claims a production name",
  { stage: NonProdStage },
  ({ stage }) => {
    expect(isProdStage(stage)).toBe(false);
    expect(stageResourcePolicy(stage)).toStrictEqual({
      adoptExisting: false,
      retainOnDestroy: false,
    });
    expect(videosBucketProps(stage)).toStrictEqual({});
  }
);

it("the prod stage adopts and retains the existing named videos bucket", () => {
  expect(isProdStage("prod")).toBe(true);
  expect(stageResourcePolicy("prod")).toStrictEqual({
    adoptExisting: true,
    retainOnDestroy: true,
  });
  expect(videosBucketProps("prod")).toStrictEqual({
    name: "screencast2-videos",
  });
});

it("names match what the production site expects", () => {
  expect(SCREENCAST2_RESOURCE_NAMES.videosBucket).toBe("screencast2-videos");
  expect(SCREENCAST2_BINDING_NAMES).toStrictEqual({
    ai: "AI",
    videos: "VIDEOS",
  });
  expect(SCREENCAST2_DOMAIN).toBe("screencast2.com");
});
