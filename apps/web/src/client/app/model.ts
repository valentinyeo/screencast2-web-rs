import { Schema } from "effect";

export const Model = Schema.Struct({ menuOpen: Schema.Boolean });

export type AppModel = typeof Model.Type;

export const initialModel: AppModel = { menuOpen: false };
