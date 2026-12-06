// owns: gold-run controls, visual feedback and game/laboratory navigation
// edit for: tool descriptions, sluice rendering, assay readouts and mode switching

function goldRunView(root, run, modeButtons, lab, onLab) {
	const refs = {};
	for (const node of root.querySelectorAll('[data-gold]')) refs[node.dataset.gold] = node;
	const actions = {};
	for (const node of root.querySelectorAll('[data-gold-action]')) {
		const name = node.dataset.goldAction;
		if (!actions[name]) actions[name] = [];
		actions[name].push(node);
	}
	const inputs = root.querySelectorAll('[data-gold-control]');
	const current = { rms: 0, bias: 0, recovery: 0, grams: 0 };
	const next = { rms: 0, bias: 0, recovery: 0, grams: 0 };
	const route = [], flakes = [], sediment = [];
	function svgNode(name, attributes, parent) {
		const node = document.createElementNS('http://www.w3.org/2000/svg', name);
		for (const key in attributes) node.setAttribute(key, attributes[key]);
		parent.append(node);
		return node;
	}
	for (let k = 0; k < run.count; k++) {
		const node = document.createElement('li');
		node.textContent = String(k + 1);
		refs.route.append(node); route.push(node);
	}
	for (let n = 0; n < 48; n++) flakes.push(svgNode('circle', {
		cx: 38 + (n * 71 % 470), cy: 24 + (n * 47 % 173), r: 2 + n % 3, fill: '#f0cb65',
	}, refs.flakes));
	for (let n = 0; n < 24; n++) sediment.push(svgNode('circle', {
		cx: 40 + (n * 59 % 470), cy: 18 + (n * 37 % 185), r: 3 + n % 4, fill: '#bba67b', opacity: '.6',
	}, refs.sediment));
	for (const button of modeButtons) button.addEventListener('click', () => {
		const isGold = button.dataset.mode === 'gold';
		root.hidden = !isGold; lab.hidden = isGold;
		for (const item of modeButtons) item.setAttribute('aria-pressed', String(item === button));
		if (!isGold) onLab();
	});
	for (const input of inputs) input.addEventListener('input', () => {
		run.set(Number(input.dataset.goldControl), Number(input.value));
		render();
	});
	root.addEventListener('click', event => {
		const button = event.target.closest('[data-gold-action]');
		if (!button || button.disabled) return;
		const action = button.dataset.goldAction;
		if (action === 'new') {
			const random = new Uint32Array(1);
			crypto.getRandomValues(random);
			run.restart(random[0]);
		} else run[action]();
		render();
		if (run.finished) refs.summary.focus();
	});
	function disable(name, value) {
		for (const node of actions[name]) node.disabled = value;
	}
	function changeText(value, baseline) {
		const delta = value - baseline;
		if (Math.abs(delta) < .05) return 'no change since arrival';
		return `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} g since arrival`;
	}
	function drawProfile(hasNext) {
		const s = run.session;
		const start = s.points[run.station];
		const middle = hasNext ? s.points[run.station + 1] : s.N;
		const end = hasNext && run.station + 2 < run.count ? s.points[run.station + 2] : s.N;
		let min = Infinity, max = -Infinity;
		for (let n = start; n < end; n++) {
			min = Math.min(min, s.target[n], s.result[n]);
			max = Math.max(max, s.target[n], s.result[n]);
		}
		const range = Math.max(max - min, .1);
		let target = '', actual = '';
		for (let n = start; n < end; n++) {
			const isNext = n >= middle;
			const first = isNext ? middle : start;
			const last = isNext ? end : middle;
			const x = (isNext ? 308 : 8) + 280 * (n - first) / Math.max(1, last - first - 1);
			const command = n === first ? 'M' : 'L';
			target += `${command}${x} ${70 - 58 * (s.target[n] - min) / range} `;
			actual += `${command}${x} ${70 - 58 * (s.result[n] - min) / range} `;
		}
		refs['profile-target'].setAttribute('d', target);
		refs['profile-actual'].setAttribute('d', actual);
		refs['profile-next-label'].textContent = hasNext ? 'NEXT' : 'RIVER MOUTH';
	}
	function render() {
		run.measure(run.station, current);
		const hasNext = run.station + 1 < run.count;
		if (hasNext) run.measure(run.station + 1, next);
		drawProfile(hasNext);
		refs.location.textContent = `STATION ${run.station + 1} / ${run.count} · ${run.station < 3 ? 'UPPER REACH' : run.station < 6 ? 'RIVER BEND' : 'LOWER REACH'}`;
		refs.total.textContent = `${run.total().toFixed(1)} g`;
		refs.seed.textContent = `1-b · River ${run.seed}`;
		refs.current.textContent = `${current.grams.toFixed(1)} g · ${Math.round(current.recovery * 100)}%`;
		refs['current-meter'].value = current.recovery * 100;
		refs['current-change'].textContent = `out of 10 g · ${changeText(current.grams, run.entryCatch[0])}`;
		refs['pocket-current'].textContent = `${current.grams.toFixed(1)} g`;
		refs['pocket-next'].textContent = hasNext ? `${next.grams.toFixed(1)} g` : 'Finish';
		refs.next.textContent = hasNext ? `${next.grams.toFixed(1)} g · ${Math.round(next.recovery * 100)}%` : 'River mouth';
		refs['next-meter'].hidden = !hasNext;
		refs['next-meter'].value = next.recovery * 100;
		refs['next-caption'].textContent = hasNext ? `out of 10 g · ${changeText(next.grams, run.entryCatch[1])}` : 'No more downstream stations';
		refs.forecast.textContent = !hasNext ? 'Make this last catch count.' : 'Forecast at its current settings; tune them at the next station.';
		refs.condition.textContent = current.recovery >= .85 ? 'GOLD SETTLING CLEANLY' : current.recovery >= .5 ? 'SOME GOLD ESCAPING' : 'HEAVY LOSSES';
		refs.diagnosis.textContent = current.recovery >= .85 ? 'Clean, consistent catch.' : Math.abs(current.bias) > current.rms * .65 ? (current.bias > 0 ? 'Mostly above ideal: try lowering the gate.' : 'Mostly below ideal: try raising the gate.') : run.station === 0 ? 'Uneven catch: tune water flow.' : 'Uneven catch: tune flow, then baffles.';
		refs.advice.textContent = run.finished ? 'Run complete. Retry or try a new river.' : current.recovery < .5 && run.canBack() ? 'Large losses? Try tuning here first, or go back one station to change the incoming setup.' : run.station === 0 ? 'Tune gate + flow. Baffles open at station 2: no incoming wave yet.' : 'Gate shifts the catch; flow shapes it; baffles calm incoming waves.';
		for (let type = 0; type < 3; type++) {
			const item = run.control(type);
			inputs[type].value = item.value;
			inputs[type].disabled = run.finished || (type === 2 && run.station === 0);
			refs[`value-${type}`].textContent = type === 2 ? `${item.value} / 9` : `${item.value > 0 ? '+' : ''}${item.value}`;
		}
		const washed = run.records[run.station] >= 0;
		refs['wash-note'].textContent = washed ? `${run.records[run.station].toFixed(1)} g recorded · edits reopen the catch.` : 'Free trials · wash to keep this catch.';
		disable('wash', run.finished || washed);
		disable('advance', run.finished || !washed);
		disable('back', !run.canBack());
		disable('restore', run.finished);
		disable('undo', !run.canUndo);
		actions.advance[0].textContent = run.station === run.count - 1 ? 'Finish expedition →' : 'Next station →';
		refs.navigation.textContent = run.finished ? 'All eight catches recorded.' : washed ? 'Recorded. Continue or retune.' : 'Wash before advancing. Back reopens the previous catch and clears later records.';
		refs.summary.hidden = !run.finished;
		if (run.finished) {
			refs.ending.textContent = run.total() >= 68 ? 'A river worth coming back to.' : 'There’s still gold in this river.';
			refs['ending-detail'].textContent = `${run.total().toFixed(1)} g recovered out of 80 g (${Math.round(run.total() / 80 * 100)}%). ${run.total() >= 68 ? 'You reached the 68 g expedition goal.' : 'Goal: 68 g. Retry the same river to improve your setups, or return one station to revise the final stretch.'}`;
		}
		for (let k = 0; k < route.length; k++) {
			route[k].className = k === run.station ? 'current' : run.records[k] >= 0 ? 'washed' : '';
			route[k].setAttribute('aria-label', `Station ${k + 1}${run.records[k] >= 0 ? `: ${run.records[k].toFixed(1)} grams recorded` : ': not washed'}`);
			if (k === run.station) route[k].setAttribute('aria-current', 'step');
			else route[k].removeAttribute('aria-current');
		}
		for (let n = 0; n < flakes.length; n++) {
			flakes[n].setAttribute('opacity', n < Math.round(current.recovery * flakes.length) ? '1' : '.08');
			flakes[n].setAttribute('cx', n < Math.round(current.recovery * flakes.length) ? 38 + (n * 71 % 470) : 520 + n % 5 * 6);
		}
		for (let n = 0; n < sediment.length; n++) sediment[n].setAttribute('opacity', current.recovery >= .85 ? '.12' : '.55');
	}
	render();
	return { render };
}
