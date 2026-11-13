import { defineMessageUnion } from "foldkit/message";

export const Message = defineMessageUnion({
  ToggledMenu: {},
});

export type AppMessage = typeof Message.Type;
