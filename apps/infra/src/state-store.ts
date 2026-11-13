import * as Cloudflare from "@alchemy.run/cloudflare";

export const stateStoreName = "alchemy-state-store-screencast2-web";

export const siteState = (state = Cloudflare.state) =>
  state({ workerName: stateStoreName });
