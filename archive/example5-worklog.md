# Example 5 — The Bellmaker’s Night

plan: `plan-example5.md`
changed: `example5/` — feature; standalone eight-bell rhythm game, local audio, timing challenge, authored route and responsive interface.
changed: `plan-example5.md` — design; three adjustment mappings, interaction boundaries and acceptance.
changed: `README.md`, `AGENTS.md`, `package.json` — run path, ownership map and isolated test commands.
changed: `findings-pitfalls-skills.md` — offline ornament glyph pitfall and inline-SVG remedy.
validation: `node --check` on all six JS files; `npm run test:example5` and full `npm test` pass; model 6 checks, Chromium file/HTTP, keyboard, mobile, `page_errors=0`, `external_requests=0`.
decisions: the game is its own page and model, not a curve-lab skin; sound and chime statuses replace curve plots; no balancing sweep or solver was added.
pitfalls: this browser’s minimal font omitted music symbols even though Latin text rendered; meaningful ornaments use local SVG.
next: manually listen to the generated archive/current run and judge whether the timing dial and escapement catch read naturally; keep any next skin in its own entrypoint.