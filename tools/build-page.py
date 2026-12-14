#!/usr/bin/env python3
"""Build the plugin's own standalone page into plugins/stashTok/assets/app/.

Stash serves a plugin's `assets/` directory as static files on its own origin, so
this page is a real document — not a route inside Stash's SPA — and it inherits
the browser's Stash session cookie. No proxy, no key, no shell.

    python3 tools/build-page.py
"""
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLUGIN = ROOT / "plugins" / "stashtok"
OUT = PLUGIN / "app"  # served at /plugin/stashTok/assets/app/
VENDOR = ROOT / "standalone" / "vendor"

INDEX = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <script>
      /* Relative asset URLs resolve against the directory only when the path ends
         in a slash. The router rewrites its own address as …/app?stats=1#/…, and a
         reload of that form 404s every script, leaving the boot text on a black
         page. Put the slash back before anything is fetched. */
      (function () {
        try {
          var p = location.pathname;
          if (/\\/$/.test(p) || /\\.[a-z0-9]+$/i.test(p)) return;
          location.replace(p + "/" + location.search + location.hash);
        } catch (e) { /* a browser that refuses it keeps the address */ }
      })();
    </script>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#000000" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <title>StashTok</title>
    <link rel="preload" as="style" href="stashTok.css?v={version}" />
    <link rel="stylesheet" href="stashTok.css?v={version}" />
    <link rel="preload" as="script" href="stashTok.js?v={version}" />
    <style>
      html, body { margin: 0; padding: 0; background: #000; color: #fff; overflow: hidden; }
      #root { height: 100dvh; }
      #boot { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
              font: 14px -apple-system, system-ui, sans-serif; color: #777; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <div id="boot">StashTok</div>
    <script src="react.js"></script>
    <script src="react-dom.js"></script>
    <script src="shim.js"></script>
    <script src="icons.js"></script>
    <script src="gifenc.js"></script>
    <script src="stashTok.js?v={version}"></script>
    <script>window.__stkBoot && window.__stkBoot();</script>
  </body>
</html>
"""

SHIM = """/* The app expects Stash's PluginApi. On this page we supply the same shape and
   mount the registered route ourselves; authentication is simply the Stash
   session cookie the browser already has for this origin. */
(function () {
  "use strict";
  var routes = {};
  window.__stkBase = window.location.pathname.replace(/\\/+$/, "");
  window.PluginApi = {
    React: window.React,
    ReactDOM: window.ReactDOM,
    libraries: { ReactRouterDOM: {}, Bootstrap: {} },
    register: {
      route: function (path, component) { routes[path] = component; },
      component: function () {},
      patch: function () {},
    },
    patch: { before: function () {}, after: function () {} },
    utils: { loadPlugins: function () {} },
  };

  function mount() {
    var Page = routes["/stashtok"] || routes["/stash-tok"];
    var boot = document.getElementById("boot");
    if (boot) boot.remove();
    if (!Page) {
      document.getElementById("root").innerHTML =
        '<pre style="color:#f66;font:14px monospace;padding:20px">no route registered</pre>';
      return;
    }
    if (!window.location.hash) window.location.hash = "#/";
    window.ReactDOM.createRoot(document.getElementById("root")).render(
      window.React.createElement(Page)
    );
  }

  window.__stkBoot = function () {
    /* Probe with the session cookie: a 401 here means Stash would redirect us to
       its login page, so send the user there and come back. */
    fetch("/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "{ version { version } }" }),
      credentials: "same-origin",
    })
      .then(function (res) { return res.ok ? mount() : redirect(); })
      .catch(redirect);
  };

  function redirect() {
    window.location.href = "/login?returnURL=" + encodeURIComponent(window.location.pathname);
  }
})();
"""


def main():
    if not (PLUGIN / "stashTok.js").exists():
        sys.exit("missing %s" % (PLUGIN / "stashTok.js"))
    OUT.mkdir(parents=True, exist_ok=True)
    for name in ("stashTok.js", "stashTok.css", "icons.js", "gifenc.js"):
        shutil.copy2(PLUGIN / name, OUT / name)
    version = "0"
    for line in (PLUGIN / "stashtok.yml").read_text().splitlines():
        if line.startswith("version:"):
            version = line.split(":", 1)[1].strip()
    # the plugin bodies carry no cache-buster of their own, so the page stamps
    # the manifest version onto its own asset URLs
    (OUT / "index.html").write_text(INDEX.replace("{version}", version))
    (OUT / "shim.js").write_text(SHIM)
    for name in ("react.js", "react-dom.js"):
        source = VENDOR / name
        if not source.exists():
            sys.exit("missing vendor file %s -- run: npm? see standalone/vendor" % source)
        shutil.copy2(source, OUT / name)
    files = sorted(p.name for p in OUT.iterdir())
    total = sum(p.stat().st_size for p in OUT.iterdir())
    print("built %s (%d files, %.0f KB): %s" % (OUT, len(files), total / 1024, ", ".join(files)))


if __name__ == "__main__":
    main()
