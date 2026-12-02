/* The app expects Stash's PluginApi. On this page we supply the same shape and
   mount the registered route ourselves; authentication is simply the Stash
   session cookie the browser already has for this origin. */
(function () {
  "use strict";
  var routes = {};
  window.__stkBase = window.location.pathname.replace(/\/+$/, "");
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
