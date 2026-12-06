// owns: lab-slider authoring panel, lock controls and tuning proposal review
// edit for: designer workflow, point restrictions and analysis presentation

function playgroundDesignerView(root, actions) {
	const model = playgroundDesignerModel();
	const get = name => root.querySelector(`[data-designer="${name}"]`);
	const refs = {};
	for (const name of ['fields', 'rows', 'groups', 'report', 'capture', 'analyze', 'tune', 'apply', 'difficulty', 'band', 'balance', 'status']) refs[name] = get(name);
	const labels = { a: '1st optimum', b: '2nd optimum', c: '3rd optimum', second: '2nd available', minigame: 'Minigame available', quality: 'Expected completion' };
	let draft = null, proposal = null, running = false;
	const groupInputs = {};
	function element(tag, text) {
		const el = document.createElement(tag);
		if (text !== undefined) el.textContent = text;
		return el;
	}
	function checkbox(checked, label, change) {
		const input = element('input');
		input.type = 'checkbox'; input.checked = checked;
		input.setAttribute('aria-label', label);
		input.addEventListener('change', () => { change(input.checked); invalidate(); });
		return input;
	}
	function invalidate() {
		proposal = null; refs.apply.disabled = true;
		refs.report.textContent = draft ? 'Settings changed. Analyze or generate to refresh the report.' : '';
	}
	function groups() {
		for (const key of model.fields) {
			const locks = draft.locks[key];
			groupInputs[key].checked = locks.every(Boolean);
			groupInputs[key].indeterminate = locks.some(Boolean) && !locks.every(Boolean);
		}
	}
	function build() {
		refs.groups.replaceChildren(); refs.rows.replaceChildren();
		for (const key of model.fields) {
			const label = element('label');
			const input = checkbox(false, `Lock all ${labels[key]}`, checked => {
				draft.locks[key].fill(checked); build();
			});
			groupInputs[key] = input;
			label.append(input, ` Lock ${labels[key]}`); refs.groups.append(label);
		}
		for (let k = 0; k < draft.points; k++) {
			const row = element('tr'); row.append(element('th', `${k + 1}`));
			for (const key of model.fields) {
				const cell = element('td');
				const value = model.get(draft, key, k);
				if (typeof value === 'boolean') cell.append(checkbox(value, `${labels[key]}, scene ${k + 1}`, checked => model.set(draft, key, k, checked)));
				else if (key === 'quality') {
					const input = element('input');
					input.type = 'number'; input.min = '0'; input.max = '1'; input.step = '0.1'; input.value = value;
					input.setAttribute('aria-label', `Expected completion, scene ${k + 1}`);
					input.addEventListener('change', () => { model.set(draft, key, k, Number(input.value)); invalidate(); });
					cell.append(input);
				} else cell.append(element('span', String(value)));
				const label = element('label');
				label.className = 'pg-designer-lock';
				label.append(checkbox(draft.locks[key][k], `Lock ${labels[key]}, scene ${k + 1}`, checked => { draft.locks[key][k] = checked; groups(); }), ' lock');
				cell.append(label); row.append(cell);
			}
			refs.rows.append(row);
		}
		groups();
		refs.analyze.disabled = false; refs.tune.disabled = false;
	}
	function readTarget() {
		const difficulty = Number(refs.difficulty.value), band = Number(refs.band.value);
		if (!Number.isFinite(difficulty) || difficulty < 0 || difficulty > 1 || !Number.isFinite(band) || band < 0 || band > 1) throw new Error('Difficulty and tolerance must be within 0..1.');
		draft.target = { difficulty, band, balance: refs.balance.checked };
		model.math.validateDesign(draft);
	}
	function report(d, a, heading = '') {
		const recommendations = model.math.recommend(a, d);
		const lines = [heading, model.math.report(model.math.makeLevelFromPreset(d), a, d), '',
			'Balance estimates are heuristic; only completed subset searches certify exclusion.',
			'Completion is a player-model assumption, not a probability calibrated from players.', '', 'Recommendations (not applied):'];
		for (const r of recommendations) lines.push(`• ${r.title}: ${r.detail}`);
		if (!recommendations.length) lines.push('None for the current rules.');
		refs.report.textContent = lines.filter(line => line !== undefined).join('\n');
	}
	function attempt(fn) {
		try { fn(); } catch (error) { refs.report.textContent = error.message; }
	}
	refs.capture.addEventListener('click', () => attempt(() => {
		draft = model.capture(actions.snapshot());
		build(); invalidate(); readTarget();
		report(draft, model.inspect(draft), 'Current lab slider values captured as the prescribed optimum. Previous target replaced only when you apply a proposal.');
		proposal = model.math.cloneDesign(draft); refs.apply.disabled = !model.legal(proposal);
	}));
	refs.analyze.addEventListener('click', () => attempt(() => {
		readTarget(); proposal = model.math.cloneDesign(draft);
		report(draft, model.inspect(draft)); refs.apply.disabled = !model.legal(proposal);
	}));
	refs.tune.addEventListener('click', async () => {
		try {
			readTarget(); running = true; refs.fields.disabled = true; actions.busy(true);
			const result = await model.tune(draft, async (n, budget) => {
				refs.report.textContent = `Searching unlocked fields… ${n}/${budget} candidates. Story locks remain fixed.`;
				await new Promise(resolve => setTimeout(resolve, 0));
			});
			proposal = result.design;
			const edits = result.changes.map(c => `Scene ${c.point}, ${labels[c.key]}: ${c.from} → ${c.to}`).join('\n');
			report(proposal, result.analysis, `${result.reason}. Evaluated ${result.evaluations} candidates.\n${edits || 'No fields changed.'}\nReview, then apply explicitly.`);
			refs.apply.disabled = !model.legal(proposal);
		} catch (error) { proposal = null; refs.apply.disabled = true; refs.report.textContent = error.message; }
		finally { running = false; refs.fields.disabled = false; actions.busy(false); }
	});
	refs.apply.addEventListener('click', () => attempt(() => {
		if (!proposal || !actions.install(proposal)) return;
		draft = model.math.cloneDesign(proposal); build();
		refs.report.textContent += '\nApplied to the lab. Use Show solution → Apply solution to verify the stored witness, or Play to try it.';
	}));
	for (const input of [refs.difficulty, refs.band, refs.balance]) input.addEventListener('change', invalidate);
	function status(engine, blocked) {
		refs.fields.disabled = blocked || running || engine !== '1-b';
		refs.status.textContent = engine !== '1-b' ? 'Select engine 1-b to author curves.' : blocked && !running ? 'Return to the lab and finish any active search to author curves.' : 'Each lab column is one scene/time point. Captured drafts survive lab changes until recaptured.';
	}
	return { status };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { playgroundDesignerView };
