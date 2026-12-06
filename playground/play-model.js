// owns: chapter play over a lab session: focus, seals, live chapter alignment, arrival reset
// edit for: chapter scoring, seal lifecycle, edit gating, finish and success rules

function playgroundPlay() {
	let engine = null, session = null, count = 0, chapter = 0, finished = false, assisted = false, worst = 0;
	let errors = new Float64Array(0), scores = new Float64Array(0), sealed = new Uint8Array(0);
	const here = [];
	let arrival = new Float64Array(0);
	// log scale because unadjusted errors reach hundreds of tolerances (1-b); a ratio
	// curve would read 0% until the last step. tolerance = 90%, 1000x tolerance = 0%
	function alignment(error) {
		const ratio = error / session.tolerance;
		return ratio < 1 ? 100 - 10 * ratio : Math.max(0, 90 * (1 - Math.log10(ratio) / 3));
	}
	function last(k) { return k + 1 < count ? session.points[k + 1] : session.N; }
	// scores stay live for every chapter: an upstream edit repaints what it affects
	// instead of clearing records, so the column headers always show the whole state
	function refresh() {
		worst = 0;
		for (let n = 0; n < session.N; n++) worst = Math.max(worst, Math.abs(session.result[n] - session.target[n]));
		for (let k = 0; k < count; k++) {
			let max = 0;
			for (let n = session.points[k], end = last(k); n < end; n++) max = Math.max(max, Math.abs(session.result[n] - session.target[n]));
			errors[k] = max; scores[k] = alignment(max);
		}
	}
	function remember() {
		here.length = 0;
		const x = session.points[chapter];
		for (const control of session.controls) if (control.x === x) here.push(control);
		if (arrival.length < here.length) arrival = new Float64Array(here.length);
		for (let i = 0; i < here.length; i++) arrival[i] = here[i].value;
	}
	function start(nextEngine, nextSession) {
		engine = nextEngine; session = nextSession; count = session.points.length;
		if (errors.length < count) { errors = new Float64Array(count); scores = new Float64Array(count); sealed = new Uint8Array(count); }
		sealed.fill(0); chapter = 0; finished = false; assisted = false;
		refresh(); remember();
	}
	function stop() { engine = null; session = null; count = 0; }
	function allSealed() { for (let k = 0; k < count; k++) if (!sealed[k]) return false; return true; }
	function matched(k) { return errors[k] < session.tolerance; }
	function editable(control) { return !!session && !finished && control.enabled && control.x === session.points[chapter]; }
	// forward seals every chapter crossed, backward only moves focus, the current chapter seals itself
	function goto(target) {
		if (!session || !Number.isInteger(target) || target < 0 || target >= count) return;
		if (target === chapter) sealed[chapter] = 1;
		else if (target > chapter) { sealed.fill(1, chapter, target); chapter = target; remember(); }
		else { chapter = target; finished = false; remember(); }
		if (chapter === count - 1 && allSealed()) finished = true;
	}
	function next() { goto(chapter + 1 < count ? chapter + 1 : chapter); }
	function reset() {
		if (!session || finished) return false;
		let changed = false;
		for (let i = 0; i < here.length; i++) if (here[i].value !== arrival[i]) { here[i].value = arrival[i]; changed = true; }
		if (!changed) return false;
		engine.evaluate(session); refresh();
		return true;
	}
	function sealedCount() { let n = 0; for (let k = 0; k < count; k++) n += sealed[k]; return n; }
	function matchedCount() { let n = 0; for (let k = 0; k < count; k++) if (matched(k)) n++; return n; }
	return {
		start, stop, refresh, goto, next, reset, editable, matched, sealedCount, matchedCount,
		markAssisted() { if (session) assisted = true; },
		error(k) { return errors[k]; }, score(k) { return scores[k]; }, isSealed(k) { return !!sealed[k]; },
		get active() { return !!session; }, get session() { return session; }, get count() { return count; },
		get chapter() { return chapter; }, get finished() { return finished; }, get assisted() { return assisted; },
		get success() { return finished && worst < session.tolerance; }, get worst() { return worst; },
		get controls() { return here; },
	};
}

if (typeof module !== 'undefined') module.exports = { playgroundPlay };
