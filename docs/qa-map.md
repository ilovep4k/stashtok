# StashTok QA map — every interactive point

Purpose: a repeatable pass over the app that touches **every control and gesture a
user can hit**, in the order they meet them, with the expected result and the trap
that makes a broken build look fine. Written to be executed by a fresh session with
no other context.

Status legend for the run sheet: `PASS` · `FAIL` · `BLOCKED` (cannot test here) ·
`UNVERIFIED` (needs a real phone).

---

## 0. Ground rules before you touch anything

**Where the app actually lives.** The phone loads the *live* plugin directories, not
this repo:

```
/home/scruffy/Docker/stash-fansdb/plugins/stashtok/        # :9997  (/Onlyfans)
/home/scruffy/Docker/stash/plugins/stashtok/               # :9998  (main library)
```

Each instance has the SAME file twice — `plugins/stashtok/stashTok.js` (root) and
`plugins/stashtok/app/stashTok.js`. Four copies total, all must be identical.
`md5sum` them; one stale copy serves some routes and produces "it works on one page
and not the other", which is indistinguishable from a routing bug.

**URL shape.** The page is served at `/plugin/stashtok/assets/app/` — the trailing
slash is load-bearing (without it every relative `<script src>` resolves a level up
and the user gets a black page with the boot word "StashTok"). The hash is the app
router, the query string is real:

```
http://10.0.0.114:9998/plugin/stashtok/assets/app/?stats=1#/scene/5665
```

