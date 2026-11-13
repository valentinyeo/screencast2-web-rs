import { describe, expect, it } from "@effect/vitest";
import * as Story from "foldkit/story";

import { Message, initialModel, update } from "../src/client/app/index.js";
import { shortcuts } from "../src/features/app/copy.js";

describe("landing page", () => {
  it("starts with the section menu closed and toggles it", () => {
    Story.story(
      update,
      Story.given(initialModel),
      Story.model((model) => {
        expect(model.menuOpen).toBe(false);
      }),
      Story.message(Message.ToggledMenu()),
      Story.model((model) => {
        expect(model.menuOpen).toBe(true);
      }),
      Story.message(Message.ToggledMenu()),
      Story.model((model) => {
        expect(model.menuOpen).toBe(false);
      })
    );
  });

  it("lists every upload shortcut and its matching local shortcut", () => {
    const keys = shortcuts.map((shortcut) => shortcut.keys);

    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(shortcuts.filter((shortcut) => shortcut.uploaded)).toHaveLength(5);
  });
});
