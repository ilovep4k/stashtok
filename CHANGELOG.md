# Changelog

## 0.2.17 - 2026-12-02

- **iPad runs the desktop shell in portrait too.** A tablet is 744-834 CSS px
  wide, so it missed the 900 px breakpoint and got the phone layout: bottom tab
  bar on the clip and the scrubber pressed against the bottom edge. Tablets now
  take the desktop shell from 700 px, either orientation, with its own timeline
  chrome. Phones are unchanged (a landscape phone is wide but short, and only
  tablets get the lower breakpoint).
- **Off-screen tiles release their images.** The lazy window only cleared tiles
  it had already seen, so a 280-tile profile kept every 1080p cover decoded at
  once -- ~280 MB in the tab, which is what made iOS Safari flash white and
  reload the page. Tiles that have not intersected within 1.8 s now drop their
  src; measured on a 526-scene profile: 526 images / 188 MB before, 15 / 51 MB
  after, and the grid still paints fully while scrolling.

## 0.2.16 - 2026-12-02

- **The portrait picker no longer blows up on Safari.** The tile was a `<button>`
  with `aspect-ratio: 3 / 4` holding an `<img height:100%>`; when Safari ignored
  the ratio, the image's own 640 px height sized the tile, so the modal showed one
  row of three giant clipped pictures. The tile is now a padding box (133.33%)
  with the image absolutely filling it, the same pattern the media grid already
  used.
- Modal width is `calc(100vw - 24px)` with `box-sizing: border-box`; at 92vw plus
  40 px of padding it hung off both edges of a phone.
- Picker thumbnails are no longer `loading="lazy"`: inside a fixed, scrolling
  modal Safari never fires it and the grid stayed black.
- Removed the dead `.stk-photo-sheet` rules left from the bottom-sheet version.

## 0.2.15 - 2026-12-02

- **No more thumbnail resampling.** Every tile used to be decoded once, shrunk to
  256 px and re-encoded as a WebP data URL, then painted from that — so a card
  shown 400 px wide was a 256 px picture stretched up, which is what made the
  covers look soft. The cache is gone: tiles paint the screenshot Stash serves,
  at its own size. Cost: a grid pulls full covers (~180 KB each) instead of
  ~10 KB thumbnails, which is fine over the LAN.
- Removed the `width` prop `Thumb` accepted but never used, so nothing promises a
  resize that no longer happens.

## 0.2.14 - 2026-12-02

- **Two views, one button.** The performer page keeps the grid and the cards;
  the five-across masonry is gone, along with its column-count code and the
  `stk-view-five` / `stk-grid-5` rules. A saved `three` / `five` folds into the
  grid, so an upgrade never lands on a view that no longer exists.
