// owns: full-curve overview svg — error dots, window marker, seek by click
// edit for: overview geometry

const OV_W = 800, OV_H = 46;

function renderOverview(root, a) {
	const step = 760 / (Q3_N - 1);
	const xAt = (x) => 20 + x * step;
	let s = `<svg viewBox="0 0 ${OV_W} ${OV_H}" class="overview">`;
	for (const u of [Q3_UNLOCK2, Q3_UNLOCK3]) {
		s += `<line x1="${xAt(u)}" x2="${xAt(u)}" y1="6" y2="40" class="unlock"/>`;
	}
		s += `<rect x="${xAt(a.x0) - 6}" y="4" width="${(Q3_WIN - 1) * step + 12}" height="38" fill="none" stroke="#5b7bb0" stroke-width="1.5" rx="4"/>`;
	for (let x = 0; x < Q3_N; x++) {
		const e = Math.abs(a.comp.result[x] - a.puzzle.target[x]);
		s += `<circle cx="${xAt(x)}" cy="23" r="4" fill="${errColor(e)}"/>`;
	}
	for (let x = 0; x < Q3_N; x += 5) {
		s += `<text x="${xAt(x)}" y="45" class="svg-tick" text-anchor="middle">${x}</text>`;
	}
	s += `</svg>`;
	root.innerHTML = s;
}

function initOverview(root, o) {
	root.addEventListener("click", (e) => {
		const svg = root.querySelector("svg");
		if (!svg) return;
		const r = svg.getBoundingClientRect();
		if (!r.width) return;
		const px = ((e.clientX - r.left) / r.width) * OV_W;
		const step = 760 / (Q3_N - 1);
		o.onSeek(Math.max(0, Math.min(Q3_N - Q3_WIN, Math.round((px - 20) / step) - Math.floor(Q3_WIN / 2))));
	});
}

if (typeof module !== "undefined") module.exports = { renderOverview, initOverview };
