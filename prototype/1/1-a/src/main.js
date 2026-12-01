// owns: root refs, shared state, event wiring, boot tail
// edit for: wiring, boot order

const $ = (id) => document.getElementById(id);

const state = {
	puzzle: null,
	params: null, // заполняется новым puzzle в boot tail
	moves: 0,
	solutionShown: false,
	selectedX: 0,
	hoverX: null,
	show: { initial: true, target: true, result: true, influences: true },
	helpOpen: false,
	anim: null,
};

$("btn-new").addEventListener("click", () => app.newPuzzle(state));
$("btn-reset").addEventListener("click", () => app.resetAll(state));
$("btn-solution").addEventListener("click", () => app.showSolution(state));
$("btn-align").addEventListener("click", () => app.alignPoint(state, state.selectedX));
$("btn-zero").addEventListener("click", () => app.zeroPoint(state, state.selectedX));

for (const key of ["initial", "target", "result", "influences"]) {
	$("tog-" + key).addEventListener("change", (e) => app.setShow(state, key, e.target.checked));
}

window.addEventListener("keydown", (e) => {
	if (e.key === "Escape") {
		app.toggleHelp(state, false);
		return;
	}
	if (state.helpOpen || e.ctrlKey || e.metaKey || e.altKey) return;
	const t = e.target;
	if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
	if (e.code === "KeyA") {
		e.preventDefault();
		app.alignPoint(state, state.selectedX);
	} else if (e.code === "BracketRight") {
		e.preventDefault();
		app.selectNeighbor(state, 1);
	} else if (e.code === "BracketLeft") {
		e.preventDefault();
		app.selectNeighbor(state, -1);
	}
});

// boot tail
initChart($("chart"), {
	onHover: (x) => app.hover(state, x),
	onSelect: (x) => app.selectX(state, x),
});
buildSliderGrid($("grid"), {
	onChange: (key, i, v) => app.changeValue(state, key, i, v),
	onCommit: () => app.commit(state),
	onSelect: (x) => app.selectX(state, x),
	onHover: (x) => app.hover(state, x),
});
buildAside({
	getParam: (key) => state.params[key][state.selectedX],
	onChange: (key, v) => app.changeValue(state, key, state.selectedX, v),
	onCommit: () => app.commit(state),
});
initHelp({
	modal: $("help"),
	openBtn: $("btn-help"),
	closeBtn: $("btn-help-close"),
	onToggle: (v) => app.toggleHelp(state, v),
});
$("btn-help-x").addEventListener("click", () => app.toggleHelp(state, false));
app.newPuzzle(state);
