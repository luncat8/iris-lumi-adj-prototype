// owns: active playground session, actions and render orchestration
// edit for: generation/reset rules, fitting lifecycle, adapter/GUI coordination

function playgroundSession() {
	let ui, catalogue, engine, session;
	let config = { engine: '1-b', seed: 20261203, points: 12, stage: 3, task: 'curve', subpoints: false };
	let reveal = false, activeX = null, busy = false;
	function render() {
		if (!session) return;
		ui.chart.draw(session, ui.toolbar.visibility, activeX);
		ui.grid.layout(ui.chart.geometry);
		ui.grid.update(session, reveal, activeX);
		return ui.toolbar.update(session, reveal);
	}
	function configure(next) {
		if (busy) return;
		const selected = catalogue.find(item => item.id === next.engine);
		if (!selected) return;
		const caps = selected.capabilities;
		if (!caps.stages) next.stage = 3;
		if (!caps.tasks.includes(next.task)) next.task = caps.tasks[0];
		if (!caps.pointCounts.includes(next.points)) next.points = caps.pointCounts.reduce((best, item) => Math.abs(item - next.points) < Math.abs(best - next.points) ? item : best);
		try {
			const created = selected.create(next.seed, next);
			engine = selected; session = created; config = next;
			reveal = false; activeX = null;
			ui.chart.configure(session);
			ui.grid.build(session);
			ui.toolbar.configure(config, engine, session);
			ui.toolbar.message('');
			render();
		} catch (error) {
			ui.toolbar.message(`Could not create level: ${error.message}`, true);
		}
	}
	function boot(views, engines) {
		ui = views; catalogue = engines;
		ui.toolbar.engines(catalogue);
		configure(config);
	}
	function change(control, value) {
		if (busy || !control.enabled) return;
		control.value = value;
		engine.evaluate(session);
		ui.toolbar.message('');
		render();
	}
	function activate(x) {
		if (activeX === x) return;
		activeX = x;
		render();
	}
	function reset() {
		if (busy) return;
		for (const control of session.controls) control.value = 0;
		engine.evaluate(session);
		ui.toolbar.message('');
		render();
	}
	function toggleSolution() {
		if (busy) return;
		reveal = !reveal;
		render();
	}
	function apply() {
		if (busy) return;
		for (const control of session.controls) control.value = control.enabled ? control.solution : 0;
		engine.evaluate(session);
		ui.toolbar.message('Stored solution applied.');
		render();
	}
	function fit(mask, strategy) {
		if (busy) return;
		busy = true;
		ui.toolbar.busy(true);
		ui.toolbar.message(strategy === 'human' ? 'Searching left to right…' : 'Searching stepped controls…');
		setTimeout(async () => {
			try {
				const start = performance.now();
				await engine.fit(session, mask, strategy, yieldControl);
				engine.evaluate(session);
				const max = render();
				ui.toolbar.message(`${strategy === 'human' ? 'Human-like (left-to-right)' : 'Best-effort (left-to-right + refinement)'}: max |Δ| ${max.toFixed(3)} · ${Math.round(performance.now() - start)} ms. ${max < session.tolerance ? 'Target matched.' : 'Not a proof of impossibility.'}`);
			} catch (error) {
				ui.toolbar.message(`Search failed: ${error.message}`, true);
			} finally {
				busy = false;
				ui.toolbar.busy(false);
			}
		}, 20);
	}
	function yieldControl() {
		return new Promise(resolve => setTimeout(resolve, 0));
	}
	function newLevel() {
		const random = new Uint32Array(1);
		crypto.getRandomValues(random);
		configure({ ...config, seed: random[0] });
	}
	return { boot, configure, change, activate, reset, toggleSolution, apply, fit, newLevel, render };
}

if (typeof module !== 'undefined') module.exports = { playgroundSession };
