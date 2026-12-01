// owns: root refs, shared state, event wiring, boot tail
// edit for: wiring, boot order

const $ = (id) => document.getElementById(id);

const state = {
	cfg: { seed: null, K: 12, stage: 3, mode: "curve" },
	params: null, // заполняется в app.boot
	showSol: false,
	check: null,
	vis: { base: true, e1: true, e2: true, e3: true, d: true },
	activeK: null,
	avail: 900,
	level: null,
};

$("btn-new").addEventListener("click", () => app.configure(state, { seed: newSeed() }));
$("btn-reset").addEventListener("click", () => app.reset(state));
$("btn-sol").addEventListener("click", () => app.toggleSol(state));
$("btn-apply").addEventListener("click", () => app.applySol(state));
$("btn-check").addEventListener("click", () => app.runCheck(state));

$("sel-stage").addEventListener("change", (e) => app.configure(state, { stage: Number(e.target.value) }));
$("sel-mode").addEventListener("change", (e) => app.configure(state, { mode: e.target.value }));
$("sel-k").addEventListener("change", (e) => app.configure(state, { K: Number(e.target.value) }));
$("in-seed").addEventListener("input", (e) => app.configure(state, { seed: Math.max(0, Math.floor(Number(e.target.value) || 0)) }));

for (const key of ["base", "e1", "e2", "e3", "d"]) {
	$("vis-" + key).addEventListener("change", (e) => app.setVis(state, key, e.target.checked));
}

$("chart-box").addEventListener("mouseleave", () => app.activate(state, null));
$("check-panel").addEventListener("click", (e) => {
	const btn = e.target.closest("[data-fit]");
	if (btn) app.loadFit(state, btn.dataset.fit);
});

const box = $("chart-box");
const measure = () => {
	state.avail = box.clientWidth - 16;
};
measure();
new ResizeObserver(() => {
	measure();
	app.render(state);
}).observe(box);

// boot tail
fillLegendScale($("delta-scale"));
app.boot(state);
