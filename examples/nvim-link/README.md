# nvim-link

Ctrl/Cmd-click a file path in a terminal to open it, at that line, in a running
Neovim on the machine the terminal runs on (an ssh machine or WSL).

Start Neovim there with `nvim --listen "${XDG_RUNTIME_DIR:-/tmp}/herdr-nvim.sock"`
(`HERDR_NVIM_SOCK` picks another socket). With none listening, the click opens
as usual.

Install: copy this folder to `mods/nvim-link` in the Herdr app folder, clone the
layout you use (`layout.clone`; shipped layouts are read-only) and the mod is
added to it. Not shipped in `defaults/`: a shipped mod with link rules would be
enrolled into every personal layout.
