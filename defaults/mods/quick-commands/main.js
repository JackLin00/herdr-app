// Quick commands: a bar of buttons under the terminals. A click pastes the
// button's command into the focused terminal and presses Enter (`hc send`).
// + adds one, a right-click edits or deletes it. The list is everyone's
// (shared "quick.commands": [{ name, command }]), the same in every space.
// Opened as a dialog with props { edit: index | null } it is the editor.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { hc, run, focused, theme, props, shared, setShared, openOverlay, closeOverlay, notify } from "herdr";

const KEY = "quick.commands";

function list() {
  const all = shared(KEY);
  return Array.isArray(all) ? all.filter((c) => c && typeof c.command === "string" && c.command) : [];
}

export default class QuickCommands extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.editing = "edit" in p;
    if (!this.editing) return;
    this.index = Number.isInteger(p.edit) ? p.edit : null;
    const was = this.index === null ? null : list()[this.index];
    this.name = InputState.new({ value: was?.name ?? "", placeholder: "shown on the button (optional)" });
    this.command = InputState.new({ value: was?.command ?? "", placeholder: "docker ps -a" });
    this.name.on("submit", () => this.command.focus());
    this.command.on("submit", () => this.save());
    this.command.on("change", (_e, cx) => cx.notify());
    this.handle = cx.focus_handle();
    const first = was ? this.command : this.name;
    first.focus();
    cx.timer.after(600, () => first.focus());
  }

  close() {
    closeOverlay(props().overlay);
  }

  save() {
    const command = this.command.value().trim();
    if (!command) return;
    const all = list();
    const entry = { name: this.name.value().trim(), command };
    if (this.index === null || !all[this.index]) all.push(entry);
    else all[this.index] = entry;
    setShared(KEY, all);
    this.close();
  }

  remove() {
    setShared(KEY, list().filter((_c, i) => i !== this.index));
    this.close();
  }

  send(c, cx) {
    const terminal = focused()?.terminal;
    if (!terminal) return notify({ title: "No terminal to run it in", body: "Click a terminal first.", level: "warning" });
    cx.spawn(async () => {
      const r = await hc(["send", terminal, c.command, "--json"]).catch((e) => ({ code: 1, stderr: String(e), stdout: "" }));
      // The click took the keyboard: back to the terminal it ran in.
      run("pane.focus", { terminal });
      if (r.code === 0) return;
      let why = (r.stderr || r.stdout || "").trim();
      try { why = JSON.parse(why).error?.message ?? why; } catch {}
      notify({ title: `Not sent: ${c.name || c.command}`, body: why || "hc send failed", level: "warning" });
    });
  }

  render() {
    return this.editing ? this.editor() : this.bar();
  }

  bar() {
    const t = theme();
    const all = list();
    const stop = (_e, cx) => cx.stop_propagation();
    const edit = (index) => openOverlay({ mod: "quick-commands", kind: "dialog", width: 440, props: { edit: index } });
    const button = (c, i) =>
      h_flex().id(`qc-${i}`).h(24).px(10).flex_none().items_center().rounded(6)
        .border_1().border_color(t.border).bg(t.raised).text_color(t.foreground).cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_mouse_down("left", stop)
        .on_click((_e, cx) => this.send(c, cx))
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); edit(i); })
        .child(div().max_w(220).truncate().child(c.name || c.command));
    return h_flex().id("quick-commands").size_full().min_w(0).px(10).gap(6).items_center().bg(t.chrome).border_t(1).border_color(t.border).text_size(12)
      .child(h_flex().id("qc-scroll").flex_1().min_w(0).h_full().items_center().gap(6).overflow_x_scrollbar()
        .children(all.map(button))
        .when(!all.length, (el) => el.child(div().text_color(t.dim).child("Quick commands: + adds one, a click runs it in the focused terminal"))))
      .child(div().id("qc-add").size(24).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.dim).cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", stop)
        .on_click(() => edit(null))
        .child("+"));
  }

  editor() {
    const t = theme();
    const existing = this.index !== null && Boolean(list()[this.index]);
    const label = (text) => div().pt(16).pb(7).text_size(11.5).text_color(t.dim).child(text);
    const field = (state) => Input.new(state).h(36).px(10).rounded(9).border_1().border_color(t.input).bg(t.background).text_size(12.8).text_color(t.foreground);
    const button = (id, text, kind, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8)
      .border_1().border_color(kind === "primary" ? t.solid : t.input).bg(kind === "primary" ? t.solid : t.raised)
      .text_color(kind === "primary" ? t.solid_foreground : kind === "danger" ? t.blocked : t.foreground).text_size(12.5).font_medium().cursor_pointer()
      .hover((s) => s.opacity(0.88)).on_click(action).child(text);
    return v_flex().id("quick-command").track_focus(this.handle)
      .on_key_down((e, cx) => { if (e.key === "escape") { this.close(); cx.stop_propagation(); } })
      .w_full().min_h(0).p(18).bg(t.popover).text_color(t.foreground)
      .child(h_flex().items_center().child(div().flex_1().text_size(15).font_semibold().child(existing ? "Edit quick command" : "New quick command"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(label("Name"))
      .child(field(this.name))
      .child(label("Command"))
      .child(field(this.command))
      .child(div().pt(6).text_size(11.5).text_color(t.dim).child("A click pastes it into the focused terminal and presses Enter."))
      .child(h_flex().pt(20).gap(8)
        .when(existing, (el) => el.child(button("qc-delete", "Delete", "danger", () => this.remove())))
        .child(div().flex_1())
        .child(button("qc-cancel", "Cancel", "plain", () => this.close()))
        .child(button("qc-save", "Save", "primary", () => this.save())));
  }
}
