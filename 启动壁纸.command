#!/bin/zsh -f
set -eu
cd "${0:A:h}/plugins/amethyst-eclipse/skills/eclipse-skin"
export PATH="/usr/local/bin:/opt/homebrew/bin:$HOME/.local/bin:$PATH"
command -v node >/dev/null || { print '壁纸需要 Node.js 18 或更新版本。'; exit 1; }
if [[ "${1:-}" == --check ]]; then
  exec node launch.cjs --check
fi
exec node launch.cjs --launch "${1:-60}"
