#!/bin/zsh -f
set -eu
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$HOME/.local/bin:/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
command -v codex >/dev/null || { print '找不到 Codex CLI。'; exit 1; }
skin=./plugins/amethyst-eclipse/skills/eclipse-skin
python3 -B -c 'import sys;sys.exit(sys.version_info < (3,9))' || { print '需要 Python 3.9 或更新版本。'; exit 1; }
print '紫晶日蚀 · Amethyst Eclipse'
print '将注册此目录为本地插件源，安装插件、备份原有配色并设置浅色和深色主题。'
print '请保留此文件夹。不会重启客户端或自动打开壁纸。'
read -r 'answer?输入 Y 并回车确认安装：'
[[ "$answer" == [Yy] ]] || exit 0
codex plugin marketplace add "$PWD"
codex plugin add amethyst-eclipse@amethyst-eclipse-skins
python3 -B "$skin/theme.py" eclipse || { print '已安装插件，但无法安全应用配色，请检查是否手动改过外观。'; exit 1; }
print '配色已保存。下次打开客户端时生效。'
print '要显示人物背景，请保存工作，按 Command + Q 退出后双击「启动壁纸.command」。'