Flags only work on the standalone page (inside Stash's SPA there is no query string).
The router rewrites the address after load — that is expected, not a broken link.

**Build identity.** Every QA run starts by confirming what is loaded: open the page
with `?stats=1` and read `build <v>` on the first HUD line. It is read from the
script tag's own `?v=`, so it cannot drift from the file actually served. If it does
not match the deploy you just made, stop — you are testing the old build.

**Auth for curl.** `curl -s -H "ApiKey: $KEY" ...` serves the asset bytes the browser
will get; without the header you get 401 and may mistake it for a 404. Read the key
out of the instance's `config.yml` inside the harness — never pass it through a shell
variable assignment.

**Two harnesses, different jobs.**

| harness | tests | does not test |
|---|---|---|
| headless Chromium + `scripts/qa-server.js` (this skill) | logic, routing, state, DOM, console errors, layout at any viewport | iOS long-press, callouts, haptics, real compositor, safe areas |
| the user's phone / macOS Firefox | every gesture, every feel complaint | nothing — this is the source of truth |

Never close a gesture finding from headless Chromium alone. Emulated touch fires
pointer events in an order that is close enough for logic bugs and useless for "the
long press doesn't work on my phone".

---

## 1. Boot and navigation

| # | Point | Expected | Trap / how to verify |
|---|---|---|---|
| 1.1 | Cold load at `#/` | Feed paints, first clip preloads | A hardcoded `#/folders` pins the page — check `location.hash` after load |
| 1.2 | Cold load with a deep link `#/performers/<name>/<id>` | Resolves to the performer page, flags survive | `goTo` used to drop `location.search`; flags are mirrored into `sessionStorage["stashTok.nerds.v1"]` at boot |
| 1.3 | Nav rail: home · performers · discover · search · favorites · tags · folders · markers | Each tab renders content, active state moves | `NAV_TABS` at the top of the app; tapping Home re-rolls the feed (`refreshKey`) |
| 1.4 | Rail on desktop | Labels collapse to icons at narrow width (`railMin`) | |
| 1.5 | Drawer / menu button | Opens the app drawer, closes on scrim | |
| 1.6 | Back from any deep page | Returns to the previous tab, scroll position sane | Escape peels one layer: menu → sheet → quick menu → back |
| 1.7 | Escalation: no-JS / failing script | n/a | If *everything* is dead, it is an inline-script parse error — extract the `<script>` and `node --check` it before hunting routes |

---

## 2. Feed / viewer (the part judged hardest)

Gestures and their constants, straight from the source:

| constant | value | meaning |
|---|---|---|
| `HOLD_MS` | 380 ms | edge press becomes fast-forward/rewind ("hold") |
| `LONG_PRESS_MS` | 400 ms | still finger in the **middle** opens the quick menu |
| `PAN_SLOP` | 8 px | movement past this is a grab, not a tap |
| `DOUBLE_TAP_MS` | 500 ms | double-tap window |
| `SWIPE_PX` | 70 px | paging threshold |
| `AUTOSCROLL_MS` | 10000 ms | dwell per clip when Auto-Scroll is on |
| `MAX_ZOOM` | 8 | pinch ceiling |

| # | Point | Expected | Trap |
|---|---|---|---|
| 2.1 | Tap centre | Play / pause; chrome returns | Chrome fades ~3 s into playback on desktop too — a "missing button" may just be faded. `?alwayschrome=1` pins it |
| 2.2 | Double-tap left / right third | Seek back / forward, badge shows the step | `seekStreakStep` escalates on repeated taps |
| 2.3 | Double-tap centre | Crop cycle auto → full → (height) → auto, badge prints the label | Near-ratio portrait clips only flip fill/full. Label comes from `cropLabel` |
| 2.4 | Long-press centre (still finger) | Pip grows, quick menu opens: Mark for Delete · Speed 0.5/1/2 · Clear/Restore Display · Gooners Delight · Auto-Scroll · Close | Menu is anchored at the finger, opens upward unless `clientY < 200` |
| 2.5 | Long-press left / right edge | Hold to fast-forward / rewind; release returns to play | The middle press is the quick menu, not a fast-forward |
| 2.6 | Vertical swipe up / down | Next / previous clip | Must not be eaten by pan: pan only starts when the picture overflows and the drag is sideways (or after a pinch) |
| 2.7 | Horizontal drag on an overflowing picture | Pans the frame, rubber-bands at the edge | Release judged on RAW overscroll, so a short flick still pages |
| 2.8 | Pinch | Zooms 1×–8×, drag follows fingers, `cropZoomRef` hands the framing to the user | |
| 2.9 | Drag-scrub (if `prefs.dragScrub`) | Seeks with a sprite frame under the playhead | Sprite-less scenes seek the video itself — slower, must still work |
| 2.10 | Quick-menu rows | Each acts on the *current* clip and closes | Speed must persist to the next clip; Auto-Scroll hint prints the real dwell |
| 2.11 | Heart (hold) | Tap toggles favourite; hold opens the favourites set | Title says "Heart (hold for favourites)" |
| 2.12 | Keyboard (desktop) | ArrowDown/PageDown next, ArrowUp/PageUp prev, Esc peels a layer | Shortcuts sheet is in the drawer |
| 2.13 | `?plain=1` control | Smooth playback with no chrome/backdrop | The baseline every judder complaint is measured against |

Playback numbers come from the HUD (`?stats=1`), not from an opinion. `presented` is
a rate only in Chromium; on Firefox it plateaus near 25/s regardless. Read
`renders N/s`, the rAF triple and `jank N/M`. Hand the report over as a file — the
panel's **Download** button, not a clipboard copy (no `navigator.clipboard` on plain
http LAN).

---

## 3. Performer page

