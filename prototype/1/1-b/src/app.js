// owns: session actions, stats/check rendering, render orchestration (App equivalent)
// edit for: reconfigure rules, check table, render order

const app = {};
const newSeed = () => 1000 + Math.floor(Math.random() * 99000);
const f2 = (v) => (v > 999 ? v.toExponential(1) : v.toFixed(2));

function proofText(p, K) {
	if (!p.complete) return "перебор оборван, не доказано";
	if (p.found) return "проходится";
	return `пройти нельзя: совпадают максимум первые ${p.reach} из ${K} участков, дальше тупик`;
}

app.boot = function (state) {
	if (state.cfg.seed === null) state.cfg.seed = newSeed();
	state.level = makeLevel(state.cfg.seed, state.cfg.K, state.cfg.stage, state.cfg.mode);
	state.params = zeroParams(state.cfg.K);
	buildSliderRow($("sliders"), {
		K: state.cfg.K,
		stage: state.cfg.stage,
		showSol: state.showSol,
		sol: state.level.sol,
		onChange: (key, k, v) => app.setOne(state, key, k, v),
		onActive: (k) => app.activate(state, k),
	});
	app.syncToolbar(state);
	app.render(state);
};

app.configure = function (state, next) {
	const c = { ...state.cfg, ...next };
	if (c.seed === state.cfg.seed && c.K === state.cfg.K && c.stage === state.cfg.stage && c.mode === state.cfg.mode) return;
	const hard = c.seed !== state.cfg.seed || c.K !== state.cfg.K || c.stage !== state.cfg.stage;
	const kChanged = c.K !== state.cfg.K;
	state.cfg = c;
	// curve/line share the same hidden solution, so sliders survive a mode switch
	state.level = makeLevel(c.seed, c.K, c.stage, c.mode);
	if (hard) {
		state.params = zeroParams(c.K);
		state.showSol = false;
		state.check = null;
	}
	if (kChanged) {
		buildSliderRow($("sliders"), {
			K: c.K,
			stage: c.stage,
			showSol: state.showSol,
			sol: state.level.sol,
			onChange: (key, k, v) => app.setOne(state, key, k, v),
			onActive: (k) => app.activate(state, k),
		});
	}
	app.syncToolbar(state);
	app.render(state);
};

app.setOne = function (state, key, k, v) {
	const p = cloneParams(state.params);
	p[key][k] = v;
	state.params = p;
	app.render(state);
};

app.activate = function (state, k) {
	if (state.activeK === k) return;
	state.activeK = k;
	app.render(state);
};

app.reset = function (state) {
	state.params = zeroParams(state.cfg.K);
	app.render(state);
};

app.toggleSol = function (state) {
	state.showSol = !state.showSol;
	app.syncToolbar(state);
	app.render(state);
};

app.applySol = function (state) {
	state.params = cloneParams(state.level.sol);
	app.render(state);
};

app.runCheck = function (state) {
	state.check = runCheck(state.level);
	app.renderCheck(state);
};

app.loadFit = function (state, which) {
	state.params = cloneParams(state.check[which].params);
	app.render(state);
};

app.setVis = function (state, key, v) {
	state.vis[key] = v;
	app.render(state);
};

app.syncToolbar = function (state) {
	$("sel-stage").value = String(state.cfg.stage);
	$("sel-mode").value = state.cfg.mode;
	$("sel-k").value = String(state.cfg.K);
	$("in-seed").value = String(state.cfg.seed);
	$("btn-sol").textContent = state.showSol ? "Скрыть решение" : "Показать решение";
	$("btn-sol").setAttribute("aria-pressed", String(state.showSol));
	$("btn-apply").hidden = !state.showSol;
};

app.render = function (state) {
	const level = state.level;
	const sim = simulate(state.params, level.K);
	const stats = errStats(sim.g, level.gStar);
	const won = stats.max < CFG.TOL;

	$("st-max").textContent = f2(stats.max);
	$("st-max").style.color = diffColor(stats.max);
	$("st-rms").textContent = f2(stats.rms);
	$("st-ok").textContent = `${stats.ok}/${stats.n}`;
	const win = $("st-win");
	win.textContent = won ? "✓ Совпало" : `цель: max|Δ| < ${CFG.TOL}`;
	win.classList.toggle("won", won);

	const dx = fitDx(level.N, state.avail);
	renderChart($("chart"), { level, sim, vis: state.vis, activeK: state.activeK, dx });
	layoutSliderRow(dx);
	updateSliderRow({
		params: state.params,
		stage: state.cfg.stage,
		showSol: state.showSol,
		sol: level.sol,
		activeK: state.activeK,
	});
};

app.renderCheck = function (state) {
	const panel = $("check-panel");
	const { check, level, cfg } = state;
	if (!check) {
		panel.hidden = true;
		return;
	}
	const loadBtn = (fit) => `<button class="small" data-fit="${fit}">загрузить</button>`;
	const fitCell = (f) => `<td class="num nowrap">max|Δ| ${f2(f.max)} · ${f.ok}/${level.N} точек</td>`;
	const proof1Extra = level.proof1.found
		? ""
		: ` <span class="muted">· даже с дробными значениями RMS ≥ ${f2(level.bound1)}</span>`;

	let html = `<div class="panel-title">Проверка уровня (seed ${level.seed})</div>`;
	html += `<div class="tbl-wrap"><table class="check"><thead><tr>`;
	html += `<th>Какие слайдеры</th><th>Полный перебор всех положений, допуск ${CFG.MIN_GAP} (в ${CFG.MIN_GAP / CFG.TOL} раз мягче победного)</th>`;
	html += `<th>Ближайшее, что нашёл автопоиск</th><th></th></tr></thead><tbody>`;
	html += `<tr><td>только ①</td><td>${proofText(level.proof1, level.K)}${proof1Extra}</td>${fitCell(check.only1)}<td>${loadBtn("only1")}</td></tr>`;
	html += `<tr><td>① + ②</td><td>${proofText(level.proof12, level.K)}</td>${fitCell(check.only12)}<td>${loadBtn("only12")}</td></tr>`;
	const allText = check.all.max < CFG.TOL
		? "проходится: поиск слева направо, точка за точкой, без подсказок"
		: "поиск слева направо не дошёл до конца";
	html += `<tr><td>① + ② + ③</td><td>${allText}</td>${fitCell(check.all)}<td>${loadBtn("all")}</td></tr>`;
	html += `</tbody></table></div>`;
	if (cfg.stage < 3) {
		html += `<p class="muted note">На этапе «${cfg.stage === 1 ? "только ①" : "① + ②"}» цель построена только из доступных настроек, поэтому она ими и проходится.</p>`;
	}
	panel.innerHTML = html;
	panel.hidden = false;
};

if (typeof module !== "undefined") module.exports = { app };
