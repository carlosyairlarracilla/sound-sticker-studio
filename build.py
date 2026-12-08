"""Validate the unpacked extension and package the source and tests alongside it."""
from pathlib import Path
import json
import re
import subprocess
import zipfile
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parent
APP = ROOT / "studio"

class References(HTMLParser):
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag in {"link", "script"}:
            ref = values.get("href") or values.get("src")
            if ref:
                assert (APP / ref).is_file(), ref

def main():
    manifest = json.loads((APP / "manifest.json").read_text("utf8"))
    assert manifest["manifest_version"] == 3
    assert (APP / manifest["background"]["service_worker"]).is_file()
    References().feed((APP / "studio.html").read_text("utf8"))
    for source in sorted(APP.rglob("*.js")):
        subprocess.run(["node", "--check", str(source)], check=True)
        for ref in re.findall(r'from\s+["\'](\./[^"\']+)["\']', source.read_text("utf8")):
            assert (source.parent / ref).is_file(), ref
    subprocess.run(["node", "--test", *map(str, sorted((ROOT / "tests").glob("*.test.js")))], cwd=ROOT, check=True)
    output = ROOT / "outputs" / "WhatsApp-Sound-Sticker-Studio.zip"
    output.parent.mkdir(exist_ok=True)
    files = [*APP.rglob("*"), *(ROOT / "tests").glob("*.js")]
    files.extend(ROOT / name for name in ["README.md", "PRIVACY.md", "ARQUITECTURA.md", "package.json", "build.py"])
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for file in sorted(files):
            if file.is_file():
                archive.write(file, file.relative_to(ROOT))
    with zipfile.ZipFile(output) as archive:
        assert archive.testzip() is None
        assert "studio/manifest.json" in archive.namelist()
        print(f"{output.name} · {len(archive.namelist())} archivos · {output.stat().st_size} bytes")

if __name__ == "__main__":
    main()
