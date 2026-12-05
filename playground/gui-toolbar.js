// owns: toolbar events, configuration inputs, evidence and summary display
// edit for: available actions/options, labels, statistics presentation

function playgroundToolbar(root, actions) {
	const get = name => root.querySelector(`[data-ui="${name}"]`);
	const refs = {};
	for (const name of ['engine', 'seed', 'stage', 'task', 'points', 'points-value', 'subpoints', 'description', 'evidence', 'evidence-detail', 'max', 'rms', 'matched', 'win', 'message', 'reveal', 'apply', 'controls']) refs[name] = get(name);
	let pointCounts = [];
	const visibility = { base: true, delta: true, types: [true, true, true] };
	const influenceInputs = root.querySelectorAll('[data-influence]');
	root.addEventListener('click', event => {
		const button = event.target.closest('[data-action]');
		if (!button) return;
		const action = button.dataset.action;
		if (action === 'fit') actions.fit(Number(button.dataset.mask), button.dataset.strategy || 'auto');
		else actions[action]();
	});
	refs.points.addEventListener('input', () => actions.configure(read()));
	for (const name of ['engine', 'seed', 'stage', 'task', 'subpoints']) refs[name].addEventListener('change', () => actions.configure(read()));
	for (const input of root.querySelectorAll('[data-visibility]')) input.addEventListener('change', () => {
		visibility[input.dataset.visibility] = input.checked;
		actions.visibility(visibility);
	});
	for (const input of influenceInputs) input.addEventListener('change', () => {
		visibility.types[Number(input.dataset.influence)] = input.checked;
		actions.visibility(visibility);
	});
	function engines(catalogue) {
		refs.engine.replaceChildren();
		for (const engine of catalogue) {
			const option = document.createElement('option');
			option.value = engine.id; option.textContent = engine.title;
			refs.engine.append(option);
		}
	}
	function read() {
		const value = Number(refs.seed.value);
		const seed = Number.isFinite(value) ? Math.max(0, Math.min(4294967295, Math.floor(value))) : 0;
		return { engine: refs.engine.value, seed, stage: Number(refs.stage.value), task: refs.task.value, points: pointCounts[Number(refs.points.value)], subpoints: refs.subpoints.checked };
	}
	function configure(config, engine, s) {
		for (const name of ['engine', 'seed', 'stage', 'task']) refs[name].value = String(config[name]);
		pointCounts = engine.capabilities.pointCounts;
		refs.points.max = String(pointCounts.length - 1);
		refs.points.value = String(pointCounts.indexOf(config.points));
		refs.points.setAttribute('aria-valuetext', `${config.points} adjustment points`);
		refs['points-value'].textContent = String(config.points);
		refs.subpoints.checked = config.subpoints;
		refs.stage.disabled = !engine.capabilities.stages;
		refs.task.disabled = engine.capabilities.tasks.length < 2;
		refs.points.disabled = engine.capabilities.pointCounts.length < 2;
		refs.subpoints.disabled = !engine.capabilities.subpoints || config.stage < 3;
		refs.description.textContent = engine.description;
		refs.evidence.textContent = s.evidence.title;
		refs.evidence.dataset.kind = s.evidence.kind;
		refs['evidence-detail'].textContent = s.evidence.detail;
		for (const input of influenceInputs) input.parentElement.querySelector('span').textContent = engine.influenceLabels[Number(input.dataset.influence)];
	}
	function update(s, reveal) {
		let max = 0, sum = 0, matched = 0;
		for (let n = 0; n < s.N; n++) {
			const error = Math.abs(s.result[n] - s.target[n]);
			max = Math.max(max, error); sum += error * error;
			if (error < s.tolerance) matched++;
		}
		refs.max.textContent = max.toFixed(3);
		refs.max.style.color = playgroundLossColor(max, s.tolerance);
		refs.rms.textContent = Math.sqrt(sum / s.N).toFixed(3);
		refs.matched.textContent = `${matched}/${s.N}`;
		refs.win.textContent = matched === s.N ? '✓ Matched' : `Goal: max |Δ| < ${s.tolerance}`;
		refs.win.classList.toggle('won', matched === s.N);
		refs.reveal.textContent = reveal ? 'Hide solution' : 'Show solution';
		refs.reveal.setAttribute('aria-pressed', String(reveal));
		refs.apply.hidden = !reveal;
		return max;
	}
	function message(text, error = false) {
		refs.message.textContent = text;
		refs.message.classList.toggle('error', error);
	}
	function busy(value) {
		refs.controls.disabled = value;
		root.setAttribute('aria-busy', String(value));
		root.querySelector('.pg-scroll').inert = value;
	}
	return { engines, read, configure, update, message, busy, visibility };
}

if (typeof module !== 'undefined') module.exports = { playgroundToolbar };