| # | Point | Expected | Trap |
|---|---|---|---|
| 3.1 | Header back arrow (`.stk-phead-back`) | Returns to where you came from | The page reached from a route renders `PerformerProfile`; the folder tab renders `FolderProfile` (`.stk-back-fixed`). Different components — a fix in one does not land in the other |
| 3.2 | Header portrait / name / count | Portrait is a circle; name wraps, count correct | |
| 3.3 | Header more button (`.stk-phead-more`) | Opens **that performer's own sheet**: Scan for duplicates · Sync attributes · Open in Stash · All options | Not the app drawer. It dispatches `stashtok-profile-action` events (`dupes`, `attrs`) |
| 3.4 | "Scan for duplicates" | Progress rows appear, Stop works, result line | Long job — verify the button does not double-fire |
| 3.5 | "Sync attributes" | Same shape, `stk-attr-progress-row` + Stop + done/error | |
| 3.6 | Page tabs: Scenes / Images / Markers | Each loads its own paged list, active state | Markers tab with zero markers must not strand an empty page |
| 3.7 | Tools row: Search this performer | Opens in-page search; `mediaQuery` filters on title/path/performers/tags | |
| 3.8 | Tools row: Sort | Toggle menu (`menuKind`), applies to the current tab | `aria-expanded` must follow |
| 3.9 | **Tools row: View — long-press for Fit/Fill** | 450 ms hold opens a small menu with `Fill` and `Fit`; tap cycles grid ↔ cards | **BROKEN as of this writing — see §8** |
| 3.10 | Grid tile tap | Opens the viewer at that clip | Grid and card mode must open the **same** scene index |
| 3.11 | Grid tiles: corner badges | runtime then size, bottom-right, `stk-tile-marks` wrapper, no overlap | A third hand-built badge path (grid view has no `SceneCard`) — pills added elsewhere go missing here |
| 3.12 | Card mode (`stk-card`, `SceneCard`) | Badges, heart, performer row | |
| 3.13 | Infinite scroll / near-end | Loads the next page once, not twice | |
| 3.14 | Empty performer | Empty state, no spinner forever | |

---

## 4. Folder page

