// owns: root refs, shared state, event wiring, boot tail
// edit for: wiring, boot order

const $ = (id) => document.getElementById(id);

const state = {
	puzzle: null,
	a1: null,
	a2: null,
	a3: null,
	x0: 0,
	sel: null,
	show: { i1: true, i2: true, i3: true },
	showSol: false,
	backup: null,
};

$("btn-new").addEventListener("click", () => app.newPuzzle(state));
$("btn-sol").addEventListener("click", () => app.toggleSolution(state));
$("btn-reset").addEventListener("click", () => app.reset(state));
$("btn-fit1").addEventListener("click", () => app.doFit(state, [1]));
$("btn-fit2").addEventListener("click", () => app.doFit(state, [2]));
$("btn-fit3").addEventListener("click", () => app.doFit(state, [3]));
$("btn-prev").addEventListener("click", () => app.scroll(state, -1));
$("btn-next").addEventListener("click", () => app.scroll(state, 1));
$("btn-firsterr").addEventListener("click", () => app.firstError(state));

for (const key of ["i1", "i2", "i3"]) {
	$("tog-" + key).addEventListener("change", (e) => app.setShow(state, key, e.target.checked));
}

window.addEventListener("keydown", (e) => {
	if (e.target && e.target.tagName === "INPUT") return;
	if (e.key === "ArrowLeft") app.scroll(state, -1);
	if (e.key === "ArrowRight") app.scroll(state, 1);
});

// boot tail
initChart($("chart"), { x0: () => state.x0, onPick: (x) => app.setSel(state, x) });
initOverview($("overview"), { onSeek: (x0) => app.seek(state, x0) });
app.newPuzzle(state);
