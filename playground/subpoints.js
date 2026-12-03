// owns: subpoints availability mask — cuts type-3 points to ~30% usable, seeded
// edit for: keep ratio, mask strategy

const SUBPOINTS_KEEP = 0.3;

// xs: the column indices (gridXs) where the 3rd type sits. next: a () -> [0,1) rng.
// Returns a Set of usable column indices. Reproducible: same next stream -> same set.
function subpointsUsable(next, xs) {
	const n = xs.length;
	const keep = Math.max(1, Math.round(SUBPOINTS_KEEP * n));
	const idx = new Array(n);
	for (let i = 0; i < n; i++) idx[i] = i;
	for (let i = n - 1; i > 0; i--) {
		const j = Math.floor(next() * (i + 1));
		const t = idx[i];
		idx[i] = idx[j];
		idx[j] = t;
	}
	const usable = new Set();
	for (let i = 0; i < keep; i++) usable.add(xs[idx[i]]);
	return usable;
}

if (typeof module !== 'undefined') module.exports = { subpointsUsable, SUBPOINTS_KEEP };
