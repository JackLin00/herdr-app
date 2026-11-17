import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

// Exercise the shipped quick commands bar and its editor without a window or a core.
class Element {
  nodes: Element[] = [];
  calls: Record<string, any[][]> = {};
  constructor() {
    const proxy: Element = new Proxy(this, {
      get: (target, key: string) => key in target ? (target as any)[key] : (...args: any[]) => {
        if (key === "child") target.nodes.push(args[0]);
        else if (key === "children") target.nodes.push(...args[0]);
        else if (key === "when") { if (args[0]) args[1](proxy); }
        else (target.calls[key] ??= []).push(args);
        return proxy;
      },
    });
    return proxy;
  }
}
const source = await readFile(new URL("../defaults/mods/quick-commands/main.js", import.meta.url), "utf8");
const element = () => new Element();
const input = (o: { value?: string }) => ({ text: o.value ?? "", handlers: {} as Record<string, any>, value() { return this.text; }, on(name: string, handler: any) { this.handlers[name] = handler; }, focus() {} });

let store: Record<string, unknown> = {};
let modProps: any = {};
let focus: any = { terminal: "t1" };
let sends: string[][] = [];
let result = { code: 0, stdout: "", stderr: "" };
let commands: unknown[][] = [];
let overlays: any[] = [];
let notes: any[] = [];
let closed = 0;
const values: Record<string, any> = {
  View: class {}, div: element, v_flex: element, h_flex: element, Input: { new: element }, InputState: { new: input },
  hc: async (args: string[]) => { sends.push(args); return result; },
  run: (...args: unknown[]) => { commands.push(args); },
  focused: () => focus, theme: () => ({}), props: () => modProps,
  shared: (key: string) => store[key], setShared: (key: string, value: unknown) => { store[key] = value; },
  openOverlay: (spec: unknown) => { overlays.push(spec); }, closeOverlay: () => { closed++; }, notify: (n: unknown) => { notes.push(n); },
};
const QuickCommands = new Function(...Object.keys(values), source.replace(/^import .*;\n/gm, "").replace("export default class QuickCommands", "return class QuickCommands"))(...Object.values(values));
let spawned: Promise<void>[] = [];
const cx = { notify() {}, stop_propagation() {}, timer: { after() {} }, focus_handle() {}, spawn(f: () => Promise<void>) { spawned.push(f()); } };

function view(props: any = {}) {
  modProps = props;
  const v = new QuickCommands();
  v.init({}, cx);
  return v;
}
function reset(commandsList: unknown = []) {
  store = { "quick.commands": commandsList };
  focus = { terminal: "t1" };
  result = { code: 0, stdout: "", stderr: "" };
  sends = []; commands = []; overlays = []; notes = []; spawned = []; closed = 0;
}
function find(root: Element, id: string): Element {
  if (root?.calls?.id?.[0]?.[0] === id) return root;
  for (const child of root?.nodes ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return undefined as any;
}
const click = (el: Element) => el.calls.on_click[0][0]({}, cx);
const rightClick = (el: Element) => el.calls.on_mouse_down.find(([button]) => button === "right")![1]({}, cx);

test("a click sends the command to the focused terminal and gives it the keyboard back", async () => {
  reset([{ name: "ps", command: "docker ps -a" }, { name: "", command: "git status" }]);
  const bar = view().render();
  click(find(bar, "qc-1"));
  await Promise.all(spawned);
  expect(sends).toEqual([["send", "t1", "git status", "--json"]]);
  expect(commands).toEqual([["pane.focus", { terminal: "t1" }]]);
  expect(notes).toEqual([]);
});

test("nothing is sent without a focused terminal, and a refused send says why", async () => {
  reset([{ name: "ps", command: "docker ps -a" }]);
  focus = { terminal: null };
  click(find(view().render(), "qc-0"));
  expect(sends).toEqual([]);
  expect(notes.length).toBe(1);

  reset([{ name: "ps", command: "docker ps -a" }]);
  result = { code: 1, stdout: "", stderr: JSON.stringify({ error: { message: "t1 is blocked" } }) };
  click(find(view().render(), "qc-0"));
  await Promise.all(spawned);
  expect(notes).toEqual([{ title: "Not sent: ps", body: "t1 is blocked", level: "warning" }]);
});

test("+ opens an empty editor and a right-click the button's own", () => {
  reset([{ name: "ps", command: "docker ps -a" }]);
  const bar = view().render();
  click(find(bar, "qc-add"));
  rightClick(find(bar, "qc-0"));
  expect(overlays.map((o) => [o.mod, o.kind, o.props])).toEqual([
    ["quick-commands", "dialog", { edit: null }],
    ["quick-commands", "dialog", { edit: 0 }],
  ]);
});

test("the editor adds, changes and deletes, and keeps an empty command out", () => {
  reset([]);
  let editor = view({ edit: null, overlay: "o1" });
  editor.name.text = " ps ";
  editor.save();
  expect(store["quick.commands"]).toEqual([]);
  expect(closed).toBe(0);
  editor.command.text = " docker ps -a ";
  editor.save();
  expect(store["quick.commands"]).toEqual([{ name: "ps", command: "docker ps -a" }]);
  expect(closed).toBe(1);

  editor = view({ edit: 0, overlay: "o2" });
  expect([editor.name.text, editor.command.text]).toEqual(["ps", "docker ps -a"]);
  editor.command.text = "docker ps";
  editor.save();
  expect(store["quick.commands"]).toEqual([{ name: "ps", command: "docker ps" }]);

  editor = view({ edit: 0, overlay: "o3" });
  expect(find(editor.render(), "qc-delete")).toBeDefined();
  editor.remove();
  expect(store["quick.commands"]).toEqual([]);
  expect(closed).toBe(3);
});

test("a broken saved list shows an empty bar", () => {
  reset("nonsense");
  const bar = view().render();
  expect(find(bar, "qc-0")).toBeUndefined();
  expect(find(bar, "qc-add")).toBeDefined();
});
