// owns: session actions and render orchestration (App equivalent)
// edit for: puzzle lifecycle, action flows, render order

const app = {};
const newSeed = () => Math.floor(Math.random() * 2000000000);
const rangeOf = (key) => (key === "v1" ? R1 : key === "v2" ? R2 : R3);

app.derive = function (state) {
	const curve = evaluate(state.params, state.puzzle.initial);
	const delta = state.puzzle.target.map((t, i) => t - curve.result[i]);
	const needed = state.puzzle.target.map((t, i) => t - state.puzzle.initial[i]);
	const matched = delta.filter(isMatch).length;
	const x = state.selectedX;
	const selDelta = delta[x];
	const needV1 = state.params.v1[x] + selDelta;
	return {
		curve,
		delta,
		needed,
		matched,
		won: matched === N,
		selectedX: x,
		hoverX: state.hoverX,
		params: state.params,
		puzzle: state.puzzle,
		selMatch: isMatch(selDelta),
		needV1,
		shortOf: Math.abs(needV1) > R1.max + 1e-9,
	};
};

app.render = function (state) {
	const a = app.derive(state);
	renderChart($("chart"), {
		initial: a.puzzle.initial,
		target: a.puzzle.target,
		result: a.curve.result,
		v1: a.params.v1,
		s: a.params.s,
		show: state.show,
		selectedX: state.selectedX,
		hoverX: state.hoverX,
	});
	updateSliderGrid(a);
	renderStrips($("strips"), {
		c1: a.curve.c1,
		c2: a.curve.c2,
		c3: a.curve.c3,
		needed: a.needed,
		selectedX: state.selectedX,
		visible: state.show.influences,
	});
	renderMatch(a);
	renderPoint(a);
	$("seed").textContent = a.puzzle.seed;
	$("moves").textContent = state.moves;

	const win = $("win");
	win.hidden = !a.won;
	if (a.won) {
		win.textContent = `Все ${N} точек совпадают${state.solutionShown ? " — решение показано" : ` — за ${state.moves} ходов`}`;
	}
};

app.stopAnim = function (state) {
	if (state.anim !== null) {
		cancelAnimationFrame(state.anim);
		state.anim = null;
	}
};

app.newPuzzle = function (state) {
	app.stopAnim(state);
	state.puzzle = generatePuzzle(newSeed());
	state.params = emptyParams();
	state.moves = 0;
	state.solutionShown = false;
	state.selectedX = 0;
	state.hoverX = null;
	renderChecks(state.puzzle);
	app.render(state);
};

app.resetAll = function (state) {
	app.stopAnim(state);
	state.params = emptyParams();
	state.moves = 0;
	state.solutionShown = false;
	app.render(state);
};

app.showSolution = function (state) {
	app.stopAnim(state);
	const from = state.params;
	const to = state.puzzle.solution;
	const t0 = performance.now();
	const dur = 800;
	const step = (now) => {
		const t = Math.min(1, (now - t0) / dur);
		const e = 1 - Math.pow(1 - t, 3);
		const p = emptyParams();
		for (let i = 0; i < N; i++) {
			p.v1[i] = snapTo(from.v1[i] + (to.v1[i] - from.v1[i]) * e, R1.step);
			p.v2[i] = snapTo(from.v2[i] + (to.v2[i] - from.v2[i]) * e, R2.step);
			p.s[i] = snapTo(from.s[i] + (to.s[i] - from.s[i]) * e, R3.step);
		}
		state.params = p;
		state.anim = t < 1 ? requestAnimationFrame(step) : null;
		app.render(state);
	};
	state.anim = requestAnimationFrame(step);
	state.solutionShown = true;
};

app.changeValue = function (state, key, i, raw) {
	app.stopAnim(state);
	const r = rangeOf(key);
	const cur = state.params;
	const p = { v1: [...cur.v1], v2: [...cur.v2], s: [...cur.s] };
	p[key][i] = Math.min(r.max, Math.max(r.min, snapTo(raw, r.step)));
	state.params = p;
	app.render(state);
};

app.commit = function (state) {
	state.moves++;
	app.render(state);
};

/** Поставить 1ю в точке так, чтобы результат совпал с целью (в пределах диапазона). */
app.alignPoint = function (state, x) {
	app.stopAnim(state);
	const cur = state.params;
	const res = evaluate(cur, state.puzzle.initial).result[x];
	const want = snapTo(cur.v1[x] + (state.puzzle.target[x] - res), R1.step);
	const p = { v1: [...cur.v1], v2: [...cur.v2], s: [...cur.s] };
	p.v1[x] = Math.min(R1.max, Math.max(R1.min, want));
	state.params = p;
	state.moves++;
	app.render(state);
};

app.zeroPoint = function (state, x) {
	app.stopAnim(state);
	const cur = state.params;
	const p = { v1: [...cur.v1], v2: [...cur.v2], s: [...cur.s] };
	p.v1[x] = 0;
	p.v2[x] = 0;
	p.s[x] = 0;
	state.params = p;
	state.moves++;
	app.render(state);
};

app.selectX = function (state, x) {
	state.selectedX = x;
	app.render(state);
};

app.selectNeighbor = function (state, d) {
	state.selectedX = (state.selectedX + d + N) % N;
	app.render(state);
};

app.hover = function (state, x) {
	if (state.hoverX === x) return;
	state.hoverX = x;
	app.render(state);
};

app.setShow = function (state, key, v) {
	state.show[key] = v;
	app.render(state);
};

app.toggleHelp = function (state, show) {
	state.helpOpen = show;
	setHelpVisible($("help"), show);
};

if (typeof module !== "undefined") module.exports = { app };