Same list as §3 minus the performer header, plus: folder chips, "Open this folder in
Stash", and the folder model rules — `performer | studio | studio-performer | movie |
container`, nearest marked ancestor wins, `container` is transparent. A tile opening
the wrong page is almost always a **folder-mode** decision, not a click bug.

---

## 5. Search · Favorites · Tags · Markers · Discover

| # | Point | Expected |
|---|---|---|
| 5.1 | Search box | Debounced query, results replaced (not appended), clear button |
| 5.2 | Search result rows (`.stk-search-row`) | Thumb, title, performer line; tap opens |
| 5.3 | Favourites | Scene + performer favourites both listed, unsaving removes the row live |
| 5.4 | Tags list → tag page | Tag page lists every scene with that tag; family pills open as configured |
| 5.5 | Markers | Marker rows grouped by section; tap seeks to the marker |
| 5.6 | Discover | Rows of curated shelves; horizontal scroll does not fight vertical page scroll |
| 5.7 | SFW blur | Thumbs blurred when the setting is on, and only then |

---

## 6. Clip studio

| # | Point | Expected | Trap |
|---|---|---|---|
| 6.1 | Open from a scene | Source video above a sheet, not behind it | The source `<video>` is resized to `innerHeight − sheet height` and restored on close |
| 6.2 | In / out handles | Set a range, labels match, in < out enforced | |
| 6.3 | "Source" reset | Crop returns to the full frame (w = h = 1) | |
| 6.4 | Export | Produces a **video** (mp4/avc1, WebM fallback), silent, realtime, ≥30 fps, long edge ≤1920 | Needs a Range-capable `/scene/<id>/stream` proxy or it never decodes |
| 6.5 | Cancel / close | Restores the source size and playback | |

---

## 7. Settings, setup wizard, ops

| # | Point | Expected | Trap |
|---|---|---|---|
| 7.1 | Drawer → Settings → Appearance | Toggles apply immediately and survive reload | `configurePlugin` **replaces** the map — every write merges onto a fresh read; serialise writes or a double tap loses one |
| 7.2 | Navigation | Rail/bottom bar choices | |
| 7.3 | This Server | "Run setup again" re-opens the wizard | The only way back into setup |
| 7.4 | About | Version, links | |
| 7.5 | Feeds editor | Create/edit/delete a feed; saved filter reloads correctly | Legacy `stashTok` settings map still holds `customize`; `pluginSettingsFrom` must merge both or settings look wiped |
| 7.6 | Settings → card complications reorder | Order persists, all three badge renders follow | |
| 7.7 | Ops page | Jobs list, ETA, stop a running job | Plugin task id is `stashtok` (lowercase); tasks dispatch on `args.task` |
| 7.8 | Setup wizard first run | Every step advances, back works, final save persists | |

---

## 8. Known open findings

### 8.1 Long-press View → Fit/Fill never opens on the performer page (FIXED, 0.2.66)

`PerformerProfile`, `stk-tabtools` third button. Code path: `onPointerDown` starts a
450 ms timer → `setViewMenu(true)`; `onClick` is guarded by `viewHold.current.fired`.

**Root cause, proven.** The scrim is `position: fixed; inset: 0; z-index: 9700` and
mounts *while the finger is still down*. On a touch sequence the release click is
hit-tested at the lift point, lands on that scrim, and its `onClick` calls
`setViewMenu(false)` — the menu opens and closes inside one gesture. Worse, the menu
itself was pinned at `top: 104px; right: 12px` while the button sits at y≈261 on a
390×844 phone, so the finger is *always* over the scrim, never over the menu.

Repro (headless, real touch via CDP `Input.dispatchTouchEvent`, no mouse — a mouse
click uses the mousedown/mouseup common ancestor and silently passes):

```
old build  openOnTouchStart: true   survivesTouchEnd: false   <- bug
new build  openOnTouchStart: true   survivesTouchEnd: true    <- fixed
```

**Fix shipped:** the menu is positioned from `viewBtn.getBoundingClientRect()`; the
open timestamp is stamped and the scrim ignores clicks within 400 ms of it; the
button suppresses `contextmenu` and gets `-webkit-touch-callout: none` so a 450 ms
hold is not an iOS selection callout. A plain tap still cycles grid ↔ cards.

**Lesson for the whole QA pass:** any popup opened by a hold must survive the
pointerup that opened it. Test those with touch events, not with `mouse.down()`.

### 8.2 Search answered "Nothing matches" for every query (FIXED, 0.2.85)

`$performer: ID` fed `performers: { value: [$performer] }`, which expects `[ID!]`;
the whole search document failed validation and every section came back empty.
Fix: `$performer: [ID!]`, pass `[String(id)]` / `null`, `value: $performer`.

### 8.3 The View tool was off-screen below 430px (FIXED, 0.2.85)

`.stk-tabbar` was 432px wide inside a 390px viewport with `overflow: visible`, so the
third tool (long-press Fit/Fill) was unreachable — the popup fix alone could not help.
Fix: hide `.stk-tab-label` below 430px and let the row shrink. Assert
`scrollWidth === clientWidth` and `tool.right < innerWidth`.

### 8.4 Net-time probe hit a 404 (FIXED, 0.2.86)

`probeNetTime()` fetched `/plugin/stashTok/stashTok.css` — capital T on a lowercase
plugin id — so the latency it reported was the latency of a 404. It now derives the
URL from the stylesheet the document actually loaded.

### 8.5 Search results are shelves, in a fixed order (0.2.87)

The search page and the sidebar panel share `SearchResults`, which now renders
**Performers → Scenes → Studios → Movies** as horizontal rails, then Folders and
Markers as lists. Studios come from `findStudios(filter:{q})`, movies from
`findGroups(filter:{q})` (a Stash group is a movie). Tapping a studio or movie opens
`#/studio/<name>` / `#/movie/<name>`, which set `folderView = { name, folder: name,
entity }` and render the existing `StudioProfile` / `MovieProfile`.

Card geometry: 104px (88px in the compact panel), scenes 168×94, posters 2:3. A
deliberately half-visible card at the right edge is the affordance that says
"scroll" — check `rail.scrollWidth > rail.clientWidth`, not a screenshot.

### 8.5b (template) …

---

## 9. Run sheet

Copy this per pass; fill in build + device.

```
build:        (HUD line 1)
instance:     9997 / 9998
device:       desktop chromium / macOS Firefox / iPhone
viewport:
```

Then walk §1 → §7 top to bottom and record `PASS / FAIL / BLOCKED / UNVERIFIED` in
the table column. Anything FAIL gets a §8 entry with: URL, steps, expected, actual,
console errors, and a screenshot (`MEDIA:<path>` when reporting to the user).

**Report as a file, with evidence per finding.** A QA verdict of "everything works"
that was produced by reading code is worth nothing; the value of this map is that
each row names something a user can actually press.
