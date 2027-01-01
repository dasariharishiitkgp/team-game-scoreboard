const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../scoring.js");
const games = require("../games.js");

const game = {
  name: "T", teams: ["A", "B", "C"],
  rounds: [
    { name: "Hits", type: "hits", seconds: 10, actions: [{ label: "x", points: 10 }, { label: "miss", points: -5 }] },
    { name: "Race", type: "places", seconds: 10, heats: 2, points: [100, 60] }
  ]
};
const totals = log => S.standings(game, log).sort((a, b) => a.team - b.team).map(t => t.total);

test("every ready-made game is valid", () => games.forEach(g => assert.deepEqual(S.validate(g), [])));
test("hits add up, including minus points", () =>
  assert.deepEqual(totals([{ round: 0, team: 0, action: 0 }, { round: 0, team: 0, action: 0 }, { round: 0, team: 1, action: 1 }]), [20, -5, 0]));
test("giving a place to another team moves it", () =>
  assert.deepEqual(totals([{ round: 1, heat: 0, team: 0, place: 0 }, { round: 1, heat: 0, team: 1, place: 0 }]), [0, 100, 0]));
test("a team holds one place per heat", () =>
  assert.deepEqual(totals([{ round: 1, heat: 0, team: 0, place: 0 }, { round: 1, heat: 0, team: 0, place: 1 }]), [60, 0, 0]));
test("a place can be cleared, and heats are separate", () =>
  assert.deepEqual(totals([{ round: 1, heat: 0, team: 0, place: 0 }, { round: 1, heat: 1, team: 0, place: 0 }, { round: 1, heat: 0, team: 0, place: null }]), [100, 0, 0]));
test("ties share a rank", () =>
  assert.deepEqual(S.standings(game, [{ round: 0, team: 0, action: 0 }, { round: 0, team: 2, action: 0 }]).map(t => [t.name, t.rank]), [["A", 1], ["C", 1], ["B", 3]]));
test("bad games are refused", () => {
  assert.ok(S.validate(null).length);
  assert.ok(S.validate({ ...game, teams: ["Only one"] }).length);
  assert.ok(S.validate({ ...game, rounds: [{ name: "?", type: "dance", seconds: 5 }] }).length);
});
test("saved entries that no longer fit are dropped", () => {
  assert.equal(S.validEntry(game, { round: 0, team: 9, action: 0 }), false);
  assert.equal(S.validEntry(game, { round: 1, heat: 5, team: 0, place: 0 }), false);
  assert.equal(S.validEntry(game, { round: 0, team: 0, action: 1 }), true);
});
