(function () {
  "use strict";
  var KEY = "team-game-scoreboard.v1", LETTERS = "QWERTYUIO", PLACE = ["1st", "2nd", "3rd", "4th", "5th"];
  var $ = function (id) { return document.getElementById(id); };
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };

  /* game: the setup. log: every score, oldest first. left: seconds on the clock. */
  var s = { game: copy(GAMES[0]), log: [], round: 0, heat: 0, active: null, left: GAMES[0].rounds[0].seconds, sound: true };
  var endsAt = null, ticker = null, toastId = null, audio = null;

  /* ---------- small helpers ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;   // never innerHTML: names are typed by people
    return n;
  }
  function button(text, cls, fn) { var b = el("button", cls, text); b.onclick = fn; return b; }
  function round() { return s.game.rounds[s.round]; }
  function signed(n) { return (n < 0 ? "\u2212" : "+") + Math.abs(n); }
  function toast(msg) {
    $("toast").textContent = msg; $("toast").classList.add("on");
    clearTimeout(toastId); toastId = setTimeout(function () { $("toast").classList.remove("on"); }, 2500);
  }

  /* ---------- saving: a refresh keeps the scores ---------- */
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ } }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (!d || Scoring.validate(d.game).length || !d.game.rounds[d.round]) return;
      var r = d.game.rounds[d.round];
      s.game = d.game; s.round = d.round;
      s.log = (Array.isArray(d.log) ? d.log : []).filter(function (e) { return Scoring.validEntry(d.game, e); });
      s.heat = r.type === "places" && d.heat > 0 && d.heat < r.heats ? d.heat : 0;
      s.active = d.game.teams[d.active] ? d.active : null;
      s.left = d.left >= 0 && d.left <= r.seconds ? d.left : r.seconds;
      s.sound = d.sound !== false;
    } catch (e) { /* nothing usable saved */ }
  }

  /* ---------- sound ---------- */
  function beep(freq, len, delay) {
    if (!s.sound) return;
    try {
      audio = audio || new AudioContext(); audio.resume();
      var t = audio.currentTime + (delay || 0), o = audio.createOscillator(), g = audio.createGain();
      o.type = "triangle"; o.frequency.value = freq;
      g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
    } catch (e) { /* no audio */ }
  }
  function say(text) {
    if (!s.sound || !("speechSynthesis" in window)) return;
    speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  /* ---------- clock: measured against real time, so it does not drift ---------- */
  function start() {
    if (endsAt || !s.left) return;
    endsAt = Date.now() + s.left * 1000; ticker = setInterval(tick, 100);
    beep(523, .15); beep(784, .3, .15); paintClock();
  }
  function tick() {
    var left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    if (left === s.left) return;
    s.left = left;
    if (!left) { pause(); beep(220, .8); say("Time's up"); toast("Time's up"); return; }
    if (left <= 9) { beep(900, .08); say(String(left)); }
    paintClock(); save();
  }
  function pause() { clearInterval(ticker); endsAt = null; paintClock(); save(); }
  function resetClock() { s.left = round().seconds; pause(); }
  function paintClock() {
    $("clock").textContent = Math.floor(s.left / 60) + ":" + String(s.left % 60).padStart(2, "0");
    $("clockCard").classList.toggle("low", s.left <= 10);
    $("start").textContent = endsAt ? "Pause" : s.left < round().seconds ? "Resume" : "Start";
    $("start").disabled = !s.left;
  }

  /* ---------- actions ---------- */
  function goTo(i) { s.round = i; s.heat = 0; s.active = null; resetClock(); render(); }
  function add(entry) { s.log.push(entry); render(); }
  function hit(team, action) {
    var a = round().actions[action];
    beep(a.points < 0 ? 260 : 660, .2);
    add({ round: s.round, team: team, action: action });
  }
  function hitActive(action) {
    if (s.active === null) toast("Choose a team first");
    else hit(s.active, action);
  }
  function choose(team) {
    if (s.active !== team) { s.active = team; resetClock(); }
    render();
  }
  function place(team, p) {
    var held = Scoring.placesIn(s.log, s.round, s.heat);
    beep(700, .2);
    add({ round: s.round, heat: s.heat, team: team, place: held[p] === team ? null : p });
  }
  function undo() {
    var e = s.log.pop();
    if (e) toast("Undid the last entry for " + s.game.teams[e.team]);
    render();
  }

  /* ---------- drawing ---------- */
  function render() {
    var r = round(), many = r.type === "hits" && r.actions.length > 1;
    document.title = s.game.name + " scoreboard";
    $("title").textContent = s.game.name; $("tagline").textContent = s.game.tagline || "";
    $("note").textContent = r.note || r.name;
    $("undo").disabled = !s.log.length;
    $("sound").textContent = s.sound ? "Sound on" : "Sound off";

    $("tabs").replaceChildren.apply($("tabs"), s.game.rounds.map(function (x, i) {
      var b = button(x.name, "", function () { if (i !== s.round) goTo(i); });
      b.setAttribute("aria-pressed", i === s.round); return b;
    }));

    var c = $("controls"); c.replaceChildren();
    if (many) {
      c.append(el("h2", "", s.active === null ? "Choose a team" : s.game.teams[s.active]));
      r.actions.forEach(function (a, i) {
        var b = button("", "action", function () { hitActive(i); }), left = el("span", "", a.label + " ");
        left.append(el("kbd", "", LETTERS[i])); b.append(left, el("span", "", signed(a.points)));
        b.disabled = s.active === null; c.append(b);
      });
    } else if (r.type === "places") {
      c.append(el("h2", "", "Heat"));
      var heats = el("div", "pair");
      for (var h = 0; h < r.heats; h++) (function (h) {
        var b = button(String(h + 1), "", function () { s.heat = h; resetClock(); render(); });
        b.setAttribute("aria-pressed", h === s.heat); heats.append(b);
      })(h);
      c.append(heats);
    }
    $("help").textContent = "Space: start or pause. Z: undo. " +
      (many ? "Number keys choose a team, letters score." : r.type === "hits" ? "Number keys score for a team." : "");
    drawBoard(r, many); paintClock(); save();
  }

  function drawBoard(r, many) {
    var board = $("board"), before = {};
    Array.from(board.children).forEach(function (n) { before[n.dataset.team] = n.getBoundingClientRect().top; });
    var held = r.type === "places" ? Scoring.placesIn(s.log, s.round, s.heat) : {};
    board.replaceChildren.apply(board, Scoring.standings(s.game, s.log).map(function (t) {
      var row = el("li", "row" + (t.rank === 1 && s.log.length ? " lead" : "") + (many && s.active === t.team ? " active" : ""));
      row.dataset.team = t.team;
      var who = el("div"), acts = el("div", "acts");
      who.append(el("div", "name", t.name), el("div", "split", s.game.rounds.map(function (x, i) {
        return x.type === "timer" ? "" : x.name + ": " + t.rounds[i];
      }).filter(Boolean).join("  \u00b7  ")));
      if (many) acts.append(button(s.active === t.team ? "Playing" : "Choose", "", function () { choose(t.team); }));
      else if (r.type === "hits") acts.append(button(signed(r.actions[0].points), "main", function () { hit(t.team, 0); }));
      else if (r.type === "places") r.points.forEach(function (_, p) {
        var b = button(PLACE[p], "", function () { place(t.team, p); });
        b.setAttribute("aria-pressed", held[p] === t.team); acts.append(b);
      });
      Array.from(acts.children).forEach(function (b) { b.setAttribute("aria-label", b.textContent + ", " + t.name); });
      row.append(el("div", "rank", t.rank), who, el("div", "total", t.total), acts);
      return row;
    }));
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    Array.from(board.children).forEach(function (n) {
      var d = before[n.dataset.team] - n.getBoundingClientRect().top;
      if (d) n.animate([{ transform: "translateY(" + d + "px)" }, { transform: "none" }], { duration: 400, easing: "ease-out" });
    });
  }

  function showWinner() {
    var top = Scoring.standings(s.game, s.log).filter(function (t) { return t.rank === 1; });
    if (!s.log.length) { toast("No scores yet"); return; }
    $("winLabel").textContent = top.length > 1 ? "It's a tie" : "Winner";
    $("winName").textContent = top.map(function (t) { return t.name; }).join(" & ");
    $("winScore").textContent = top[0].total + " points";
    $("winDialog").showModal();
    [523, 659, 784, 1047].forEach(function (f, i) { beep(f, .4, i * .13); });
  }

  /* ---------- setup ---------- */
  function fill(g) { $("teams").value = g.teams.join("\n"); $("json").value = JSON.stringify({ name: g.name, tagline: g.tagline, rounds: g.rounds }, null, 2); $("errors").textContent = ""; }
  function openSetup() {
    $("preset").replaceChildren(new Option("Current game", ""));
    GAMES.forEach(function (g, i) { $("preset").add(new Option(g.name, i)); });
    fill(s.game); $("setupDialog").showModal();
  }
  function saveSetup() {
    var g, bad;
    try { g = JSON.parse($("json").value); } catch (e) { $("errors").textContent = "The rounds are not valid JSON: " + e.message; return; }
    if (g && typeof g === "object") g.teams = $("teams").value.split("\n").map(function (t) { return t.trim(); }).filter(Boolean);
    bad = Scoring.validate(g);
    if (bad.length) { $("errors").textContent = bad.join("\n"); return; }
    s.game = g; s.log = []; $("setupDialog").close(); goTo(0);
  }

  /* ---------- wiring ---------- */
  function startPause() { if (endsAt) pause(); else start(); }
  $("start").onclick = startPause;
  $("reset").onclick = resetClock;
  $("undo").onclick = undo;
  $("winner").onclick = showWinner;
  $("sound").onclick = function () { s.sound = !s.sound; if (!s.sound && "speechSynthesis" in window) speechSynthesis.cancel(); render(); };
  $("full").onclick = function () {
    var p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    p.catch(function () { toast("Full screen is blocked here. Try F11."); });
  };
  $("clear").onclick = function () { $("clearDialog").returnValue = ""; $("clearDialog").showModal(); };
  $("clearDialog").onclose = function () { if (this.returnValue === "yes") { s.log = []; goTo(0); } };
  $("setup").onclick = openSetup;
  $("preset").onchange = function () { fill(this.value === "" ? s.game : GAMES[this.value]); };
  $("cancel").onclick = function () { $("setupDialog").close(); };
  $("save").onclick = saveSetup;

  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector("dialog[open]")) return;
    var k = e.key.toUpperCase(), r = round();
    if (k === " ") { e.preventDefault(); startPause(); return; }
    if (k === "Z") { undo(); return; }
    if (r.type !== "hits") return;
    if (/^[0-9]$/.test(k)) {
      var t = k === "0" ? 9 : +k - 1;
      if (s.game.teams[t]) { if (r.actions.length > 1) choose(t); else hit(t, 0); }
    } else if (r.actions.length > 1) {
      var a = LETTERS.indexOf(k);
      if (a > -1 && r.actions[a]) hitActive(a);
    }
  });
  /* Stop Space from also pressing whichever button was clicked last. */
  document.addEventListener("keyup", function (e) { if (e.key === " " && !document.querySelector("dialog[open]")) e.preventDefault(); });

  load(); render();
})();
