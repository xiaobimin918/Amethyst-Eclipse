"""One-shot, reversible desktop palette changes. No processes stay running."""
import json
import os
from pathlib import Path
import sys
import tempfile

import tomlkit

PALETTES = {
    "eclipse": (("#F6F3FC", "#241C34", "#6839AE", "#933E75"),
                ("#191623", "#F6F2FF", "#C6A4FF", "#F3B2D8")),
}
KEYS = ("appearanceLightChromeTheme", "appearanceDarkChromeTheme")


def palette(name, original):
    result = {}
    for index, key in enumerate(KEYS):
        surface, ink, accent, skill = PALETTES[name][index]
        theme = dict(original.get(key, {}))
        theme.setdefault("fonts", {})
        theme.setdefault("contrast", (48, 60)[index])
        theme.setdefault("opaqueWindows", True)
        colors = dict(theme.get("semanticColors", {}))
        colors.setdefault("diffAdded", ("#15744D", "#64D7AB")[index])
        colors.setdefault("diffRemoved", ("#B02E49", "#FF8196")[index])
        colors["skill"] = skill
        theme.update(surface=surface, ink=ink, accent=accent, accentSource="custom",
                     semanticColors=colors)
        result[key] = theme
    return result


def replace_file(path, text, previous):
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent,
                                     delete=False) as tmp:
        tmp.write(text)
    staged = Path(tmp.name)
    try:
        if path.is_symlink() or (path.read_bytes() if path.exists() else None) != previous:
            raise ValueError("File changed")
        os.replace(staged, path)
    finally:
        staged.unlink(missing_ok=True)


def run(action, home):
    config = home / "config.toml"
    backup = home / "amethyst-eclipse-original.json"
    if config.is_symlink() or backup.is_symlink():
        raise ValueError("Unexpected symlink")
    raw = config.read_bytes()
    doc = tomlkit.parse(raw.decode("utf-8"))
    expected = doc.unwrap()
    desktop = expected.setdefault("desktop", {})
    current = {key: desktop[key] for key in KEYS if key in desktop}
    saved = json.loads(backup.read_text(encoding="utf-8")) if backup.exists() else None
    if saved is not None and (not isinstance(saved, dict) or set(saved) - set(KEYS)):
        raise ValueError("Unexpected backup")
    original = current if saved is None else saved
    active = next((p for p in PALETTES if palette(p, original) == current), None)
    if action == "status":
        return active or "original/custom"
    if saved is not None and active is None and current != saved:
        raise ValueError("Appearance changed outside plugin")
    if action == "restore":
        if saved is None:
            return "nothing to restore"
        values = saved
    else:
        values = palette(action, original)
    if "desktop" not in doc:
        doc["desktop"] = tomlkit.table()
    for key in KEYS:
        if key in values:
            desktop[key] = values[key]
            doc["desktop"][key] = values[key]
        elif key in desktop:
            del desktop[key]
            del doc["desktop"][key]
    text = tomlkit.dumps(doc)
    actual = tomlkit.parse(text).unwrap()
    # A parent created implicitly by the theme tables disappears with its last child.
    if not desktop and "desktop" not in actual:
        del expected["desktop"]
    if actual != expected:
        raise ValueError("Unrelated setting changed")
    if saved is None:
        replace_file(backup, json.dumps(original), None)
    replace_file(config, text, raw)
    if action == "restore":
        backup.unlink()
    return action


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in (*PALETTES, "restore", "status"):
        sys.exit("Use eclipse, restore or status.")
    try:
        print(run(sys.argv[1], Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex")))
    except Exception:
        sys.exit("Could not safely validate the desktop theme. Check for manual changes or a concurrent edit.")
