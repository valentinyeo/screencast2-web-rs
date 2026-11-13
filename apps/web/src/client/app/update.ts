import type { Update } from "foldkit";
import { modifyFields } from "foldkit/struct";

import { Message } from "./message.js";
import type { AppMessage } from "./message.js";
import type { AppModel } from "./model.js";

type UpdateReturn = Update.Return<AppModel, AppMessage>;

export const update = (model: AppModel, message: AppMessage): UpdateReturn =>
  Message.match<UpdateReturn>(message, {
    ToggledMenu: () => ({
      model: modifyFields(model, { menuOpen: (open) => !open }),
    }),
  });
