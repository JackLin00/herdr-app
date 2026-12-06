// Reading and rebinding keys.json for the keys-editor: pure functions, no window.

export const SECTIONS = ["global", "terminal"];

// Programs rely on these (see keys.json in the guide), so rebinding to one takes it from typing.
const RESERVED = new Set(["ctrl-c", "ctrl-d", "ctrl-l", "ctrl-r", "ctrl-w", "ctrl-a", "ctrl-e", "ctrl-u", "ctrl-k", "ctrl-z", "ctrl-["]);
const MODIFIER_KEYS = new Set(["control", "ctrl", "shift", "alt", "platform", "cmd", "super", "win", "meta", "function", "fn"]);

const parse = text => {
  try {
    const doc = JSON.parse(text);
    return doc && typeof doc === "object" && !Array.isArray(doc) ? { doc } : { error: "keys.json is not an object" };
  } catch (e) {
    return { error: `keys.json is not valid JSON: ${e.message}` };
  }
};

export const actionName = action => typeof action === "string" ? action : String(action?.command ?? "?");

/** The bindings of the editable sections, in file order. */
export function rows(text) {
  const { doc, error } = parse(text);
  if (error) return { error };
  const out = [];
  for (const section of SECTIONS) {
    const entries = doc[section];
    if (entries && typeof entries === "object") for (const [keys, action] of Object.entries(entries)) out.push({ section, keys, action });
  }
  return { rows: out };
}

/** The shortcut a key event spells, or null for a bare modifier press. */
export function chord(e) {
  if (!e?.keystroke || MODIFIER_KEYS.has(String(e.key).toLowerCase())) return null;
  return e.keystroke.toLowerCase();
}

/** Moves the binding `from` of `section` to `to`; returns { text } or { error }. */
export function rebind(text, section, from, to) {
  const { doc, error } = parse(text);
  if (error) return { error };
  if (!SECTIONS.includes(section) || !doc[section] || !(from in doc[section])) return { error: `${from} is no longer in ${section}` };
  if (to === from) return { text };
  const parts = to.split("-");
  if (parts.includes("ctrl") && parts.includes("alt")) return { error: "Ctrl+Alt is AltGr on Windows and types text; pick another shortcut" };
  if (RESERVED.has(to)) return { error: `${to} is used by programs in the terminal; pick another shortcut` };
  // `terminal` wins over `global`, so the same key in both would hide one of them.
  for (const other of SECTIONS) {
    if (doc[other] && to in doc[other]) return { error: `${to} is already bound to ${actionName(doc[other][to])}${other === section ? "" : ` (${other})`}` };
  }
  doc[section] = Object.fromEntries(Object.entries(doc[section]).map(([k, v]) => [k === from ? to : k, v]));
  return { text: JSON.stringify(doc, null, 2) + "\n" };
}
