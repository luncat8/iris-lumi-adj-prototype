// owns: loss palette and curve colours for the playground GUI
// edit for: colour scales, curve palette

const PG_LOSS_STEPS = 32;
const PG_LOSS_MAX = 8;

// green below tol, yellow at 1..4 tol, red beyond: table built once, no string building while drawing
function pgBuildLossTable() {
	const out = [];
	for (let i = 0; i <= PG_LOSS_STEPS; i++) {
		const l = i / PG_LOSS_STEPS * PG_LOSS_MAX;
		const hue = l < 1 ? 120 : Math.max(0, 60 - (l - 1) / 3 * 60);
		const light = l < 1 ? 55 : 55 - Math.min(10, l);
		out.push(`hsl(${hue.toFixed(0)},75%,${light.toFixed(0)}%)`);
	}
	return out;
}

const pgLossTable = pgBuildLossTable();

// l = normalized error (|err| / tol); clamped to the table range
function lossColor(l) {
	return pgLossTable[Math.min(PG_LOSS_STEPS, Math.round(l / PG_LOSS_MAX * PG_LOSS_STEPS))];
}

const PG_COLORS = {
	target: '#f2f2f2',
	current: '#4a90e2',
	base: '#9ca3af',
	c1: '#e8954a',
	c2: '#4ac3e8',
	c3: '#d070e0',
	grid: '#2a2e37',
	axis: '#777',
};

if (typeof module !== 'undefined') module.exports = { lossColor, PG_COLORS, PG_LOSS_MAX };
