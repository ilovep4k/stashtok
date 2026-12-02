# Position & act artwork

Drop the stick-figure set here — any mix of `.svg` and `.png`, in sub-folders if
that is how it arrived. Names do not have to match the chip labels: the build
matches them through `ALIASES` in `tools/position-icons.py`.

```bash
cd ~/Documents/Dev/stash-tok
python3 tools/position-icons.py --report            # what matched, what did not
python3 tools/position-icons.py --sheet /tmp/x.png  # labelled contact sheet of the misses
python3 tools/position-icons.py --write             # writes plugins/stashTok/icons.js
```

`--sheet` exists because an export names its files `noun-1234567.svg`; the only
way to know which position that is, is to look at it. Read the sheet, then add
the numbers that are wrong to `ALIASES` as `"Chip Label": ["noun-1234567"]`.

Rules of the set:

- **one colour.** The chip paints the artwork as a mask with `currentColor`, so
  it goes white on pink when picked and dimmed white when not. Multi-colour art
  would be flattened to a silhouette — that is the point.
- **transparent background.** On a PNG the alpha channel is the shape; a
  black-on-white PNG masks as a solid rectangle and is skipped with a warning.
- **square-ish and centred.** The chip draws it at 17×17 inside a `contain` box,
  so a 1024 px square exports fine; PNGs are downscaled to 128 px.

SVG is preferred: it is a few hundred bytes against 4–10 KB for a PNG, scales to
any display, and survives a theme colour change. PNG is kept only for a set that
does not exist as vector.
