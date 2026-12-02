#!/usr/bin/env python3
"""Turn the position/act artwork in assets/ into the icon map StashTok draws.

Drop the raw files (svg or png, any sub-folder layout) anywhere under assets/.
This script:

  * matches every file to a name in the Positions & Acts list - first by the
    file name, then by the alias table below (an artist's file naming is
    usually a synonym, not our chip label);
  * resizes PNGs down to ICON_PX so a 1024px download does not ship;
  * writes plugins/stashtok/icons.js, a data-URI map the plugin reads;
  * prints what matched, what did not, and how much weight it added.

Unmatched files are the point: exporters name things "noun-1234567.svg" and
the only way to know which position that is, is to look at it. Run with
--sheet to get a labelled contact sheet of just those, or --sheet-all for
the whole set.

    python3 tools/position-icons.py --report
    python3 tools/position-icons.py --sheet /tmp/unmatched.png
    python3 tools/position-icons.py --write

Nothing is written unless --write is passed.
"""
import argparse
import base64
import io
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets"
OUT = ROOT / "plugins" / "stashTok" / "icons.js"
ICON_PX = 128  # mask size is 18px on screen; 128 survives a 3x phone at 2x zoom

# Chip label -> other things an artist calls it. Left side is POSITION_TAGS.
ALIASES = {
    "Blowjob": ["fellatio", "bj", "oral", "mouth", "sucking", "blow job", "irrumatio"],
    "Cowgirl": ["girl on top", "woman on top", "riding", "cow girl", "amazon"],
    "Reverse Cowgirl": ["reverse", "reverse riding", "rcg", "reverse cow girl"],
    "Pussy Licking": ["cunnilingus", "licking", "eating out", "oral sex", "going down", "cunnilingus"],
    "Doggy Style": ["doggy", "doggiestyle", "doggy-style", "from behind", "rear entry", "all fours"],
    "Missionary": ["missionary position", "man on top", "ventral"],
    "Prone Bone": ["prone", "pronebone", "prone-bone"],
    "Standing": ["standing sex", "standing up", "wall"],
    "Anal": ["anal sex", "ass", "butt sex", "sodomy", "analsex"],
    "Toys": ["toy", "dildo", "vibrator", "sex toy", "sextoy"],
    "Handjob": ["hand job", "hand-job", "masturbation", "hand", "stroke"],
    "Deepthroat": ["deep throat", "deep-throat", "throat"],
    "69": ["sixtynine", "sixty nine", "sixty-nine", "sixty9", "69 position"],
    "Spooning": ["spoon", "spooning position"],
    "Titfuck": ["tit fuck", "tit-fuck", "titty fuck", "titjob", "tit job", "tits", "breast", "paizuri"],
    "Piledriver": ["pile driver", "pile-driver"],
    "Threesome": ["three", "threeway", "three way", "3p", "threesomes"],
    "Double Penetration": ["dp", "doublepenetration", "double penetration", "double-penetration"],
    "Squirting": ["squirt", "squirting orgasm"],
    "Facial": ["facial cumshot", "face cum", "cum on face"],
    "Cumshot": ["cum shot", "cum-shot", "ejaculation", "cum", "finish"],
    # a variant is worth an icon too: it shows up on the pill float
    "Standing Doggy": ["standing doggy style", "bent over"],
    "Face Fuck": ["facefuck", "face fuck"],
    "Ball Licking": ["ball licking", "balls", "rimming"],
    "Face Sitting": ["facesitting", "face sitting", "sitting on face", "queening"],
    "Doggy Style - POV": ["doggy pov", "pov doggy"],
    "Cowgirl - POV": ["cowgirl pov", "pov cowgirl"],
    "Anal Creampie": ["anal creampie", "cream pie anal"],
    "Gaping": ["gape", "gaping ass"],
    "Anal Toys": ["anal toy", "plug", "butt plug"],
    "Dildo": ["dildos"],
    "Vibrator": ["vibe", "bullet"],
    "Wand": ["wand vibrator", "hitachi", "magic wand"],
    "Fucking Machine": ["fuck machine", "sex machine", "machine"],
    "FFM": ["ffm threesome", "two girls"],
    "MMF": ["mmf threesome", "two guys"],
    "Eiffel Tower": ["eiffel"],
    "Standing 69": ["standing sixty nine"],
}


