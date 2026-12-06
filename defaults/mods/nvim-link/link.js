// Ctrl/Cmd-click on a file path opens it in a running Neovim, at the clicked line.
// The Neovim runs where the terminal does (an ssh machine, or WSL) and is started with
// `nvim --listen "${XDG_RUNTIME_DIR:-/tmp}/herdr-nvim.sock"`; HERDR_NVIM_SOCK there
// picks another socket. With no Neovim listening, the click passes on to the usual opener.
import { exec, notify } from "herdr";

const OPEN = 'S="${HERDR_NVIM_SOCK:-${XDG_RUNTIME_DIR:-/tmp}/herdr-nvim.sock}"; [ -S "$S" ] || exit 3; exec nvim --server "$S" --remote-expr "$1"';

// A remote link has no `path` (it is only known on that machine): take the text
// the person clicked, drop its :line:column or #L suffix and anchor it at the cwd.
function pathOf({ link, source }) {
  if (link.path) return link.path;
  let p = link.raw.replace(/^file:\/\/(localhost)?/, "").replace(/(#L\d+(-L?\d+)?|(:\d+){1,2}(-\d+)?)$/, "");
  try { p = decodeURIComponent(p); } catch {}
  if (p.startsWith("/")) return p;
  return source.cwd ? `${source.cwd.replace(/\/+$/, "")}/${p.replace(/^\.\//, "")}` : null;
}

export async function handleLink(click) {
  const { link, source } = click;
  if (link.kind !== "file") return "pass";
  const path = pathOf(click);
  if (!path || !path.startsWith("/")) return "pass";
  const file = `fnameescape('${path.replaceAll("'", "''")}')`;
  const expr = link.line
    ? `[execute('drop ' . ${file}), cursor(${link.line}, ${link.column ?? 1}), execute('normal! zz')]`
    : `execute('drop ' . ${file})`;
  let r;
  try { r = await exec("sh", ["-c", OPEN, "sh", expr], { on: source.machine, timeout: 10000 }); } catch { return "pass"; }
  if (r.code === 0) return "handled";
  if (r.code !== 3) notify({ title: "Neovim", body: `Could not open ${path}`, level: "error" });
  return "pass";
}
