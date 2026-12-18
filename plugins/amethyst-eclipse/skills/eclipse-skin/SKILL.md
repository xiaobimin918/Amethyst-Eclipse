---
name: eclipse-skin
description: Apply, preview, or restore the Amethyst Eclipse (紫晶日蚀) desktop colors and check the optional Mac wallpaper launcher. Only use for explicit requests about this skin.
---

Work relative to this file. Do not read or print private configuration, edit the app, or start or restart the GUI.

- For a preview, show `../../night.jpg` and `../../day.jpg` as simulated previews. Do not change settings.
- Only for an explicit request to apply the palette, run `python3 -B theme.py eclipse`. Use `python3 -B theme.py status` for status and `python3 -B theme.py restore` to restore on request. Report errors without replacing the config. A saved palette might require a normal restart.
- For the optional wallpaper, only run `node launch.cjs --check`. Do not change colors for wallpaper-only requests. Explain that this is not a native wallpaper feature. The user must save work, fully quit ChatGPT, then manually run `启动壁纸.command` from the release or `node launch.cjs --launch` in this directory and confirm. This uses a privileged private debugging pipe into a fresh app, with a local helper until quit. Never connect to existing windows, open a network debug port, or configure auto-start. A normal launch removes the wallpaper.
