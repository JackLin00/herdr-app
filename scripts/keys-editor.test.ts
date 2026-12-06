import { expect, test } from "bun:test";
import { chord, rebind, rows } from "../defaults/mods/keys-editor/edit.js";

const text = JSON.stringify({
  global: { "ctrl-shift-t": "tab.new", "alt-1": "space.select:1" },
  terminal: { "ctrl-shift-c": "terminal.copy", "ctrl-left": "send:\u001bb" },
  "mod:editor": { "ctrl-s": "editor.save" },
}, null, 2);

test("lists only the global and terminal bindings", () => {
  expect(rows(text).rows!.map(r => `${r.section} ${r.keys}`)).toEqual(["global ctrl-shift-t", "global alt-1", "terminal ctrl-shift-c", "terminal ctrl-left"]);
  expect(rows("{bad").error).toContain("not valid JSON");
});

test("a rebind keeps the order, the action and the other sections", () => {
  const doc = JSON.parse(rebind(text, "global", "ctrl-shift-t", "alt-t").text!);
  expect(Object.keys(doc.global)).toEqual(["alt-t", "alt-1"]);
  expect(doc.global["alt-t"]).toBe("tab.new");
  expect(doc["mod:editor"]).toEqual({ "ctrl-s": "editor.save" });
  expect(rebind(text, "global", "alt-1", "alt-1").text).toBe(text);
});

test("a taken, reserved or AltGr shortcut is refused", () => {
  expect(rebind(text, "global", "alt-1", "ctrl-shift-c").error).toContain("already bound to terminal.copy (terminal)");
  expect(rebind(text, "terminal", "ctrl-left", "alt-1").error).toContain("already bound to space.select:1 (global)");
  expect(rebind(text, "global", "alt-1", "ctrl-d").error).toContain("used by programs");
  expect(rebind(text, "global", "alt-1", "ctrl-alt-x").error).toContain("AltGr");
  expect(rebind(text, "global", "gone", "alt-x").error).toContain("no longer");
});

test("a bare modifier press is not a shortcut", () => {
  expect(chord({ key: "control", keystroke: "ctrl-" })).toBeNull();
  expect(chord({ key: "t", keystroke: "Ctrl-Shift-T" })).toBe("ctrl-shift-t");
});
