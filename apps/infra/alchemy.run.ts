import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { Website } from "../web/src/website.js";
import { siteState } from "./src/state-store.js";

export default Alchemy.Stack(
  "Screencast2Web",
  {
    providers: Layer.mergeAll(Cloudflare.providers()),
    state: siteState(),
  },
  Effect.gen(function* stack() {
    const website = yield* Website;

    return { websiteUrl: website.url };
  })
);
