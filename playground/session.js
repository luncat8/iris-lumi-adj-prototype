// owns: active playground session, explore/play mode, actions and render orchestration
// edit for: generation/reset rules, fitting lifecycle, edit gating, adapter/GUI coordination

function playgroundSession() {
	let ui, catalogue, presets, engine, session;
	let config = { engine: '1-b', seed: 20261203, points: 12, stage: 3, task: 'curve', subpoints: false };
	let reveal = false, activeX = null, busy = false, playing = false;
	const play = playgroundPlay();
	function render() {
		if (!session) return;
		const chapters = playing ? play : null;
		ui.chart.draw(session, ui.toolbar.visibility, activeX);
		ui.grid.layout(ui.chart.geometry);
		ui.grid.update(session, reveal && !playing, activeX, chapters);
		ui.toolbar.mode(playing, play.active && !playing);
		if (ui.designer) ui.designer.status(engine.id, playing || busy);
		const preset = playgroundPresetMatch(presets, config);
		ui.play.update(chapters, preset ? preset.title : `Custom · ${engine.title} · seed ${config.seed}`);
		return ui.toolbar.update(session, reveal);
	}
	// a new session always discards the old attempt: chapter state belongs to one target
	function build(selected, next) {
		try {
			const created = selected.create(next.seed, next);
			engine = selected; session = created; config = next;
			reveal = false; activeX = null; playing = false; play.stop();
			ui.chart.configure(session);
			ui.grid.build(session);
			ui.toolbar.configure(config, engine, session);
			ui.toolbar.message('');
			render();
			return true;
		} catch (error) {
			ui.toolbar.message(`Could not create level: ${error.message}`, true);
			return false;
		}
	}
	function configure(next) {
		if (busy) return;
		const selected = catalogue.find(item => item.id === next.engine);
		if (!selected) return;
		const caps = selected.capabilities;
		if (!caps.stages) next.stage = 3;
		if (!caps.tasks.includes(next.task)) next.task = caps.tasks[0];
		if (!caps.pointCounts.includes(next.points)) next.points = caps.pointCounts.reduce((best, item) => Math.abs(item - next.points) < Math.abs(best - next.points) ? item : best);
		build(selected, next);
	}
	function load(id) {
		if (busy) return false;
		const preset = presets.find(item => item.id === id);
		if (!preset) return false;
		const error = playgroundPresetCheck(preset, catalogue);
		if (error) { ui.toolbar.message(`Example unavailable: ${error}.`, true); return false; }
		return build(catalogue.find(item => item.id === preset.engine), playgroundPresetConfig(preset));
	}
	function startPlay(id) {
		if (busy) return;
		if (!(id === 'custom' ? build(engine, { ...config }) : load(id))) return;
		play.start(engine, session);
		playing = true; activeX = session.points[0];
		render();
		ui.play.focus();
	}
	function resume() {
		if (busy || !play.active) return;
		playing = true; activeX = session.points[play.chapter];
		render();
		ui.play.focus();
	}
	function leave() {
		playing = false;
		render();
	}
	function evaluate() {
		engine.evaluate(session);
		if (play.active) play.refresh();
	}
	// lab tools may still change a suspended attempt; the summary reports it as assisted
	function touch() { if (play.active && !playing) play.markAssisted(); }
	function boot(views, engines, examples) {
		ui = views; catalogue = engines; presets = examples;
		ui.toolbar.engines(catalogue);
		ui.toolbar.presets(presets);
		configure(config);
	}
	function change(control, value) {
		if (busy || !control.enabled || (playing && !play.editable(control))) return;
		touch();
		control.value = value;
		evaluate();
		ui.toolbar.message('');
		render();
	}
	function activate(x) {
		if (activeX === x) return;
		activeX = x;
		render();
	}
	function chapter(x) {
		if (!playing) { activate(x); return; }
		play.goto(session.points.indexOf(x));
		activeX = session.points[play.chapter];
		render();
	}
	function seal() {
		if (!playing) return;
		play.next();
		activeX = session.points[play.chapter];
		render();
	}
	function resetChapter() { if (playing && play.reset()) render(); }
	function reset() {
		if (busy) return;
		touch();
		for (const control of session.controls) control.value = 0;
		evaluate();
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
		touch();
		for (const control of session.controls) control.value = control.enabled ? control.solution : 0;
		evaluate();
		ui.toolbar.message('Stored solution applied.');
		render();
	}
	function fit(mask, strategy) {
		if (busy || playing) return;
		touch();
		designerBusy(true);
		ui.toolbar.message(strategy === 'human' ? 'Searching left to right…' : 'Searching stepped controls…');
		setTimeout(async () => {
			try {
				const start = performance.now();
				await engine.fit(session, mask, strategy, yieldControl);
				evaluate();
				const max = render();
				ui.toolbar.message(`${strategy === 'human' ? 'Human-like (left-to-right)' : 'Best-effort (left-to-right + refinement)'}: max |Δ| ${max.toFixed(3)} · ${Math.round(performance.now() - start)} ms. ${max < session.tolerance ? 'Target matched.' : 'Not a proof of impossibility.'}`);
			} catch (error) {
				ui.toolbar.message(`Search failed: ${error.message}`, true);
			} finally {
				designerBusy(false);
			}
		}, 20);
	}
	function yieldControl() {
		return new Promise(resolve => setTimeout(resolve, 0));
	}
	function designerBusy(value) {
		busy = value; ui.toolbar.busy(value);
		if (ui.designer) ui.designer.status(engine.id, playing || busy);
	}
	function designerSnapshot() {
		if (busy || playing) throw new Error('Return to the lab and wait for fitting to finish.');
		return { engine: engine.id, seed: config.seed, task: config.task, points: Array.from(session.points),
			controls: session.controls.map(c => ({ ...c })), quality: session.designer?.preset.mg.map(m => m.solve) };
	}
	function designerInstall(design) {
		if (busy || playing) return false;
		return build(catalogue.find(item => item.id === '1-b'), { engine: '1-b', seed: design.seed,
			points: design.points, stage: 3, task: design.task, subpoints: false, designer: playgroundDesigner().cloneDesign(design) });
	}
	function newLevel() {
		const random = new Uint32Array(1);
		crypto.getRandomValues(random);
		configure({ ...config, seed: random[0] });
	}
	return { boot, configure, load, startPlay, resume, leave, change, activate, chapter, seal, resetChapter, reset, toggleSolution, apply, fit, newLevel, render, designerSnapshot, designerInstall, designerBusy };
}

if (typeof module !== 'undefined') module.exports = { playgroundSession };
