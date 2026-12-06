// Ctrl/Cmd-click on a file path opens it in a running Neovim, at the clicked line.
// Start that Neovim with `nvim --listen "${XDG_RUNTIME_DIR:-/tmp}/herdr-nvim.sock"`,
// or set HERDR_NVIM_SOCK to another socket. With no Neovim listening, or on
// a remote or Windows terminal, the click passes on to the usual opener.
import { exec, notify } from "herdr";

const OPEN = 'S="${HERDR_NVIM_SOCK:-${XDG_RUNTIME_DIR:-/tmp}/herdr-nvim.sock}"; [ -S "$S" ] || exit 3; exec nvim --server "$S" --remote-expr "$1"';

export async function handleLink({ link, source }) {
  if (link.kind !== "file" || !link.path || source.machine) return "pass";
  const file = `fnameescape('${link.path.replaceAll("'", "''")}')`;
  const expr = link.line
    ? `[execute('drop ' . ${file}), cursor(${link.line}, ${link.column ?? 1}), execute('normal! zz')]`
    : `execute('drop ' . ${file})`;
  const args = ["-c", OPEN, "sh", expr];
  let r;
  try { r = await exec("sh", args, { timeout: 10000 }); } catch { return "pass"; }
  if (r.code === 0) return "handled";
  if (r.code !== 3) notify({ title: "Neovim", body: `Could not open ${link.path}`, level: "error" });
  return "pass";
}
