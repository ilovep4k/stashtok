#!/usr/bin/env python3
"""Build the StashTok plugin zip and a Community-style index.yml.

Usage:
    python3 tools/build.py --base-url https://raw.githubusercontent.com/ilovep4k/stashtok/main/dist

Writes dist/stashTok.zip and index.yml (with a real sha256), so the repo can be
added in Stash via Settings -> Plugins -> Available Plugins -> Add Source.

The zip must carry everything the manifest points at, not just the JS: the
`app` asset directory (the plugin's own page) and the `ops` task scripts are
loaded out of the extracted folder at runtime.
"""
import argparse
import datetime
import hashlib
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLUGIN = ROOT / "plugins" / "stashtok"
DIST = ROOT / "dist"

# (source relative to the plugin folder, path inside the zip). The repo folder
# is lowercase; Stash's plugin id stays the historical `stashTok`, so the
# manifest is renamed on the way in.
FILES = [
    ("stashtok.yml", "stashTok.yml"),
    ("stashTok.js", "stashTok.js"),
    ("stashTok.css", "stashTok.css"),
    ("icons.js", "icons.js"),
    ("gifenc.js", "gifenc.js"),
    ("ops/attrSync.js", "ops/attrSync.js"),
]
# whole directories that ship as-is
TREES = ["app"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="https://raw.githubusercontent.com/ilovep4k/stashtok/main/dist")
    args = parser.parse_args()

    DIST.mkdir(exist_ok=True)
    zip_path = DIST / "stashTok.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for source_name, arc_name in FILES:
            source = PLUGIN / source_name
            if not source.exists():
                raise SystemExit(f"missing {source}")
            archive.write(source, f"stashTok/{arc_name}")
        for tree in TREES:
            folder = PLUGIN / tree
            if not folder.is_dir():
                raise SystemExit(f"missing {folder} (run tools/build-page.py)")
            for source in sorted(folder.rglob("*")):
                if not source.is_file():
                    continue
                # rollback copies left beside the sources must never ship
                if ".bak" in source.name or source.name.startswith("."):
                    continue
                archive.write(source, f"stashTok/{tree}/{source.relative_to(folder).as_posix()}")

    digest = hashlib.sha256(zip_path.read_bytes()).hexdigest()
    version = "0.0.0"
    for line in (PLUGIN / "stashtok.yml").read_text().splitlines():
        if line.startswith("version:"):
            version = line.split(":", 1)[1].strip()

    index = f"""- id: stashTok
  name: StashTok
  metadata:
    description: Full-screen vertical feed for scenes and markers with swipe, pinch zoom and a marker scrub bar.
  version: {version}
  date: {datetime.date.today().isoformat()} 00:00:00
  path: {args.base_url.rstrip('/')}/stashTok.zip
  sha256: {digest}
"""
    (ROOT / "index.yml").write_text(index)
    # the gh-pages publish directory is dist/, so the index must live there too
    (DIST / "index.yml").write_text(index)
    print(f"wrote {zip_path} ({zip_path.stat().st_size} bytes)")
    print(f"sha256 {digest}")
    print(f"version {version}")
    print("wrote index.yml")


if __name__ == "__main__":
    main()
