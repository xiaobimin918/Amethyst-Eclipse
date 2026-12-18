#!/bin/zsh -f
set -eu
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$HOME/.local/bin:/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
print '1  只恢复原来的配色'
print '2  恢复原来的配色并卸载紫晶日蚀及其专用插件源'
read -r 'answer?输入 1 或 2 并回车，其他输入取消：'
[[ "$answer" == [12] ]] || exit 0
python3 -B ./plugins/amethyst-eclipse/skills/eclipse-skin/theme.py restore || {
  print '配色与备份不符或文件正被编辑，已停止。没有强制覆盖你的设置。'
  exit 1
}
if [[ "$answer" == 2 ]]; then
  codex plugin remove amethyst-eclipse@amethyst-eclipse-skins
  codex plugin marketplace remove amethyst-eclipse-skins
fi
print '操作完成。请正常退出并从原图标启动，回到无壁纸模式。'
