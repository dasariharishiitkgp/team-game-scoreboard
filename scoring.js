/* Scoring rules only: no page code, so it can be tested in Node.
   Every score is an entry in a log. Totals are worked out from the log,
   which means undo is just "drop the last entry". */
(function (root, api) {
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Scoring = api;
})(typeof self !== "undefined" ? self : this, (function () {
  "use strict";
  var MAX_TEAMS = 10, MAX_ACTIONS = 9;

  function isText(v) { return typeof v === "string" && v.trim() !== ""; }

  /* Returns a list of problems. An empty list means the game is valid. */
  function validate(game) {
    var bad = [];
    if (!game || typeof game !== "object" || Array.isArray(game)) return ["The game must be an object."];
    if (!isText(game.name)) bad.push("The game needs a name.");
    if (!Array.isArray(game.teams) || game.teams.length < 2 || game.teams.length > MAX_TEAMS || !game.teams.every(isText))
      bad.push("Add 2 to " + MAX_TEAMS + " team names.");
    if (!Array.isArray(game.rounds) || !game.rounds.length) return bad.concat("Add at least one round.");
    game.rounds.forEach(function (r, i) {
      var at = "Round " + (i + 1) + ": ";
      if (!r || typeof r !== "object") { bad.push(at + "must be an object."); return; }
      if (!isText(r.name)) bad.push(at + "needs a name.");
      if (!Number.isInteger(r.seconds) || r.seconds < 1) bad.push(at + "seconds must be a whole number above 0.");
      if (r.type === "hits") {
        if (!Array.isArray(r.actions) || !r.actions.length || r.actions.length > MAX_ACTIONS ||
            !r.actions.every(function (a) { return a && isText(a.label) && Number.isFinite(a.points); }))
          bad.push(at + "needs 1 to " + MAX_ACTIONS + " actions, each with a label and points.");
      } else if (r.type === "places") {
        if (!Number.isInteger(r.heats) || r.heats < 1 || r.heats > 20) bad.push(at + "heats must be 1 to 20.");
        if (!Array.isArray(r.points) || !r.points.length || r.points.length > 5 || !r.points.every(Number.isFinite))
          bad.push(at + "points must list 1 to 5 numbers, first place first.");
      } else if (r.type !== "timer") bad.push(at + "type must be hits, places or timer.");
    });
    return bad;
  }

  /* Who holds each place in one heat: { placeIndex: teamIndex }.
     A place has one team and a team has one place; the newest entry wins. */
  function placesIn(log, round, heat) {
    var held = {};
    log.forEach(function (e) {
      if (e.place === undefined || e.round !== round || e.heat !== heat) return;
      Object.keys(held).forEach(function (p) { if (held[p] === e.team) delete held[p]; });
      if (e.place !== null) held[e.place] = e.team;
    });
    return held;
  }

  /* Points per team for one round. */
  function roundTotals(game, log, ri) {
    var r = game.rounds[ri], out = game.teams.map(function () { return 0; });
    if (r.type === "hits") {
      log.forEach(function (e) { if (e.round === ri && e.action !== undefined) out[e.team] += r.actions[e.action].points; });
    } else if (r.type === "places") {
      for (var h = 0; h < r.heats; h++) {
        var held = placesIn(log, ri, h);
        Object.keys(held).forEach(function (p) { out[held[p]] += r.points[p]; });
      }
    }
    return out;
  }

  /* Teams sorted by total. Ties share a rank: 1, 1, 3. */
  function standings(game, log) {
    var per = game.rounds.map(function (_, i) { return roundTotals(game, log, i); });
    var list = game.teams.map(function (name, t) {
      var rounds = per.map(function (x) { return x[t]; });
      return { team: t, name: name, rounds: rounds, total: rounds.reduce(function (a, b) { return a + b; }, 0) };
    });
    list.sort(function (a, b) { return b.total - a.total || a.team - b.team; });
    list.forEach(function (s, i) { s.rank = i && list[i - 1].total === s.total ? list[i - 1].rank : i + 1; });
    return list;
  }

  /* True when a saved log entry still makes sense for this game. */
  function validEntry(game, e) {
    if (!e || !Number.isInteger(e.team) || !game.teams[e.team]) return false;
    var r = game.rounds[e.round];
    if (!r) return false;
    if (r.type === "hits") return Number.isInteger(e.action) && !!r.actions[e.action];
    if (r.type === "places") return Number.isInteger(e.heat) && e.heat >= 0 && e.heat < r.heats &&
      (e.place === null || (Number.isInteger(e.place) && e.place >= 0 && e.place < r.points.length));
    return false;
  }

  return { validate: validate, placesIn: placesIn, roundTotals: roundTotals, standings: standings, validEntry: validEntry };
})());
