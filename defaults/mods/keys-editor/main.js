// Edit keys.json from a list: click a shortcut, press the new one. Only `global` and
// `terminal` are listed; other sections stay as they are in the file.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { appHome, readTextFile, writeTextFile, closeOverlay, props, theme } from "herdr";
import { rows, chord, rebind, actionName } from "./edit.js";

const label = action => actionName(action).replace(/[._]/g, " ");

export default class KeysEditor extends View {
  init(_props, cx) {
    this.path = `${appHome()}/keys.json`;
    this.text = null;
    this.editing = null;
    this.message = "";
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.load(cx);
  }

  load(cx) {
    cx.spawn(async () => {
      this.text = (await readTextFile(this.path)) ?? "{}";
      cx.notify();
    });
  }

  key(e, cx) {
    if (e.key === "escape") {
      cx.stop_propagation();
      if (this.editing) { this.editing = null; this.message = ""; cx.notify(); } else closeOverlay(props().overlay);
      return;
    }
    if (!this.editing) return;
    const to = chord(e);
    cx.stop_propagation();
    if (!to) return;
    const { section, keys } = this.editing;
    const result = rebind(this.text, section, keys, to);
    if (result.error) { this.message = result.error; cx.notify(); return; }
    if (result.text === this.text) { this.editing = null; cx.notify(); return; }
    cx.spawn(async () => {
      try {
        await writeTextFile(this.path, result.text, this.text);
        this.text = result.text;
        this.message = `${keys} is now ${to}`;
        this.editing = null;
      } catch {
        this.message = "keys.json changed while editing; reloaded, try again";
        this.editing = null;
        this.text = (await readTextFile(this.path)) ?? "{}";
      }
      cx.notify();
    });
  }

  render(cx) {
    const t = theme();
    const parsed = this.text === null ? { rows: [] } : rows(this.text);
    const hint = this.editing ? `Press the new shortcut for ${label(this.editing.action)} · Esc cancels` : "Click a shortcut, then press its new keys";
    return v_flex()
      .id("keys-editor")
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .size_full()
      .min_h(0)
      .p(18)
      .gap(12)
      .bg(t.popover)
      .text_size(12)
      .child(
        h_flex().h(22).items_center().justify_between()
          .child(div().text_size(15).font_semibold().text_color(t.foreground).child("Keyboard shortcuts"))
          .child(div().id("ke-esc").px(6).py(2).rounded(5).text_size(11).text_color(t.dim).cursor_pointer().hover(s => s.bg(t.hover).text_color(t.foreground)).on_click(() => closeOverlay(props().overlay)).child("Esc")),
      )
      .child(div().text_color(t.dim).child(hint))
      .child(this.message ? div().text_color(this.editing ? t.ansi1 : t.foreground).child(this.message) : div())
      .child(
        v_flex().flex_1().min_h(0).overflow_y_scrollbar().py(2).gap(2)
          .children(parsed.error ? [div().text_color(t.ansi1).child(parsed.error)] : parsed.rows.map((r, i) => {
            const on = this.editing?.section === r.section && this.editing?.keys === r.keys;
            return h_flex().id(`ke-${i}`).h(32).px(8).rounded(7).items_center().cursor_pointer()
              .when(on, el => el.bg(t.selected))
              .hover(s => s.bg(t.hover))
              .on_click(() => { this.editing = r; this.message = ""; this.handle.focus(); cx.notify(); })
              .child(div().w(210).text_color(on ? t.dim : t.accent).child(on ? "press keys…" : r.keys + (r.section === "terminal" ? "  (terminal)" : "")))
              .child(div().text_color(t.foreground).child(label(r.action)));
          })),
      );
  }
}
