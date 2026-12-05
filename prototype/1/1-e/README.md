
prototype of main meta-game mechanics for iris-lumi game.

run: open index.html in a browser.
tests: node test/sim_smoke.js && node test/dom_smoke.js && node test/candidates_smoke.js
browser test (from repo root after npm ci): node prototype/1/1-e/test/journey_browser.js
experiments: node experiments/solvability.js [seeds] [skinGold|skinPhoto]
recovery: node experiments/recovery.js [seeds] [delta] [skinGold|skinPhoto]
human: node experiments/human.js [seeds] [skinGold|skinPhoto]