- **The long-press contact sheet is gone.** A tile press now only opens the
  clip; the 3x4 sheet, its sprite-cue reader, its component and its CSS are removed.
  (The scrubber's sprite index and its timeline hover are untouched.)
- The view button finally draws a grid glyph instead of falling back to the
  info icon, which is why both tabbar buttons looked alike.

## 0.2.13 - 2026-12-02

- **Two more doses, same mechanism.** *Your rated scenes — 1 in every N clips*
  (default 40) replaces the slice that stuffed all 22 rated scenes into every
  pool, and *Prefer my tags — 1 in every N clips* (default 0 = off) draws on the
  five tags that appear most on scenes you rate. Verified: rated scenes land at
  pool positions 42, 84, 126.
- **The sort control is back on the Performers page**, but only while a search
  is active — a dashboard of five differently sorted rows has nothing to sort.

## 0.2.12 - 2026-12-02

- The favourite-performer dose now runs on its own setting instead of waiting
  for one of the old per-axis toggles to be on. Verified against a live pool:
  the pinned scenes land at positions 20, 40, 60, 80, 100 — gaps of exactly 20
  — with a handful of extra ones arriving by chance in the random draw.

## 0.2.11 - 2026-12-02

- **Favourite performers became a dose instead of a share.** The old weighted
  slice asked for half the pool, so an eight-clip page alternated hearted and
  random clips all the way down. Now *Favourite performers — 1 in every N
  clips* (default 20, 0 = off) asks for exactly ceil(400/N) scenes and splices
  them at that cadence, so "one every twenty" means one every twenty, on page
  forty as well as page one.

## 0.2.10 - 2026-12-02

- **Entry points are bands, not fixed percentages.** Long scenes draw a real
  number in 20–80 % (was 20/40/60/80 exactly, which repeats visibly in an
  eight-clip feed). With *Skip the intro* on, short clips land 80 % of the time
  in 0–20 % and otherwise 21–50 %, medium clips 67 % in 0–20 % and otherwise
  21–70 %. Under 15 s a clip always starts at 0; long is defined as >= 300 s;
  markers still win over every band.

## 0.2.9 - 2026-12-02

- **Short scenes can skip their intro too, gently.** Two new settings (both in
  Stash's plugin settings, the first one off by default): *Mid-clip start for
  short scenes* and *Short scene floor (seconds)*. With it on, a clip between
  the floor (90 s) and the long-scene threshold opens at 10 %, 20 % or 30 % —
  it never lands past a third, so short content cannot start at the payoff.
  Long scenes are unchanged (20/40/60/80 %), markers still win, and with the
  toggle off nothing moves.

## 0.2.8 - 2026-12-02

- **The gap above the desktop scrubber is 5 px, same as mobile.** The handle
  block rides into the transparent grab band (z-index keeps its text clickable
  above the scrub area) instead of leaving 27 px of air.
- **A keyboard glyph next to the clip counter** opens a sheet of every shortcut
  the feed listens for — 18 rows, keys on the left, action on the right. The
  list is a constant next to the handler; adding one without the other is the
  only way it can lie.

## 0.2.7 - 2026-12-02

- **The gap above the scrubber is a phone thing.** On desktop the 44 px grab
  band read as a hole between the metadata line and the bar; it is 28 px there
  now and the handle/rail drop to 78/126 px, leaving 26 px of air above the bar
  line instead of 40. Mobile keeps the full 44 px — a thumb needs it.

## 0.2.6 - 2026-12-02

- Version-stamped page assets, so the standalone page can never mix a new
  `stashTok.js` with last release's `stashTok.css` — the exact state that shows
  the control deck sitting on top of the handle block.

## 0.2.5 - 2026-12-02

- **The handle block and the action rail moved up with the bar.** The deck took
  56 px off the bottom of the stage, and the two things that hung there — the
  username/metadata on the left, the heart/tag/marker rail on the right — were
  still pinned to the old offsets. On desktop they now sit at 90 px and 138 px,
  lifted further while the scrubber is expanded. Mobile keeps its own numbers.

## 0.2.4 - 2026-12-02

- **Desktop has a control deck** (TikTok's trick): the scrubber is lifted off
  the bottom edge and a strip sits under it — play/pause, `time / duration`,
  the speed chip (1x → 1.5x → 2x → 0.5x, one tap each), mute, the clip counter
  and "more". The bar keeps ~10 px of air on each side instead of running into
  the frame. Mobile is untouched: same full-bleed bar, no deck.
- No captions button: Stash does not expose subtitle tracks to a plugin, and a
  control that does nothing is worse than one that is not there.

## 0.2.3 - 2026-12-02

- **Auto-scroll says what it does.** The row in the long-press menu carries a
  play-in-a-ring glyph instead of a down chevron, and while it is on a line
  under it reads "A new clip plays automatically every 10 seconds" — printed
  from `AUTOSCROLL_MS`, which also dropped from 15 s to 10 s.
- **The feed's portrait is editable in place.** Hovering the avatar on the rail
  shows the same little photo button a performer card has, and it opens the
  same picker; the avatar repaints from the new blob on save.
- **The photo picker is a centred dialog, not a bottom sheet**, and it has a
  save step: tiles select (pink border), nothing is written until **Use this
  photo**. Before this, clicking a tile wrote immediately — which is why there
  was no button and no way to change your mind.
- The grid scrolls inside the dialog, so 48 candidates no longer run off the
  bottom of the screen; it keeps her images first, then her scene covers.

## 0.2.2 - 2026-12-02

- **Every sheet has one heading now**: an `<h1>` at 20 px, centred, with the
  close control reduced to a bare X on the corner (no button chrome, no
  background). The sheets that still draw their own `<h3>` get the same
  treatment from CSS so the app cannot drift into two modal languages.
- **The Add tags field says what it does**: "Type a tag to add…" with the
  keyboard instruction under it. A sentence long enough to spell out Tab and
  comma does not fit a phone-width field — measured 389 px of text in 308 px of
  space — and clipping mid-word was the complaint.
- The tag field is `width: 100%; box-sizing: border-box`, so a narrow sheet can
  never push it past its own edge.

## 0.2.1 - 2026-12-02

- **Right-click on the feed is the delete flag now.** The menu carries
  **Mark for Delete** first and **Add marker** second, opens exactly at the
  pointer (it was portalled to `<body>`; as a fixed child of the video pane the
  desktop sidebar shifted it ~300 px right) and closes on a click anywhere
  outside it or on Escape. The click-away needed a capture-phase listener: the
  stage stops pointer events before a backdrop child can see them.
- **The Feed button has a second act.** First click goes to the feed as it was;
  the next one re-queries it — new order, new performers — behind a
  "Refreshing feed…" pill, and the nav item says **Refresh feed** on hover from
  then on (on a phone the glyph itself swaps to a refresh icon for five seconds,
  because there is no hover).
- **Discover's header is a search box**, not "see all performers", and the
  hashtags took over the KPI strip: the same boxes the scene and performer
  counts sat in, one tag each with its count underneath. The
  Scenes/Performers/Studios/Galleries row is gone.
- **Row headers are 16 px semibold** against the 20 px/800 page title.
- **Performers is a dashboard now**, shaped like Discover: For You, Recently
  updated, Favorites, 10+ scenes, One-hit wonders — 14 each. No wall of hundreds
  of names; the full grid only appears as the answer to a search.
- **A performer with no picture gets a photo button on hover** (top-right of the
  card) that opens a sheet of her Stash images plus her scene covers; one tap
  sets the portrait. "No picture" means Stash's `?default=true` silhouette —
  394 of the 3436 performers on wario, not an empty `image_path`.
- **Searches remember the names you opened**, as chips above the results.
- The shell route normalises to `/stashtok/#/performers` instead of
  `/stashtok#/performers`.
- **A page reload re-rolls For You.** The feed pages through a cached pool of
  400 random ids (that is why a swipe costs nothing), and the resume point put
  you back on the clip you left. Reloading now bumps the pool epoch and drops
  that resume, so CMD-R means a new list — at the cost of one random query,
  ~50 ms on 158k scenes, the same for 8 rows as for 400.

## 0.2.0 - 2026-12-02

First tagged release. The version restarts here at 0.2.0 (see
[`docs/VERSIONING.md`](docs/VERSIONING.md)); everything below accumulated since
0.1.0 and is shipping for the first time as a downloadable plugin artifact.

### a badge that follows a running task, and a rename

- **A running job now has a trail.** One `jobQueue` poll in the shell
  (`useJobWatch`, 5 s, paused while the tab is hidden, re-rendering only when
  the queue actually changes) raises a red dot on every door to it: the nav
  button, the settings row **Stash Operations**, and the **Tasks** heading above
  the list. Seen job ids live in `stashTok.jobsSeen.v1`, so the dot means "a job
  started that you have not looked at" rather than "a job is running".
- **The dot clears when the tasks list is on screen**, not when the page opens:
  an `IntersectionObserver` on the Tasks heading, because on a phone that block
  starts below the fold and "viewed" would have been a lie.
- **The sidebar keeps a tasks widget while anything runs** — name, percent,
  pulsing dot, pinned to the bottom of the rail and one tap into Operations →
  Tasks. Collapsed to icons it keeps the dot. The same shortcut appears as a
  bottom-left pill on the phone layout, capped at 62vw so it cannot collide with
  the undo toast.
- **"Body tags" is now "Performer Tags"**, both the panel title and the
  performer menu row: it is the interface for choosing a performer's tags, and
  it syncs across every scene and image of hers.

### bulk tagging that shows its progress

- **TagSync writes in 5-row chunks now** (was 100, then briefly 10). The cost is
  dominated by the rows, not the round-trip, so finer chunks barely change the
  total but give a progress step every ~5 s instead of once a minute. Progress
  is reported **before** each write, so the bar moves when a chunk starts.
- **Time left is measured, not assumed.** Every poll appends a `(time, percent)`
  sample to `attrJob.samples` and `etaSeconds()` re-derives the rate from the
  **last completed chunk**, damped 80/20 with the run's average — so a machine
  under load moves its own finish time within a chunk, and there is no
  seconds-per-row constant anywhere. Between chunks the estimate is decremented
  by the time the in-flight chunk has been running (floored at 40% of itself),
  so it counts down instead of freezing and then jumping.
- The panel prints `62% · about 20s left — safe to close this page`, falling
  back to elapsed seconds until the first chunk lands.
- Verified against a real 40-row job: estimate ran 45 s → 31 → 20 → 15 → 10 → 5
  against true remaining 34 → 29 → 20 → 15 → 10 → 5.

### position artwork

- **Positions & Acts chips can carry stick-figure artwork.** The art is dropped
  into `assets/`, compiled to `plugins/stashTok/icons.js` (`window.STK_POSITION_ICONS`)
  by `tools/position-icons.py`, and drawn as a **CSS mask** so the glyph takes the
  chip's own colour — white on pink when picked. Both tag surfaces get it (scene
  sheet and marker sheet, they share `TagSections`), plus the family pill float.
- A chip whose name has no artwork renders text-only, so a half-finished set
  leaves no hole. `icons.js` ships empty, which is why nothing changes until
  `--write` is run.
- The tool matches `noun-1234567.svg`-style names through `ALIASES`, reports what
  it could not place, and `--sheet` renders a labelled contact sheet of those so
  they can be identified by eye and added to the table.

### a tag row that reads like a TV row, and content the feed leaves out

- **Tag sections are one horizontally scrolling line now**, not a two-row block: `stk-two` doubles the height only for the long act lists (> 16 chips — Positions, Fetish), which still flick as a single strip. Ethnicity and Category stay on one line by design.
- **Category gained SFW and Social.** They sit beside Solo/Sextape rather than joining the exclusive pair: they describe how a scene was produced, not what is in it, so they are ordinary tags and can be on with either. `CATEGORY_STANDALONE` in the schema, `section.standalone` in `TagSections`.
- **Every feed now hides SFW and Social by default** — For You, custom feeds, tag pages and performer pages all carry `tags: { modifier: EXCLUDES }` in the AND slot of the scene filter, resolved from tag names once per change (cached name→id in localStorage so the exclusion is live on the first paint of the next load). A feed that asks for one of those tags on purpose keeps it, so opening the SFW tag is not an empty page.
- **Settings → Excluded Tags** spells out what is hidden: the SFW/Social toggle, the active exclusions as chips, presets (Anal, Fake Tits, Gay) and a searchable list of every tag with scene counts to add more. The For You block in Your Feeds shows the same list, so the default feed says what it leaves out.

### a tag page that reads like discovery

- **A tag is now six rows, not one grid with a sort switch.** Latest, Shuffle, Top rated, Most watched, Longest, and — the one that actually says something about a tag — **Often with <other tag>**: the tag counted across its scenes, wallpaper excluded (`All Sex`, `HD`, `Amateur`…), then the scenes carrying *both*, opened as an AND feed (`#/tagpair/<id>/<id>`). Superseded the old order chips; every row carries its own **Play** pill on the right of its title, so a row is a feed you can jump into rather than just a strip.
- Every row is a horizontal strip with a 12 px gap and real snap points. Two layout bugs went with it: `.stk-card` carries a fixed 148 px width for strips, so inside `grid-template-columns: auto-fill` it spilled into the next column and the title collided — grids now let the column win (`.stk-grid > .stk-card { width: auto }`).
- **Safe-for-work mode now blurs these cards.** `.stk-card-img` was never in the `.stk-sfw` list, so the tag page and every other card surface rendered in full colour with the blur toggle on. It is blurred, clipped to the card's radius so the halo cannot spill, and pressing a card peeks (`stk-peek`), same as a tile.
- `TagRow` (title + hint + Play pill + strip) is the shared row shape; skeletons keep the row's height while the query is in flight.

### thumb seeks, and a Marker at the scrub

- **Double tap the edge of the video to jump 5 s.** The stage is cut into three stripes: the outer two are seek zones (200 px, or 33 % of the width on a phone, so the middle stripe always survives) and a double tap in one moves the playhead ∓5 s and leaves a ring with the step on that half. The middle stripe keeps the portrait crop cycle. Two taps that straddle two stripes are swallowed rather than reframing anything. Settings → Appearance → "Double-tap edges to seek" turns it off.
- **Scrub, push up, let go: add a marker without leaving the timeline.** 96 px of upward travel while scrubbing arms a **＋ Marker** bubble above the playhead with the in point frozen at that frame; the same thumb lands on it and releasing opens the marker sheet at that time. The bubble is hit-tested with 30 px of slack and turns solid red while the finger is on it. It never steals the pointer, so a scrub that does not arm still ends as a plain scrub.

### markers by name

- **The markers page lists names, not markers.** It loaded 300 markers and drew a row each — "Blowjob" forty times over. It now loads titles only (13k is ~320 KB and a third of a second), folds them into name + count and draws one pill per name, most-used first, with search and `+ 40 more`. Tapping a pill plays that name as its own feed (`#/markers/name/<name>`) — every marker sharing it, in random order, each from its own in point.
- **`ops/marker-names.py` consolidated the names the pills exposed.** wario went from 552 distinct titles to 211: case and spacing (`blowjob` / `Blow Job` / `Blowjob`), scrape noise (`_AI`, `[TsTrade]`), camera suffixes (`- POV`, `sideview`, `frontview`), performer prefixes (`Scarlett doggy`), and aliases onto the tag vocabulary's spelling (`Doggystyle` → `Doggy Style`, `Deep Throat` → `Deepthroat`, `Titty Fuck` → `Titfuck`, `Spoon` → `Spooning`, `Pile Driver` → `Piledriver`, `Pussy Licking` → `Pussy Eating`). 5,256 markers rewritten.
- **Nothing is untitled any more.** The 1,152 blank markers were each named after their primary tag (`ops/marker-names.py --fill-untitled`), which every one of them had: 254 became Blowjob, 130 Doggy Style, 100 Cowgirl, 91 Titfuck, 86 Reverse Cowgirl, 43 Missionary, and so on down to one-offs. Generated names (`Marker 7`, `Chapter 12`) also get their primary tag rather than staying blank. wario now reads 13,418 markers under 211 names, zero untitled.
- **A number that is the point survives**: `Doggy 9` stays `Doggy 9`, `2nd cumshot` becomes `Second Cumshot`, and a leading number is never read as a performer name.
- Titles were backed up before the rewrite: `~/backups/{wario,of}-marker-titles-2026-11-25.json`.

### marker picker

- **The Add Marker picker is the add-tag picker minus the sections that describe
  a person, not a moment.** It draws Category, Content Format, Positions & Acts
  and Fetish Tags; Ethnicity and Body are hidden. Same section list, same chips,
  same category drawer — one vocabulary, one filter.

### caption

- **The hashtag strip is gone from the player.** A clip's tags are something to
  check and edit, not to read while watching; the rail's add-tag button opens the
  sheet, and the scene's own tags are still marked there ("on scene"). The strip's
  code is intact behind `SHOW_CAPTION_TAGS`, off.

### one tag schema

- **Six sections, in this order: Ethnicity, Category, Content Format, Body, Positions & Acts, Fetish Tags.** The scene sheet, the marker sheet and the performer body-tag panel all read the same lists (`TAG_SHEET_SECTIONS`), so a tag cannot mean one thing on a clip and something else on a performer.
- **Category is the one exclusive pair.** `Solo` and `Sextape` cannot both be on; each owns a drawer (`Striptease/Toys/Shower`, `BG/GG/Group/Cuckold`). Picking a child implies its parent, switching parents clears the previous parent's children, and an orphaned child can no longer be saved — verified: Solo+Toys → switch → Sextape+GG writes exactly `Sextape` + `GG` and `Toys` never touches the scene.
- **Pagination by 8** on Positions & Acts and Fetish Tags, in popularity order rather than alphabetical: `+ 8 more` grows the row, `Show less` collapses it to 8, selections survive. Typing in the search field overrides the collapse and searches every hidden tag (found `Piledriver` while the section was showing 8).
- **The sheet opens with no network at all.** It used to fetch the whole vocabulary and 9 ethnicity thumbnails on open — 4.36 MB decoded as the modal appeared, which is what made it chug. Ethnicity is now a text pill, and ids are resolved on commit. Measured open time: 71 ms → 14 ms, images 9 → 0.
- **Taxonomy edits:** Positions & Acts loses `Gangbang`, `Group Sex`, `Threesome`, `Lesbian`, `VR`, `Webcam`; Fetish loses `Cuckold`; `Cuckhold` is created as `Cuckold`. Ethnicity is now Asian, Ebony, Latina, White, Middle Eastern, Indian (Ebony still writes `Black` + `Ebony`, and still tags the performer when she has no ethnicity yet). Body is Big Tits, Big Ass, Curvy, Petite, Fit / Athletic.

### one tag sheet

- **The four tag surfaces are one component.** `TagSheetShell` owns the backdrop, the sheet geometry (fixed `min(78vh, 620px)`), the title bar with its close button, the scrolling body and the footer slot; the callers now supply content only. Before this, body tags had no height and collapsed into a short 100%-wide strip while the tag sheet was a tall panel — same bottom-sheet family, four different shapes.
- Migrated: **Add tags** (`t`), **Add Marker** (`m`), **More Tags** (`…more`) and the performer's **Body tags**. Measured after: all three openable surfaces report the identical box — top 224, height 620, width 390 on a 390×844 viewport.
- Nothing about the behaviour moved: the tag field still closes a tag on `,`/Tab and Title-Cases it, the marker sheet still fills its name from a chip, and body tags still queue the `TagSync` job.

### bulk writes run on the server

- **Body-tag sync is a Stash job, not a browser loop.** `ops/attrSync.js` (plugin task `TagSync`, `interface: js`) applies attributes to every scene and image of a performer inside the Stash process: it keeps writing when the panel is closed, reports real progress in the queue, and can be stopped there.
- **Cost is per row, not per tag**: measured 650 ms/scene, 1 scene × 5 tags = 660 ms, 2 scenes × 5 tags = 1333 ms. The task therefore groups rows by their exact tag set and writes each row once — three tags on one scene is one write, not three.
- **Images are included** (`bulkImageUpdate`) and counted in the panel, which used to speak only about scenes.
- **Undo is exact and outlives the panel**: the plan (only the rows actually missing each tag) is kept per performer in localStorage and replayed as `mode: "remove"`. It also shows up under Ops → Reversible syncs, where it can be reversed later or from another tab.
- **`stopJob` takes `job_id` directly** — `stopJob(job_id: $id)`, not `stopJob(input: { job_id: ... })`; the wrapped form is a 422 and the Stop button never worked.
- **Embedded plugin JS gotchas**, worth remembering: args arrive as `input.Args` (capitalised, goja exposes Go fields), the returned object needs a capitalised `Output`, and `runPluginOperation` (synchronous) deadlocks on bulk writes — only `runPluginTask` is safe.

### marker compilation feeds

- **A marker-tag chip on the Markers page now plays, it no longer filters.**
  Tapping a chip opens that tag's marker feed (`#/markers/<tag>/<name>`): every
  marker carrying that primary tag, each starting at its own in point, so twenty
  clips tagged the same way become one compilation. Chips carry the marker count.
- **`Play all markers` is the same feed without the tag filter** and has its own
  route (`#/markers/all/All markers`) instead of falling back to the list page.
- **The tag filter was silently invalid**: `scene_marker_filter.tags` is a
  `HierarchicalMultiCriterionInput`, so `tags: ["1604"]` failed validation, the
  whole query errored, and the page rendered "No markers under this tag". It is
  now `tags: { value: [...], modifier: INCLUDES }` — the same feed the markers
  button on a tag row and the `#/markers/<id>` deep link use, both of which were
  broken by the same clause.

### typing tags

- **`T` tags the clip you are watching**: the sheet opens with the caret in the
  field, so the whole flow is keyboard. Comma or Tab closes the word into a pink
  chip and readies the field for the next one; Enter takes the highlighted
  suggestion, else closes the word, else writes the sheet. Backspace on an empty
  field takes the last chip back.
- **Names are title-cased as you type** ("oil" → "Oil", "tv" → "TV"), existing
  tags win their own casing, and a name the library has never seen is created on
  the spot — so "oil, outside, tv, glasses, hair," is five tags in one line.
- **Autocomplete over the real library**: 130 ms debounced `findTags`, a
  `Create "X"` row when nothing matches, and "on scene" on suggestions the clip
  already has.
- **The feed no longer advances under an open sheet** — a clip that ended while
  you were typing used to replace the scene, so the tags landed on the next clip.
- **Body tags on the performer page** (⋯ → *Body tags*): every body/ethnicity
  attribute with an `n/total` count, partial ones first. Nothing writes until you
  tick and confirm; applying adds the attribute to every scene of that performer
  *and* to the performer, and **Undo** removes exactly the tags that write added —
  it is a snapshot, not a marker tag.

### modals

- **Every dialog dims the page by 50% and nothing else.** One scrim colour
  (`rgba(0,0,0,.5)`) for the sheets, the popups, the people menu, the profile
  menu, the drawer, the picker and the stage's right-click menu — and no
  `backdrop-filter` anywhere, so the video behind a dialog no longer smears.
- **No translucent panels**: the people menu, channel menu, category popups,
  rail menu, right-click menu, drawer and picker all have a solid fill
  (`#141416`); the sheets keep their own `#101010`.

### markers on the fly

- **`M` adds a marker at the playhead** instead of toggling mute (mute stays a
  visible control in the clip panel). Right-clicking the video offers the same
  thing, and the ⋯ panel carries an *Add marker here* row for touch.
- **The Add Marker sheet is the tag sheet's shell**: in point, Marker Name,
  Prefilled Names, then the Positions & Acts and Fetish Tags chips only — a
  marker has no race or body attributes.
- **The name is the tag.** The picked or typed name becomes both the marker title
  and its primary tag, so a marker is filterable by that tag in Stash.
- **Start-only markers**: `sceneMarkerCreate` needs just `seconds`; `end_seconds`
  is optional and left empty.
- **Undo toast** for nine seconds after a marker is written.
- **The white focus box around the rail heart is gone.** Chrome paints its
  black-and-white `auto` ring on `:focus-visible`, which read as an outlined
  square over the video on a laptop or a remote.

### feed chrome

- **Hashtags are one line.** Whatever does not fit is cut and the strip ends in
  "…more", which opens a **More Tags** sheet with every tag as a chip. Pure React
  state, not a URL param, so browser Back never lands you back inside the sheet.
- **The right rail sits higher** (104 px off the bottom) so its last button clears
  the timeline and a wrapped caption on a short window.
- **The rail's action button always reads "More".** It used to relabel itself "2x"
  whenever the playback speed was not 1, which read as a speed button.
- **The profile tab bar is a fixed widget**: it sticks to the top of the pane, with
  the tile-size toggle locked to its right edge.

### profile identity stack

- **Performer tags are gone from the profile strip.** The only performer tags this
  library carries are award tags, so the row was removed outright and `tags` dropped
  from the performer query.

- **Counts line reads "526 scenes, 0 images, 283 markers"** in a larger 15.5 px face,
  one line, each count still tapping through to its tab.
- **Metadata strip under the counts**: `ethnicity | country | natural-or-fake`, then
  the performer's tags, then parenthesised site links `(X) (OnlyFans) (IG)`.
- **Links are filtered to SimpCity, X, IG, Linktree, OnlyFans and Babepedia.** imdb,
  iafd, bang.com and the rest of the catalogue URLs are dropped; one per site.
- **"View on Stash" moved off the header** into the ⋯ menu, which now sits beside the
  Highlight reel button instead of floating at the top right.

### profile header without a banner

- **The performer header is a plain identity row.** No cover art behind it: avatar on
  the left, then the name with a favourite heart beside it (one tap on, one tap off,
  replacing the old wide Favourite button), and a single counts line
  "526 scenes, 283 markers" -- one line, never two stacked stat blocks. Both counts
  still tap through to their tab. Links, tags and Highlight reel stay below.
- **The tab bar reads as labels on a wide screen**: `[ Scenes ][ Images ][ Markers ]`
  with the tile-size toggle alone on the far right as a four-pane gallery icon, the
  same control that used to hide as "Smaller icons" inside each sort dropdown.
- **Desktop tiles are 200 px wide** (were 224) and the profile page no longer caps at
  1180 px, so the grid uses the whole pane.

### no swipe-right to profile

- **Swipe right no longer opens the performer page.** The shortcut swallowed the right
  half of the screen, which is hold-to-fast-forward, so a slightly diagonal hold turned
  into a profile jump or a dead gesture. Rightward drags scrub the clip now; a leftward
  drag past ~120 px still steps the channel carousel.

### tag autocomplete in the feed builder

- **New feed → Tags is a type-to-search field.** Any tag in the library can be picked
  from a live results list (debounced 180 ms, `findTags(filter:{q})` sorted by scene
  count), with ↑/↓/Enter to pick, chips to remove and Backspace on an empty field to
  drop the last one. Escape clears the results before it closes the sheet.
- **Tags are no longer hidden behind the "Tags" feed type.** The field sits under *How
  recent* for every feed, so "For You", "Fresh", "Markers" and the rest can all be
  narrowed by tag; the AND/OR switch appears once a tag is picked. Saved feeds reload
  their chips by name (`findTag(id)`) even when the tag is outside the top 200.

### View on Stash

- A **View on Stash** pill centred at the top of every profile opens the same page in
  Stash itself in a new tab: the performer record, or — for a folder profile — the scene
  list carrying the folder's `Path includes …` filter, the same query the folder page
  runs, so the counts match. The pill is a sibling of the cover, not a child: the
  safe-for-work blur is a `filter` on the cover and would blur anything inside it.

### pull to refresh, near-ratio crop

- **Pull to refresh**: at the first clip, pulling down shows an indicator and reloading
  the feed once past ~120 px; anywhere else a pull down still steps back a clip.
- **Portrait clips fill the screen too**, 9:16 included: any clip whose framing would
  cost no more than 20 % of the picture per edge is scaled to cover, so the bars go. Once
  the crop would eat more than that (4:3, 5:4) it letterboxes as before. Double tap flips
  between the fill and the 100 % fit.
- **Auto-crop is a setting**: Settings → Feed → *Auto-crop to fill*, on by default. It
  applies to every clip regardless of what you pinched on another one.
- Fixed a framing bug where every other clip came up uncropped: a prewarmed clip fires
  `canplay` before it becomes active, so the reset on clip change was the last word.

### quick menu, autoscroll

- Quick menu, in the order it is used: **Mark for Delete** (the old flag, now named
  plainly), **Speed** centred with 0.5x / 1x / 2x, **Clear Display**, **Auto-Scroll**,
  **Close**.
- **Clear Display** strips every overlay for that clip — top bar, rail, bottom tab bar,
  caption, badges, the big pause icon — and taps no longer bring them back. Gestures keep
  working: the timeline is invisible but still grabbable, and it fades in while you scrub.
  The next clip restores the display, and the row turns into **Restore Display** so the
  menu is never a dead end. The quick menu is 30 % wider now that its rows carry words.
- **Auto-Scroll** advances by itself 15 s into a clip, and opens each clip past the intro:
  70 % of the time a quarter to a half in, 30 % of the time in the last third. It holds
  while the clip is paused or a menu/sheet is open, and a clip that ends first just
  advances. The switch is remembered in `localStorage` (`stashTok.autoScroll`).

### desktop shell, discover, favourites, thumbnails

Desktop mode and the browsing surfaces, plus the fixes found while profiling them.

### A refresh no longer comes up zoomed

- The portrait crop step was remembered in `localStorage` and re-applied on load, so a
  refresh with the last step on "fill height" reopened the feed at ~3.6x with the HUD
  already gone: a giant cropped frame and no visible control. Only the un-zoomed step
  ("full frame") is restored now; anything else starts from the default middle-half crop.
- A single tap on **any** zoomed frame — crop step or pinch — now opens it to the full
  frame and shows the "Full frame" badge, instead of being swallowed by the play/pause
  tap. With the HUD hidden three seconds into playback, a zoomed frame must never be a
  dead end.
- The document scroll lock used `stk-lock`, the same class as the PIN pad overlay, so
  `html` inherited the pad's `display:flex; position:absolute; background:#000`
  centering for the whole session. Renamed to `stk-noscroll`.

### Keep the screen awake

- The phone used to sleep mid-clip. The old code asked for a wake lock once, on mount —
  which does nothing on the LAN, because `navigator.wakeLock` exists only in a secure
  context and Stash is served over plain `http://`. It now also runs a 2x2 px silent
  looping clip as a blob URL (Stash's CSP is `media-src blob: 'self'`, so a `data:` video
  would be refused), requested on the next user gesture and re-requested after every hide,
  focus or system release. The clip runs even when the lock resolves: in low power mode
  and in a home-screen web app before iOS 18.4 the OS ignores the lock while still
  answering yes. It is held only while a clip is playing, and dropped when the feed closes.

### Portrait auto-crop

- A 16:9 (or wider) clip on a portrait screen is framed on the middle half: a quarter of
  the width is cut from each side, so the subject fills more of the phone without losing
  the middle. Portrait clips and landscape screens are untouched.
- Double-tap steps the framing: auto-crop → full frame (no crop) → fill the device
  height → auto-crop. A pinch still zooms freely; the next tap returns to the step the
  cycle is on. The step is remembered in `localStorage` (`stashTok.crop`).
- A single tap now pauses after a 300 ms wait, so a double tap can win. A second tap
  inside 500 ms counts as a double tap: if the first tap already paused the clip it is
  resumed, and the framing steps instead of the clip pausing. Resuming a paused clip
  stays immediate, because a delayed `play()` is refused as "not a user gesture".
- While the crop is on, a drag is still a swipe (up/down) or a scrub (sideways) — only a
  pinch hands the gesture over to panning.
- Long-press, then drag, grabs the frame and moves it under one finger — the pan that
  used to need two. It only engages when the picture is larger than its box (auto-crop or
  a pinch) and cancels the quick menu / speed hold, which need a still finger anyway.

### Desktop performance

- Four simultaneous video streams were what stuttered a big desktop pane: only the card
  actually on screen keeps a decoding stream now, the others release theirs.
- The active video is promoted to its own compositor layer, so the rounded card clip is
  applied on the GPU instead of re-rasterising every frame. Corners are unchanged.
- Offscreen cards use `content-visibility`, and the Discover grid renders 60 cards and
  grows on scroll instead of mounting 200 at once.
- The scrub bar repaints once per frame instead of on every `timeupdate`.
- The page itself no longer zooms: pinch belongs to the video only, and a stored Safari
  pinch-zoom is nudged back on load.

### Thumbnails

- Grid and strip photos are real `<img loading="lazy" decoding="async">` elements
  instead of CSS `background-image`, so offscreen cards are never requested. On
  Discover: 100 cards in the DOM, 57 fetched (previously every card loaded up front).
- New `thumbBase` setting plus a companion resize service (see
  `tools/thumbs-service/`), because Stash cannot resize screenshots or performer images
  on the fly. A 320 px JPEG averages ~12.5 KB against ~67 KB for the original, and the
  service caches on disk. If it is down or has no image, the `<img>` falls back to
  Stash's original URL.

### Screens

- Discover is a dashboard, after stashy: a stats strip (scenes, performers, studios,
  galleries) and a horizontal row per sort - scenes last played, recently added, most
  viewed and random; performers new, top and highest rated; galleries new and updated.
  Empty rows are not rendered, so a library without galleries shows no gallery rows.
  Scene cards open the feed on that clip, performer cards open the profile, gallery
  cards open Stash's gallery page.
- Discover replaces Performers: creator search, circles of creators you follow, a strip
  of random performers and one of your most-used tags.
- Favourites is a gallery of hearted scenes with the folders-style middle picker for
  sort (recent/oldest/name/size/duration). Sequential, no longer reshuffled on every tap.
- Folders is a file-manager layout: circular back, centred title, search, sort bar, blue
  folder rows with subtitle and dividers.
- Bottom nav defaults to Feed / Performers / Favorites / Folders / Settings.

### Feed

- Top-middle "For You" dropdown carries the feed order: New (recently added) and Random,
  with room for more.
- Quick tagging from the rail: a `+` beside the tag icon opens search and recent tags,
  and the performer icon is gone from the right side.
- PIN: four digits accept themselves, no confirm key. The page unlocks on the last one.
- Overlays share one dialog contract: Esc closes, Tab stays inside, focus returns to the
  trigger.

### Fixes

- Stash renders the settings panel from its own settings page with no props; every field
  now has a default, so the tab no longer dies with *Something went wrong*.
- Screen wake lock while the feed is open, re-acquired when the tab becomes visible
  again, released on unmount.
- Community plugins that declare a duplicate top-level identifier no longer take the
  page down; see `docs/community-plugin-collisions.md`.

## 0.1.0

First public shape.

- Full-screen vertical feed for scenes and markers, 9:16 letterboxing with a blurred backdrop.
- Autoplay, swipe next/previous, hold-to-fast-forward, hold-to-rewind, pinch zoom (video only), tap pause, double-tap heart.
- Marker ticks and labels on the scrub bar.
- Feed picker in the top pill: For You (random), Favorites, Markers, saved custom feeds, and a builder for tag / performer / fresh / shorts / vertical / saved-filter feeds.
- Bottom nav: Home, Performers, Favorites, Tags, Settings.
- Performer profiles with cover, avatar, follow (Stash favourite), stats and a 3-column grid; folder profiles for performers that only exist as a directory.
- Username = Stash performer, else performer folder below the library root, else an @handle from the filename.
- Follow Stash's `rating100` for hearts, so ratings stay visible in Stash and other clients.
- Skips scenes whose files are missing, with a \"files missing from disk\" state after repeated failures.