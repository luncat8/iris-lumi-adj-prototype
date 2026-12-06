// owns: toolbar events, configuration inputs, evidence and summary display
// edit for: available actions/options, examples row, labels, statistics presentation

function playgroundToolbar(root, actions) {
	const get = name => root.querySelector(`[data-ui="${name}"]`);
	const refs = {};
	for (const name of ['engine', 'seed', 'stage', 'task', 'points', 'points-value', 'subpoints', 'description', 'evidence', 'evidence-detail', 'max', 'rms', 'matched', 'win', 'message', 'reveal', 'apply', 'controls', 'preset', 'preset-preview', 'load', 'resume']) refs[name] = get(name);
	let pointCounts = [], presetList = [];
	const visibility = { base: true, delta: true, types: [true, true, true] };
	const influenceInputs = root.querySelectorAll('[data-influence]');
	root.addEventListener('click', event => {
		const button = event.target.closest('[data-action]');
		if (!button) return;
		const action = button.dataset.action;
		if (action === 'fit') actions.fit(Number(button.dataset.mask), button.dataset.strategy || 'auto');
		else if (action === 'load' || action === 'play') actions[action](refs.preset.value);
		else actions[action]();
	});
	refs.preset.addEventListener('change', preview);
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
	function presets(list) {
		presetList = list;
		const custom = document.createElement('option');
		custom.value = 'custom'; custom.textContent = 'Custom — current settings';
		refs.preset.replaceChildren(custom);
		for (const preset of list) {
			const option = document.createElement('option');
			option.value = preset.id; option.textContent = preset.title;
			refs.preset.append(option);
		}
	}
	// browsing only previews; loading stays an explicit button so a session is never lost by accident
	function preview() {
		const preset = presetList.find(item => item.id === refs.preset.value);
		refs.load.disabled = !preset;
		refs['preset-preview'].textContent = !preset ? 'Play starts a fresh attempt on the current settings, from zero.'
			: `${preset.summary} Seed ${preset.seed} · ${preset.points} points · ${preset.task === 'line' ? 'straight line' : 'curve'} · stage ${preset.stage}${preset.subpoints ? ' · 3rd at 30%' : ''}.`;
	}
	function mode(playing, attempt) {
		refs.controls.hidden = playing;
		refs.resume.hidden = !attempt;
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
		const preset = playgroundPresetMatch(presetList, config);
		refs.preset.value = preset ? preset.id : 'custom';
		preview();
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
	return { engines, presets, mode, read, configure, update, message, busy, visibility };
}

if (typeof module !== 'undefined') module.exports = { playgroundToolbar };
