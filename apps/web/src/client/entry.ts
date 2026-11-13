import { Runtime } from "foldkit";

import { view } from "../features/app/index.js";
import { Message, initialModel, Model, update } from "./app/index.js";

import "./site.css";

const application = Runtime.makeApplication({
  Model,
  container: document.querySelector("#root"),
  devTools: import.meta.env.DEV ? { Message } : false,
  init: () => ({ model: initialModel }),
  update,
  view,
});

Runtime.hydrate(application);
