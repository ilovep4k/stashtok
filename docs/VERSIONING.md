# Versioning

`MAJOR.MINOR.PATCH` in `plugins/stashtok/stashtok.yml` — that line is the single
source of truth. `tools/build.py` copies it into `index.yml`, and the release
workflow refuses to publish a tag that disagrees with it.

We are in alpha, so the leading number is `0`. The other two carry all the
meaning:

- **PATCH (`0.2.0` → `0.2.1`)** — every build that ships. Bug fixes, copy,
  styling, small features, a new setting. Increment it once per release; a run
  of local commits becomes one patch release.
- **MINOR (`0.2.x` → `0.3.0`)** — a major feature or a change to how the app
  works that a user would have to relearn: routing, the feed model, the plugin
  layout, storage formats, anything a saved feed or an installed copy would
  notice. PATCH resets to `0` when MINOR moves.
- **MAJOR** — stays `1` until we are willing to call it stable, at which point
  the same rules continue from `1.0.0`.

Patch numbers have no ceiling. `0.2.37` is a valid release; do not roll into
`0.3.0` just because the number got high — only a breaking or major change
earns that.

## Cutting a release

```sh
# 1. bump the patch (or minor) in plugins/stashtok/stashtok.yml
# 2. add a "## <version> - <date>" section at the top of CHANGELOG.md
python3 tools/build-page.py      # regenerate plugins/stashtok/app/ from source
python3 tools/build.py           # rewrite dist/stashTok.zip + index.yml
git add -A && git commit -m "Release 0.2.1"
git push origin HEAD
git tag v0.2.1 && git push origin v0.2.1
```

Pushing the tag runs `.github/workflows/release.yml`: it rebuilds the zip,
refuses the tag if the manifest disagrees, publishes `index.yml` + the zip to
the `gh-pages` branch (the Stash plugin source URL) and attaches the zip to the
GitHub release.

## Working locally

Commits cost nothing and push nothing to users. Work freely on
`experiment/*` branches, commit in small units, push the branch whenever you
want it backed up, and only bump the version when you decide a batch is worth
shipping. That is the `0.2.0` → `0.2.1` gap: any number of commits, one patch
bump.

Two details that bite:

- The manifest version must equal the tag (`v0.2.1` ↔ `version: 0.2.1`) or CI
  fails on purpose.
- The release tag should be cut on a commit that is on `main`. Merge or
  fast-forward first, then tag, or the release points at a branch nobody can
  find.