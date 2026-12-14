/* StashTok TagSync — the server-side half of bulk tagging.
 *
 * Runs INSIDE the Stash process as a plugin task, so the work survives the
 * browser being closed, and Stash's own job queue gives it progress and a Stop.
 *
 * Cost model that shapes this file: a bulk update costs ~650 ms PER ROW, and
 * tags ride along free. So a scene missing three tags is written ONCE with all
 * three, never three times. The caller sends per-tag id lists; this groups rows
 * by their exact tag set, so the number of writes is the number of distinct
 * (row -> tagset) pairs rather than the number of tags.
 *
 * Input (args_map — every value arrives as a string):
 *   mode        "add" | "remove"                          (default add)
 *   performerId optional; on add the performer carries the tags too
 *   entries     JSON [{ tagId, name, scenes: [ids], images: [ids] }]
 *               The caller computes these — it already holds the library state —
 *               which is also what makes undo exact: replay the same payload
 *               with mode "remove".
 *   chunk       rows per mutation (default 100)
 */
(function () {
  /* goja exposes the Go struct without json tags, so fields arrive capitalised */
  var args = (input && (input.Args || input.args)) || {};

  /* one exec script serves every task in the manifest, so the task
     names its own work instead of relying on a second entry point */
  if (String(args.task || "") === "folders") return folderPerformers(args);


  function out(text) {
    var s = String(text);
    return { output: s, Output: s };
  }

  function fail(message) {
    var s = String(message);
    return { error: s, Error: s };
  }

  function gqlData(query, variables) {
    var res = gql.Do(query, variables || {});
    if (res && res.errors && res.errors.length) {
      throw new Error(res.errors[0].message || "graphql error");
    }
    return (res && res.data) || res || {};
  }

  function parseJson(raw, fallback) {
    if (!raw) return fallback;
    if (Object.prototype.toString.call(raw) === "[object Array]") return raw;
    try {
      var parsed = JSON.parse(String(raw));
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  function strings(list) {
    var acc = [];
    if (!list) return acc;
    for (var i = 0; i < list.length; i += 1) {
      var v = String(list[i]).trim();
      if (v) acc.push(v);
    }
    return acc;
  }

  /* rows grouped by the exact set of tags they need, so every row is written
     once no matter how many tags it carries */
  function groupByTagSet(entries, key) {
    var byRow = {};
    var order = [];
    for (var e = 0; e < entries.length; e += 1) {
      var tagId = String(entries[e].tagId);
      var ids = strings(entries[e][key]);
      for (var i = 0; i < ids.length; i += 1) {
        var row = ids[i];
        if (!byRow[row]) {
          byRow[row] = [];
          order.push(row);
        }
        if (byRow[row].indexOf(tagId) < 0) byRow[row].push(tagId);
      }
    }
    var groups = {};
    var grouped = [];
    for (var r = 0; r < order.length; r += 1) {
      var row2 = order[r];
      var sig = byRow[row2].slice().sort().join(",");
      if (!groups[sig]) {
        groups[sig] = { tagIds: byRow[row2].slice().sort(), ids: [] };
        grouped.push(groups[sig]);
      }
      groups[sig].ids.push(row2);
    }
    return grouped;
  }

  function writeRows(kind, ids, tagIds, mode) {
    var verb = mode === "remove" ? "REMOVE" : "ADD";
    var query =
      kind === "images"
        ? 'mutation($ids: [ID!]!, $tags: [ID!]!) { bulkImageUpdate(input: { ids: $ids, tag_ids: { ids: $tags, mode: ' + verb + ' } }) { id } }'
        : 'mutation($ids: [ID!]!, $tags: [ID!]!) { bulkSceneUpdate(input: { ids: $ids, tag_ids: { ids: $tags, mode: ' + verb + ' } }) { id } }';
    return gqlData(query, { ids: ids, tags: tagIds });
  }

  function main() {
    var mode = String(args.mode || "add").toLowerCase() === "remove" ? "remove" : "add";
    /* five rows a write, not a hundred: the cost is dominated by the rows, not
       the round-trip, so finer chunks barely change the total but give the
       panel — and the time-left estimate built from its steps — a reading every
       few seconds instead of once a minute. */
    var chunk = Math.max(1, Math.min(200, Number(args.chunk) || 5));
    var performerId = args.performerId ? String(args.performerId) : "";
    var entries = parseJson(args.entries, []);
    if (!entries || !entries.length) return fail("entries is required (per-tag id lists)");

    var sceneGroups = groupByTagSet(entries, "scenes");
    var imageGroups = groupByTagSet(entries, "images");
    var sceneRows = 0;
    var imageRows = 0;
    for (var g = 0; g < sceneGroups.length; g += 1) sceneRows += sceneGroups[g].ids.length;
    for (var h = 0; h < imageGroups.length; h += 1) imageRows += imageGroups[h].ids.length;
    var totalRows = sceneRows + imageRows;

    log.Info("StashTok: " + mode + " " + entries.length + " tag(s) over " + sceneRows +
      " scenes and " + imageRows + " images (~" + Math.round(totalRows * 0.65) + "s)");

    if (!totalRows && !performerId) return out("StashTok: nothing to do");

    /* the performer carries the attribute too: that is the point of the sync,
       and undo has to take it back off her as well */
    if (performerId) {
      var performerTags = [];
      for (var p = 0; p < entries.length; p += 1) {
        var tid = String(entries[p].tagId);
        if (performerTags.indexOf(tid) < 0) performerTags.push(tid);
      }
      if (performerTags.length) {
        gqlData(
          'mutation($id: ID!, $tags: [ID!]!, $mode: BulkUpdateIdMode!) {' +
            ' bulkPerformerUpdate(input: { ids: [$id], tag_ids: { ids: $tags, mode: $mode } }) { id } }',
          { id: performerId, tags: performerTags, mode: mode === "remove" ? "REMOVE" : "ADD" }
        );
      }
    }

    var done = 0;
    if (!totalRows) { log.Progress(1); return out("StashTok: performer tags updated, no rows to write"); }

    for (var s = 0; s < sceneGroups.length; s += 1) {
      var sg = sceneGroups[s];
      for (var sc = 0; sc < sg.ids.length; sc += chunk) {
        /* report BEFORE the write: the bar moves when the work starts, not a
           silent minute later. The values are clamped below 1 so the job only
           reads complete once the last write has returned. */
        log.Progress(Math.min(0.99, done / totalRows));
        writeRows("scenes", sg.ids.slice(sc, sc + chunk), sg.tagIds, mode);
        done += Math.min(chunk, sg.ids.length - sc);
      }
    }

    for (var im = 0; im < imageGroups.length; im += 1) {
      var ig = imageGroups[im];
      for (var ic = 0; ic < ig.ids.length; ic += chunk) {
        log.Progress(Math.min(0.99, done / totalRows));
        writeRows("images", ig.ids.slice(ic, ic + chunk), ig.tagIds, mode);
        done += Math.min(chunk, ig.ids.length - ic);
      }
    }

    log.Progress(1);
    return out("StashTok: " + mode + " complete — " + sceneRows + " scenes, " + imageRows +
      " images in " + (sceneGroups.length + imageGroups.length) + " write groups");
  }

  /* ---- FolderPerformers task ----------------------------------------
     Lives in the same script as TagSync because Stash's manifest only
     has a plugin-level `exec`: the task picks its work from args.task. */
  function folderPerformers(args) {
    /* Which entity a folder names. People organise a library in one of a few
       shapes, so this is a setting, not a guess:
         performer          /name/...              (a creator dump, like OnlyFans)
         studio             /studio/...            (site rips, series under it)
         studio-performer   /studio/performer/...  (smaller libraries, mixed)
       The first segment below the folder you pick is the first name. */
    var entity = String(args.entity || "performer").toLowerCase();
    if (["studio", "studio-performer", "movie"].indexOf(entity) < 0) entity = "performer";

    /* folders that are just a wrapper around other folders (a season, a
       VIDEO_TS, a "vol 1"): they do not name anything themselves, so the name
       is read from below them instead */
    var containers = {};
    try {
      var rawContainers = JSON.parse(String(args.containers || "[]"));
      for (var ci = 0; ci < rawContainers.length; ci += 1) containers[String(rawContainers[ci])] = 1;
    } catch (e) { containers = {}; }

    function out(text) {
      var v = String(text);
      return { output: v, Output: v };
    }

    function fail(message) {
      var v = String(message);
      return { error: v, Error: v };
    }

    function gqlData(query, variables) {
      var res = gql.Do(query, variables || {});
      if (res && res.errors && res.errors.length) {
        throw new Error(res.errors[0].message || "graphql error");
      }
      return (res && res.data) || res || {};
    }

    function norm(path) {
      return String(path || "").replace(/\/+$/, "");
    }

    /* a folder named "videos" is a place clips live, not a person. Picking one
       level too deep would otherwise invent performers for every structural
       directory in the library, so those names are refused outright. */
    var STRUCTURAL = {
      videos: 1, video: 1, images: 1, image: 1, photos: 1, photo: 1, pics: 1,
      media: 1, content: 1, mega: 1, mass: 1, main: 1, other: 1, misc: 1,
      dm: 1, dms: 1, posts: 1, files: 1, clips: 1, raw: 1, o: 1, new: 1,
    };

    function junkName(name) {
      return !name || STRUCTURAL[name.toLowerCase()] === 1 ||
        name.indexOf("\u2044") > -1 || name.charAt(0) === "<" ||
        name.charAt(0) === "." || /^@eaDir/i.test(name);
    }

    /* name -> id, normalised (letters+digits only). "Wet Cream" and /wetcream
       are the same person; without this every run would mint duplicates. */
    var index = { performer: null, studio: null, group: null };

    function keyOf(name) {
      return String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    }

    function loadPerfIndex() {
      if (index.performer) return index.performer;
      index.performer = {};
      for (var page = 1; page <= 100; page += 1) {
        var data = gqlData(
          'query($page: Int!) { findPerformers(filter: { per_page: 1000, page: $page }) { performers { id name alias_list } } }',
          { page: page }
        );
        var rows = (data.findPerformers && data.findPerformers.performers) || [];
        for (var i = 0; i < rows.length; i += 1) {
          var keys = [keyOf(rows[i].name)];
          var al = rows[i].alias_list || [];
          for (var a = 0; a < al.length; a += 1) keys.push(keyOf(al[a]));
          for (var k = 0; k < keys.length; k += 1) {
            if (keys[k] && !index.performer[keys[k]]) index.performer[keys[k]] = String(rows[i].id);
          }
        }
        if (rows.length < 1000) break;
      }
      return index.performer;
    }

    function loadGroupIndex() {
      if (index.group) return index.group;
      index.group = {};
      for (var page = 1; page <= 100; page += 1) {
        var data = gqlData(
          'query($page: Int!) { findGroups(filter: { per_page: 1000, page: $page }) { groups { id name aliases } } }',
          { page: page }
        );
        var rows = (data.findGroups && data.findGroups.groups) || [];
        for (var i = 0; i < rows.length; i += 1) {
          var keys = [keyOf(rows[i].name)];
          var al = rows[i].aliases || [];
          for (var a = 0; a < al.length; a += 1) keys.push(keyOf(al[a]));
          for (var k = 0; k < keys.length; k += 1) {
            if (keys[k] && !index.group[keys[k]]) index.group[keys[k]] = String(rows[i].id);
          }
        }
        if (rows.length < 1000) break;
      }
      return index.group;
    }

    function loadStudioIndex() {
      if (index.studio) return index.studio;
      index.studio = {};
      for (var page = 1; page <= 100; page += 1) {
        var data = gqlData(
          'query($page: Int!) { findStudios(filter: { per_page: 1000, page: $page }) { studios { id name aliases } } }',
          { page: page }
        );
        var rows = (data.findStudios && data.findStudios.studios) || [];
        for (var i = 0; i < rows.length; i += 1) {
          var keys = [keyOf(rows[i].name)];
          var al = rows[i].aliases || [];
          for (var a = 0; a < al.length; a += 1) keys.push(keyOf(al[a]));
          for (var k = 0; k < keys.length; k += 1) {
            if (keys[k] && !index.studio[keys[k]]) index.studio[keys[k]] = String(rows[i].id);
          }
        }
        if (rows.length < 1000) break;
      }
      return index.studio;
    }

    function resolve(kind, name) {
      var key = keyOf(name);
      var map = kind === "studio" ? loadStudioIndex() : kind === "movie" ? loadGroupIndex() : loadPerfIndex();
      if (map[key]) return map[key];

      /* one server-side try before inventing somebody: the row may have been
         created while this run was walking */
      var probe = gqlData(
        kind === "studio"
          ? 'query($q: String) { findStudios(filter: { per_page: 25, q: $q }) { studios { id name } } }'
          : kind === "movie"
          ? 'query($q: String) { findGroups(filter: { per_page: 25, q: $q }) { groups { id name } } }'
          : 'query($q: String) { findPerformers(filter: { per_page: 25, q: $q }) { performers { id name } } }',
        { q: name }
      );
      var rows = kind === "studio"
        ? (probe.findStudios && probe.findStudios.studios) || []
        : kind === "movie"
        ? (probe.findGroups && probe.findGroups.groups) || []
        : (probe.findPerformers && probe.findPerformers.performers) || [];
      for (var i = 0; i < rows.length; i += 1) {
        if (keyOf(rows[i].name) === key) {
          map[key] = String(rows[i].id);
          return map[key];
        }
      }

      var made = gqlData(
        kind === "studio"
          ? 'mutation($n: String!) { studioCreate(input: { name: $n }) { id name } }'
          : kind === "movie"
          ? 'mutation($n: String!) { groupCreate(input: { name: $n }) { id name } }'
          : 'mutation($n: String!) { performerCreate(input: { name: $n }) { id name } }',
        { n: name }
      );
      var created = kind === "studio" ? made.studioCreate : kind === "movie" ? made.groupCreate : made.performerCreate;
      var id = String((created || {}).id || "");
      if (!id) throw new Error("could not resolve " + kind + " " + name);
      log.Info("StashTok: created " + kind + " " + name + " (" + id + ")");
      map[key] = id;
      return id;
    }

    function write(ids, kind, id) {
      var query = kind === "studio"
        ? 'mutation($ids: [ID!]!, $v: ID!) { bulkSceneUpdate(input: { ids: $ids, studio_id: $v }) { id } }'
        : kind === "movie"
        ? 'mutation($ids: [ID!]!, $v: [ID!]!) { bulkSceneUpdate(input: { ids: $ids, group_ids: { ids: $v, mode: ADD } }) { id } }'
        : 'mutation($ids: [ID!]!, $v: [ID!]!) { bulkSceneUpdate(input: { ids: $ids, performer_ids: { ids: $v, mode: ADD } }) { id } }';
      var vars = kind === "studio" ? { ids: ids, v: id } : { ids: ids, v: [id] };
      gqlData(query, vars);
    }

    function main() {
      var root = norm(args.root);
      if (!root) return fail("root is required (the folder to read names from)");
      var mode = String(args.mode || "fill").toLowerCase() === "add" ? "add" : "fill";
      var chunk = Math.max(1, Math.min(500, Number(args.chunk) || 100));
      var dry = String(args.dry || "") === "1";
      var maxPages = Math.max(0, Number(args.maxPages) || 0);
      var only = String(args.only || "").split(",").map(function (n) {
        return n.trim().toLowerCase();
      }).filter(function (n) { return !!n; });

      var perPage = 500;
      var total = 0;
      var seen = 0;
      var tally = { rows: 0, names: {}, skipped: 0, skippedTaken: 0, skippedStructural: 0 };

      log.Info("StashTok: attributing " + entity + " from folders under " + root + " (" + mode + ")" +
        (only.length ? " — only " + only.join(",") : ""));

      /* the name of a clip: the first folder below the scope that is not a
         wrapper. A "Season 1" or "VIDEO_TS" folder is walked through, so both
         a one-folder-per-title shelf and a shelf with a few grouped folders
         land on the same rule. */
      function namesBelow(scope, parts) {
        var acc = scope;
        var out = [];
        for (var i = 0; i < parts.length - 1; i += 1) {
          acc += "/" + parts[i];
          if (containers[acc]) continue;
          if (junkName(parts[i])) continue;
          out.push(parts[i]);
        }
        return out;
      }

      function takeScenes(scenes, scope, forcedName) {
        var groups = {};
        for (var s = 0; s < scenes.length; s += 1) {
          var scene = scenes[s];
          seen += 1;
          var path = String(((scene.files || [])[0] || {}).path || "");
          var prefix = scope + "/";
          if (path.indexOf(prefix) !== 0) {
            tally.skipped += 1;
            continue;
          }
          var parts = path.slice(prefix.length).split("/");
          if (parts.length < 2 && !forcedName) {
            tally.skipped += 1;
            continue;
          }
          var names = forcedName ? [forcedName].concat(namesBelow(scope, parts)) : namesBelow(scope, parts);
          if (!names.length) {
            tally.skippedStructural += 1;
            continue;
          }
          var targets = [];
          if (entity === "performer") {
            targets.push(["performer", names[0]]);
          } else if (entity === "studio") {
            targets.push(["studio", names[0]]);
          } else if (entity === "movie") {
            targets.push(["movie", names[0]]);
          } else if (entity === "studio-performer") {
            targets.push(["studio", names[0]]);
            if (names[1]) targets.push(["performer", names[1]]);
          }
          if (!targets.length) {
            tally.skippedStructural += 1;
            continue;
          }
          var taken = entity === "studio"
            ? (scene.studio && scene.studio.id ? true : false)
            : entity === "movie"
            ? (scene.groups || []).length > 0
            : (scene.performers || []).length > 0;
          if (taken && mode !== "add") {
            tally.skippedTaken += 1;
            continue;
          }
          if (dry) {
            tally.rows += 1;
            for (var t = 0; t < targets.length; t += 1) {
              var label = targets[t][0] + ":" + targets[t][1];
              tally.names[label] = (tally.names[label] || 0) + 1;
            }
            continue;
          }
          for (var v = 0; v < targets.length; v += 1) {
            var kind = targets[v][0];
            var id = resolve(kind, targets[v][1]);
            var key = kind + ":" + id;
            if (!groups[key]) groups[key] = { kind: kind, id: id, ids: [] };
            groups[key].ids.push(String(scene.id));
          }
        }
        return groups;
      }

      function flush(groups) {
        var keys = Object.keys(groups);
        for (var g = 0; g < keys.length; g += 1) {
          var group = groups[keys[g]];
          for (var i = 0; i < group.ids.length; i += chunk) {
            var slice = group.ids.slice(i, i + chunk);
            write(slice, group.kind, group.id);
            tally.rows += slice.length;
          }
        }
      }

      function walk(scopePath, forcedName) {
        var scope = scopePath;
        var page = 1;
        var counted = 0;
        for (;;) {
          var data = gqlData(
            'query($root: String!, $page: Int!) { findScenes(scene_filter: { path: { value: $root, modifier: INCLUDES } }, filter: { per_page: 500, page: $page, sort: "path", direction: ASC }) { count scenes { id performers { id } studio { id } groups { group { id } } files { path } } } }',
            { root: scopePath, page: page }
          );
          var block = data.findScenes || {};
          var scenes = block.scenes || [];
          if (!counted) {
            counted = Number(block.count) || 0;
            total += counted;
          }
          if (!scenes.length) break;

          var groups = takeScenes(scenes, scope, forcedName);
          if (!dry) flush(groups);
          log.Progress(total ? Math.min(0.99, seen / total) : 0.5);

          if (scenes.length < perPage) break;
          if (maxPages && page >= maxPages) break;
          page += 1;
        }
      }

      if (only.length) {
        var wanted = {};
        for (var o = 0; o < only.length; o += 1) wanted[only[o]] = true;
        for (var w in wanted) walk(root + "/" + w, w);
      } else {
        walk(root);
      }

      var names = Object.keys(tally.names).sort(function (a, b) {
        return tally.names[b] - tally.names[a];
      });
      for (var lineAt = 0; lineAt < names.length; lineAt += 8) {
        var bits = [];
        for (var ln = lineAt; ln < Math.min(names.length, lineAt + 8); ln += 1) {
          bits.push(names[ln] + "(" + tally.names[names[ln]] + ")");
        }
        log.Info("StashTok: " + (dry ? "DRY " : "") + bits.join(", "));
      }

      log.Progress(1);
      return out(
        "StashTok: " + (dry ? "DRY RUN — " : "") + tally.rows + " scenes, " +
        names.length + (entity === "studio" ? " studios" : entity === "movie" ? " movies" : " performers") + " (" + seen +
        " scanned, " + tally.skippedTaken + " already set, " +
        tally.skippedStructural + " structural folders, " + tally.skipped + " loose in the root)"
      );
    }

    return main();
  }

  return main();
})();
