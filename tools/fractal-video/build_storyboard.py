"""Build the Fractal Explorer video storyboard page.

Reads the stills from the motion pages in renders/ and writes
renders/storyboard-<version>.html, plus renders/storyboard.html as the fixed name.
"""
import json
import re
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
RENDERS = HERE / "renders"
VERSION = "v03"

keys = {}
for page in ["motion-v06.html", "motion-v07.html", "motion-v08.html"]:
    src = (RENDERS / page).read_text()
    keys.update(json.loads(re.search(r"var KEYS = (\{.*?\});\n", src).group(1)))
names = {k: ["Still %d" % (i + 1) for i in range(len(v))] for k, v in keys.items()}

html = (HERE / "storyboard.template.html").read_text()
html = html.replace("__VERSION__", VERSION).replace("__KEYS__", json.dumps(keys)).replace("__STILL_NAMES__", json.dumps(names))
out = RENDERS / ("storyboard-%s.html" % VERSION)
out.write_text(html)
shutil.copyfile(out, RENDERS / "storyboard.html")
print(out)
