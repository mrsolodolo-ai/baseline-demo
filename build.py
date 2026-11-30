"""Rebuild index.html from the files in src/. Run: python3 build.py"""
from pathlib import Path

root = Path(__file__).parent
template = (root / "src" / "template.html").read_text()
model = (root / "src" / "model.js").read_text().replace(
    "if (typeof module !== 'undefined') module.exports = Demo;\n", "")
ui = (root / "src" / "ui.js").read_text()
assert "</script" not in model and "</script" not in ui
(root / "index.html").write_text(template.replace("/*MODEL*/", model).replace("/*UI*/", ui))
print("built index.html")
