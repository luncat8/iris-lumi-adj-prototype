// owns: hint records for the focus point (result or adj mode), hint mode select and hint line
// edit for: hint modes, size buckets, default hint text

const HINT_MAX = 16;
const HINT_MODES = [['off', 'hint off'], ['result', 'hint: result'], ['adj', 'hint: adj']];
// size buckets: 0 = ok, 1..3 = small / medium / large
const HINT_ERR_BUCKETS = [1, 4, 16];
const HINT_ADJ_BUCKETS = [0.1, 0.3];

const hintState = { mode: 'off', el: null, recs: [], n: 0, ideal: null };

function hintBuild(root, onChange) {
	const sel = document.createElement('select');
	for (const [v, label] of HINT_MODES) sel.append(new Option(label, v));
	sel.addEventListener('change', () => {
		hintState.mode = sel.value;
		onChange();
	});
	hintState.el = document.createElement('span');
	root.append(sel, hintState.el);
	hintState.ideal = new Float64Array(HINT_MAX);
	for (let i = 0; i < HINT_MAX; i++) hintState.recs.push({ label: '', sign: 0, size: 0 });
}

function hintBucket(v, buckets) {
	let s = 0;
	while (s < buckets.length && v >= buckets[s]) s++;
	return s;
}

function hintPush(label, sign, size) {
	const r = hintState.recs[hintState.n++];
	r.label = label;
	r.sign = sign;
	r.size = size;
}

// result: which way the current curve must move, per channel
function hintResult(game, x) {
	const level = game.level;
	for (let c = 0; c < level.C; c++) {
		const e = game.run.err[c * level.N + x];
		hintPush(level.C > 1 ? 'ch' + c : 'curve', e > 0 ? -1 : 1, hintBucket(Math.abs(e) / level.tol, HINT_ERR_BUCKETS));
	}
}

// adj: which way each open control should move toward the solver's best
function hintAdj(game, x) {
	const controls = game.skin.controls, ideal = solverIdeal(game, x, SOLVER_ALL, hintState.ideal);
	for (let j = 0; j < controls.length; j++) {
		const ct = controls[j];
		if (!turnEditable(game, ct.type, x)) continue;
		const d = ideal[j] - game.ctrl[ct.id][x];
		const size = Math.abs(d) < ct.step / 2 ? 0 : 1 + hintBucket(Math.abs(d) / (ct.max - ct.min), HINT_ADJ_BUCKETS);
		hintPush(ct.label, Math.sign(d), size);
	}
}

function hintCompute(game, x) {
	hintState.n = 0;
	if (hintState.mode === 'result') hintResult(game, x);
	if (hintState.mode === 'adj') hintAdj(game, x);
	return hintState.n;
}

function hintDefaultText(recs, n) {
	let s = '';
	for (let i = 0; i < n; i++) {
		const r = recs[i];
		s += `${r.label} ${r.size === 0 ? 'ok' : (r.sign > 0 ? '▲' : '▼').repeat(r.size)}   `;
	}
	return s;
}

function hintRender(game) {
	const n = hintCompute(game, game.cursor);
	if (hintState.mode === 'off') {
		hintState.el.textContent = '';
		return;
	}
	const text = game.skin.hintText ? game.skin.hintText(hintState.recs, n, game) : hintDefaultText(hintState.recs, n);
	hintState.el.textContent = `  x=${game.cursor}: ${text}`;
}

if (typeof module !== 'undefined') module.exports = { hintBuild, hintCompute, hintRender, hintState };
