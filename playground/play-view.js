// owns: chapter play bar and summary in the curve lab
// edit for: play feedback text, play actions, finish presentation

function playgroundPlayView(root, actions) {
	const refs = {};
	for (const node of root.querySelectorAll('[data-play]')) refs[node.dataset.play] = node;
	root.addEventListener('click', event => {
		const button = event.target.closest('[data-play-action]');
		if (button) actions[button.dataset.playAction]();
	});
	function reading(play, k) { return `${Math.round(play.score(k))}% · max |Δ| ${play.error(k).toFixed(3)}`; }
	function advice(play, k) {
		const tolerance = play.session.tolerance;
		if (play.finished) return 'Attempt finished. Open any chapter to keep improving.';
		if (!play.controls.some(control => control.enabled)) return 'No adjustment is offered at this point. Seal it and plan the next one.';
		if (play.matched(k)) return k + 1 < play.count && !play.matched(k + 1) ? 'Within tolerance here. The next chapter still misses — check whether this column can help it.' : 'Within tolerance. Seal it and move on.';
		return `Goal: max |Δ| < ${tolerance} across this chapter. Only this column moves; every header keeps its live state.`;
	}
	function update(play, title) {
		root.hidden = !play;
		if (!play) return;
		const k = play.chapter, last = k + 1 === play.count;
		refs.example.textContent = title;
		refs.chapter.textContent = `Chapter ${k + 1} of ${play.count} · x=${play.session.points[k]}`;
		refs.current.textContent = reading(play, k);
		refs.next.textContent = last ? 'last chapter' : reading(play, k + 1);
		refs.sealed.textContent = `${play.sealedCount()}/${play.count}`;
		refs.matched.textContent = `${play.matchedCount()}/${play.count}`;
		refs.note.textContent = advice(play, k);
		refs.seal.textContent = last ? 'Finish' : 'Seal & next';
		refs.seal.disabled = play.finished;
		refs.reset.disabled = play.finished;
		refs.summary.hidden = !play.finished;
		if (!play.finished) return;
		refs.ending.textContent = play.success ? 'Whole curve matched.' : 'Every chapter sealed — the curve is not matched yet.';
		refs['ending-detail'].textContent = `Matched ${play.matchedCount()}/${play.count} chapters · whole-curve max |Δ| ${play.worst.toFixed(3)} (goal < ${play.session.tolerance}).${play.assisted ? ' Assisted: lab tools changed this attempt.' : ''}`;
	}
	function focus() { refs.seal.focus(); }
	return { update, focus };
}

if (typeof module !== 'undefined') module.exports = { playgroundPlayView };