def slug(text):
    text = re.sub(r"\.(svg|png|webp|jpe?g)$", "", str(text), flags=re.I)
    text = text.replace("&", " and ")
    text = re.sub(r"[^a-z0-9]+", " ", text.lower())
    return " ".join(text.split())


def build_index():
    """label slug -> canonical label, plus every alias -> label"""
    index = {}
    for label, others in ALIASES.items():
        index[slug(label)] = label
        for other in others:
            index.setdefault(slug(other), label)
    return index


def match(path, index):
    """best guess at which chip this file is. exact slug, then containment."""
    s = slug(path.stem)
    if s in index:
        return index[s], "exact"
    # an exporter often prefixes or suffixes junk: "noun-project-1234-cowgirl"
    hits = [(needle, label) for needle, label in index.items() if needle and needle in s]
    if hits:
        # the longest needle wins: "reverse cowgirl" over "cowgirl"
        hits.sort(key=lambda pair: len(pair[0]), reverse=True)
        if len(hits) > 1 and len(hits[0][0]) == len(hits[1][0]):
            return None, "ambiguous: " + ", ".join(label for _, label in hits[:3])
        return hits[0][1], "contains"
    return None, "unmatched"


def encode(path):
    """data URI. svg stays text (smaller, and it scales); png is downscaled."""
    if path.suffix.lower() == ".svg":
        raw = path.read_bytes()
        text = raw.decode("utf-8", "replace")
        text = re.sub(r"<\?xml[^>]*\?>", "", text)
        text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
        text = re.sub(r"\s+", " ", text).strip()
        return "data:image/svg+xml," + quote_svg(text), len(raw), len(text)

    from PIL import Image

    img = Image.open(path)
    img = img.convert("RGBA")
    if max(img.size) > ICON_PX:
        img.thumbnail((ICON_PX, ICON_PX), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    data = buf.getvalue()
    return "data:image/png;base64," + base64.b64encode(data).decode(), path.stat().st_size, len(data)


def quote_svg(text):
    """percent-encode only what a CSS url() cannot carry, keep it readable"""
    out = []
    for ch in text:
        if ch in '#%"<>\\^`{|}':
            out.append("%%%02X" % ord(ch))
        elif ch == " ":
            out.append("%20")
        else:
            out.append(ch)
    return "".join(out)


def alpha_ok(path):
    """a mask needs an alpha shape; a black-on-white png would mask a square"""
    if path.suffix.lower() == ".svg":
        return True, ""
    from PIL import Image

    img = Image.open(path).convert("RGBA")
    alpha = img.getchannel("A")
    lo, hi = alpha.getextrema()
    if lo > 8:
        return False, "no transparency - would mask as a solid block"
    return True, ""


SHELL = pathlib.Path.home() / ".cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell"


def contact_sheet(paths, out_path, cols=6, cell=160):
    """HTML grid screenshotted by headless chromium: SVG renders at full fidelity
    and PNG alpha stays visible, which PIL alone cannot do for an svg."""
    rows = max(1, (len(paths) + cols - 1) // cols)
    cells = []
    for i, path in enumerate(paths):
        cells.append(
            '<figure><img src="%s"><figcaption>%d. %s</figcaption></figure>'
            % (path.resolve().as_uri(), i + 1, path.stem[:22])
        )
    html = (
        "<!doctype html><meta charset=utf-8><style>"
        "body{margin:0;background:#fff;font:12px/1.2 system-ui,sans-serif;"
        "display:grid;grid-template-columns:repeat(%d,%dpx);}"
        "figure{margin:0;padding:8px;text-align:center;border:1px solid #e5e5e5;}"
        "img{width:%dpx;height:%dpx;object-fit:contain;background:"
        "repeating-conic-gradient(#f4f4f4 0 25%%,#fff 0 50%%) 0 0/16px 16px;}"
        "figcaption{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}"
        "</style>" % (cols, cell, cell - 16, cell - 16)
    ) + "".join(cells)
    scratch = pathlib.Path(out_path).with_suffix(".html")
    scratch.write_text(html)
    width, height = cols * cell, rows * (cell + 24)
    subprocess.run(
        [str(SHELL), "--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
         "--window-size=%d,%d" % (width, height),
         "--screenshot=%s" % out_path, scratch.as_uri()],
        check=False, capture_output=True,
    )
    scratch.unlink(missing_ok=True)
    if not pathlib.Path(out_path).exists():
        print("screenshot failed - is %s still there?" % SHELL)
        return
    print("contact sheet -> %s (%d cells)" % (out_path, len(paths)))
    for i, path in enumerate(paths):
        print("  %2d. %s" % (i + 1, path.name))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", default=str(SOURCE))
    parser.add_argument("--out", default=str(OUT))
    parser.add_argument("--write", action="store_true", help="write icons.js")
    parser.add_argument("--report", action="store_true")
    parser.add_argument("--sheet", metavar="PNG", help="contact sheet of the unmatched files")
    parser.add_argument("--sheet-all", metavar="PNG", help="contact sheet of everything")
    args = parser.parse_args()

    source = pathlib.Path(args.source)
    files = sorted(
        p for p in source.rglob("*")
        if p.is_file() and p.suffix.lower() in (".svg", ".png", ".webp") and not p.name.startswith(".")
    )
    if not files:
        print("no artwork in %s" % source)
        return 1

    index = build_index()
    chosen = {}   # label -> (path, how)
    unmatched = []
    for path in files:
        label, how = match(path, index)
        if label is None:
            unmatched.append(path)
            continue
        ok, why = alpha_ok(path)
        if not ok:
            print("skip %s: %s" % (path.name, why))
            unmatched.append(path)
            continue
        clash = chosen.get(label)
        if clash:
            # two files for one chip: a bigger png is usually the better crop
            if path.stat().st_size > clash[0].stat().st_size:
                chosen[label] = (path, how + " (replaced %s)" % clash[0].name)
        else:
            chosen[label] = (path, how)

    print("%d files, %d matched, %d left" % (len(files), len(chosen), len(unmatched)))
    if args.report or not args.write:
        for label in sorted(chosen):
            print("  %-22s <- %s  [%s]" % (label, chosen[label][0].name, chosen[label][1]))
    for path in unmatched:
        print("  ?%-21s (unmatched)" % path.stem[:20])

    if args.sheet:
        contact_sheet(unmatched, args.sheet)
    if args.sheet_all:
        contact_sheet(files, args.sheet_all)

    if not args.write:
        print("dry run - pass --write to generate %s" % args.out)
        return 0

    entries = {}
    raw_total = encoded_total = 0
    for label, (path, _) in sorted(chosen.items()):
        uri, raw_size, enc_size = encode(path)
        entries[label] = uri
        raw_total += raw_size
        encoded_total += enc_size

    payload = json.dumps(entries, indent=2, ensure_ascii=False)
    out = pathlib.Path(args.out)
    out.write_text(
        "/* generated by tools/position-icons.py - do not hand edit.\n"
        "   %d icons, %d KB of artwork, %d KB encoded. StashTok draws them as CSS\n"
        "   masks so a chip's icon takes the chip's colour. */\n"
        "window.STK_POSITION_ICONS = %s;\n" % (len(entries), raw_total // 1024, encoded_total // 1024, payload)
    )
    print("wrote %s (%d KB)" % (out, out.stat().st_size // 1024))
    return 0


if __name__ == "__main__":
    sys.exit(main())
