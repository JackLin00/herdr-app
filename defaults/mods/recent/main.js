// Go back to a tab you were on. The tabs of every space you've left since the
// app started, most recent first; it opens on the one before this (Enter is
// tab.last). Type to filter, ↑/↓ and Enter to go, Esc to leave.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { spaces, run, theme, props, closeOverlay } from "herdr";

const ROWS = 12;

function ago(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}h`;
  return `${Math.floor(m / (60 * 24))}d`;
}

export default class Recent extends View {
  init(_props, cx) {
    this.filter = "";
    this.at = 0;
    this.input = InputState.new({ placeholder: "Go back to a tab…" });
    this.input.on("change", (_e, cx) => { this.filter = this.input.value(); this.at = 0; cx.notify(); });
    this.input.on("submit", () => this.go(this.rows()[this.at]));
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    this.handle = cx.focus_handle();
  }

  close() {
    closeOverlay(props().overlay);
  }

  rows() {
    const f = this.filter.toLowerCase();
    return spaces()
      .flatMap((w) => w.tabs.map((tab) => ({ w, tab })))
      .filter((r) => r.tab.shown_at != null && !r.tab.settled && !(r.w.active && r.tab.active))
      .filter((r) => !f || `${r.w.name} ${r.tab.name}`.toLowerCase().includes(f))
      .sort((a, b) => b.tab.shown_at - a.tab.shown_at)
      .slice(0, ROWS);
  }

  go(r) {
    if (!r) return;
    this.close();
    run("tab.select", { id: r.tab.id });
  }

  render() {
    const t = theme();
    const rows = this.rows();
    this.at = Math.max(0, Math.min(this.at, rows.length - 1));
    const now = Date.now();
    const row = (r, i) =>
      h_flex()
        .id(`rc-${r.tab.id}`)
        .mx(4)
        .px(10)
        .h(32)
        .rounded(7)
        .gap(8)
        .items_center()
        .cursor_pointer()
        .when(i === this.at, (el) => el.bg(t.hover))
        .hover((s) => s.bg(t.hover))
        .on_click(() => this.go(r))
        .child(div().flex_none().max_w(180).truncate().text_color(t.muted).child(r.w.name))
        .child(div().flex_none().text_color(t.dim).child("/"))
        .child(div().flex_1().truncate().text_color(t.foreground).child(r.tab.name))
        .when(r.tab.status === "blocked", (el) => el.child(div().text_size(11).text_color(t.blocked).child("needs you")))
        .when(r.tab.status === "done", (el) => el.child(div().text_size(11).text_color(t.done).child("finished")))
        .child(div().flex_none().text_size(11).text_color(t.dim).child(ago(now - r.tab.shown_at)));

    return v_flex()
      .id("recent")
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(18)
      .gap(10)
      .bg(t.popover)
      .text_size(13)
      .on_key_down((e, cx) => {
        const k = e.key;
        if (k === "escape") return this.close();
        if (!rows.length) return;
        if (k === "down") this.at = (this.at + 1) % rows.length;
        else if (k === "up") this.at = (this.at + rows.length - 1) % rows.length;
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(h_flex().items_center().child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child("Recent tabs")).child(div().id("recent-esc").px(6).py(2).rounded(5).text_size(11).text_color(t.dim).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => this.close()).child("Esc")))
      .child(
        h_flex().h(36).flex_none().px(10).gap(8).items_center().rounded(9).border_1().border_color(t.accent).bg(t.background)
          .child(Input.new(this.input).flex_1().h_full().text_size(12.8).text_color(t.foreground)),
      )
      .child(
        v_flex()
          .id("rc-list")
          .mb(6)
          .children(rows.map(row))
          .when(!rows.length, (el) => el.child(div().px(10).py(8).text_size(12).text_color(t.dim).child(this.filter ? "no recent tab matches" : "no other tab visited yet"))),
      );
  }
}
