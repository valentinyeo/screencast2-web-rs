import * as Cloudflare from "@alchemy.run/cloudflare";
import { expect, it } from "@effect/vitest";

import { siteState, stateStoreName } from "../src/state-store.js";

it("names the state store Worker the Stack asks Alchemy for", () => {
  const requested: Parameters<typeof Cloudflare.state>[0][] = [];

  siteState((options) => {
    requested.push(options);

    return Cloudflare.state(options);
  });

  expect(requested).toEqual([{ workerName: stateStoreName }]);
  expect(stateStoreName).toBe("alchemy-state-store-screencast2-web");
});
