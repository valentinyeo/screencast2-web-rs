import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import { Stage } from "alchemy/Stage";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { Website } from "../web/src/website.js";
import { declareScreencast2Resources } from "./src/resources.js";
import { siteState } from "./src/state-store.js";

export default Alchemy.Stack(
  "Screencast2Web",
  {
    providers: Layer.mergeAll(Cloudflare.providers()),
    state: siteState(),
  },
  Effect.gen(function* stack() {
    const stage = yield* Stage;
    const resources = yield* declareScreencast2Resources(stage);
    const website = yield* Website;

    return {
      videosBucketName: resources.videosBucket.bucketName,
      websiteUrl: website.url,
    };
  })
);
