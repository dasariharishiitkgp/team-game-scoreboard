# Team Game Scoreboard

A big-screen scoreboard for team games at the office, school or a party.
Click to score, run the countdown, and watch the leaderboard move.

![Scoreboard during a paper plane game](docs/screenshot.png)

It started as a scoreboard for office games: a ball toss and a paper plane contest.
This version works for any game with teams, rounds and points.

## Use it

Download the files and open `index.html` in a browser. There is nothing to install, and it works offline.

- Three games are included: Ball Toss, Paper Planes and Quiz Night
- 2 to 10 teams
- Spoken countdown for the last 9 seconds
- Undo for any wrong click
- Scores survive a page refresh (they are saved in your browser only)

| Key | What it does |
|---|---|
| `Space` | Start or pause the clock |
| `1` to `9`, `0` | Score for a team, or choose the team when a round has several actions |
| `Q W E R T Y U I O` | Score an action for the chosen team |
| `Z` | Undo |

## Make your own game

Click **Setup**, change the team names, and open **Edit rounds and points**.
To add a game to the list for good, add it to `games.js`.

There are three types of round:

```js
// Points for each hit. Use minus points for a penalty. Up to 9 actions.
{ name: "Round 1", type: "hits", seconds: 90, actions: [{ label: "Goal", points: 20 }] }

// 1st, 2nd, 3rd in each heat.
{ name: "Race", type: "places", seconds: 60, heats: 3, points: [100, 60, 30] }

// Only a countdown, no points.
{ name: "Build", type: "timer", seconds: 600 }
```

Any round can also have a `note`, shown above the clock.

## Files

| File | What is in it |
|---|---|
| `games.js` | The included games |
| `scoring.js` | Scoring rules, with no page code |
| `app.js` | The page: clock, sound, keys and drawing |
| `test/` | Tests for the scoring rules |

Run the tests with `npm test` (Node 22 or newer).

## Contributing

New games and bug fixes are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE)
