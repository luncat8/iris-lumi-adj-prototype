// owns: session actions and render orchestration (App equivalent)
// edit for: puzzle lifecycle, action flows, render order

const app = {};

// сборка колонок окна: пересобираем только при смене точки окна или puzzle
let slPuzzle = null;
let slX0 = -1;

function renderInspector(state, comp) {
	const el = $("inspector");
	const x = state.sel;
	if (x === null) {
		el.hidden = true;
		return;
	}
	const d = comp.result[x] - state.puzzle.target[x];
	el.hidden = false;
	el.innerHTML =
		`x=${x}: цель <b>${state.puzzle.target[x].toFixed(2)}</b>` +
		` · рез <b>${comp.result[x].toFixed(2)}</b>` +
		` · Δ <b style="color:${errColor(Math.abs(d))}">${fmt(d)}</b>` +
		` · 1st ${fmt(comp.inf1[x])} · 2nd ${fmt(comp.inf2[x])} · 3rd ${fmt(comp.inf3[x])}`;
}

function renderTests(state) {
	let html = "";
	for (const t of state.puzzle.tests) {
		html += `<tr><td>${t.label}</td><td>макс ${t.maxErr.toFixed(2)}</td><td>rms ${t.rms.toFixed(2)}</td>`;
		html += t.maxErr <= Q3_TOL ? `<td class="ok">✓ сошлось</td>` : `<td class="fail">✗ не решено</td></tr>`;
	}
	html += `<tr><td>полное решение</td><td>макс 0.00</td><td>rms 0.00</td><td class="ok">✓ по построению</td></tr>`;
	$("tests").innerHTML = html;
	$("tests-base").textContent = String(state.puzzle.base);
}

app.render = function (state) {
		const comp = Q3_computeCurves(state.a1, state.a2, state.a3, state.puzzle.base);
		const m = Q3_metrics(comp.result, state.puzzle.target);
	const solved = m.maxErr <= Q3_TOL;

	const badge = $("st-badge");
	badge.textContent = solved ? "РЕШЕНО ✓" : "НЕ РЕШЕНО";
	badge.className = "badge " + (solved ? "ok" : "bad");
	$("st-max").textContent = m.maxErr.toFixed(3);
	$("st-max").style.color = errColor(m.maxErr);
	$("st-rms").textContent = m.rms.toFixed(3);
	$("st-intol").textContent = `${m.inTol}/${Q3_N}`;

	$("pos").textContent = `x ${state.x0}…${state.x0 + Q3_WIN - 1} / ${Q3_N - 1}`;
	$("btn-sol").textContent = state.showSol ? "скрыть решение" : "показать решение";

	renderChart($("chart"), { puzzle: state.puzzle, comp, show: state.show, x0: state.x0, sel: state.sel });
	renderInspector(state, comp);

	if (slPuzzle !== state.puzzle || slX0 !== state.x0) {
		buildSliders($("sliders"), {
			xs: Array.from({ length: Q3_WIN }, (_, i) => state.x0 + i),
			puzzle: state.puzzle,
			comp,
			a1: state.a1,
			a2: state.a2,
			a3: state.a3,
			sel: state.sel,
			onChange: (type, x, v) => app.setAt(state, type, x, v),
			onSelect: (x) => app.setSel(state, x),
		});
		slPuzzle = state.puzzle;
		slX0 = state.x0;
	}
	updateSliders({ puzzle: state.puzzle, comp, a1: state.a1, a2: state.a2, a3: state.a3, sel: state.sel });

	renderOverview($("overview"), { puzzle: state.puzzle, comp, x0: state.x0 });
};

app.newPuzzle = function (state) {
	state.puzzle = Q3_generatePuzzle();
	state.a1 = Q3_zero();
	state.a2 = Q3_zero();
	state.a3 = Q3_zero();
	state.x0 = 0;
	state.sel = null;
	state.showSol = false;
	state.backup = null;
	renderTests(state);
	app.render(state);
};

app.reset = function (state) {
	state.a1 = Q3_zero();
	state.a2 = Q3_zero();
	state.a3 = Q3_zero();
	state.showSol = false;
	state.backup = null;
	app.render(state);
};

app.toggleSolution = function (state) {
	if (!state.showSol) {
		state.backup = [[...state.a1], [...state.a2], [...state.a3]];
		state.a1 = [...state.puzzle.a1];
		state.a2 = [...state.puzzle.a2];
		state.a3 = [...state.puzzle.a3];
		state.showSol = true;
	} else if (state.backup) {
		[state.a1, state.a2, state.a3] = state.backup;
		state.showSol = false;
		state.backup = null;
	}
	app.render(state);
};

app.doFit = function (state, types) {
	const f = Q3_autoFit(types, state.puzzle.target, state.puzzle.base);
	state.a1 = f.a1;
	state.a2 = f.a2;
	state.a3 = f.a3;
	state.showSol = false;
	state.backup = null;
	const bad = f.comp.result.findIndex((v, i) => Math.abs(v - state.puzzle.target[i]) > Q3_TOL);
	if (bad >= 0) {
		state.x0 = Math.max(0, Math.min(Q3_N - Q3_WIN, bad - 3));
		state.sel = bad;
	}
	app.render(state);
};

app.firstError = function (state) {
	const comp = Q3_computeCurves(state.a1, state.a2, state.a3, state.puzzle.base);
	const bad = comp.result.findIndex((v, i) => Math.abs(v - state.puzzle.target[i]) > Q3_TOL);
	if (bad >= 0) {
		state.x0 = Math.max(0, Math.min(Q3_N - Q3_WIN, bad - 3));
		state.sel = bad;
	}
	app.render(state);
};

app.scroll = function (state, d) {
	state.x0 = Math.max(0, Math.min(Q3_N - Q3_WIN, state.x0 + d));
	app.render(state);
};

app.seek = function (state, x0) {
	state.x0 = x0;
	app.render(state);
};

app.setAt = function (state, type, x, v) {
	state["a" + type][x] = v;
	if (state.showSol) {
		state.showSol = false;
		state.backup = null;
	}
	app.render(state);
};

app.setSel = function (state, x) {
	state.sel = x;
	app.render(state);
};

app.setShow = function (state, key, v) {
	state.show[key] = v;
	app.render(state);
};

if (typeof module !== "undefined") module.exports = { app };
