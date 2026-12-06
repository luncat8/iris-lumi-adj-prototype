// owns: curated lab example catalogue, exact capability validation and preset matching
// edit for: adding or retiring examples, preview text

const playgroundPresetKeys = ['engine', 'seed', 'points', 'stage', 'task', 'subpoints'];

function playgroundPresets() {
	return [
		{ id: 'b-wave-filter', title: '1-b · Wave and filter', summary: 'Twelve points with all three tools. Early slope choices grow waves that later filters must catch.', engine: '1-b', seed: 20261203, points: 12, stage: 3, task: 'curve', subpoints: false },
		{ id: 'b-impulse-warmup', title: '1-b · Impulse warm-up', summary: 'Eight points, impulses only. Each impulse leaves a lasting tail, so later points inherit earlier offsets.', engine: '1-b', seed: 7, points: 8, stage: 1, task: 'curve', subpoints: false },
		{ id: 'b-straight-line', title: '1-b · Straight line', summary: 'The target is a straight line: cancel every wave you start, the trend has to stay constant.', engine: '1-b', seed: 1203, points: 12, stage: 3, task: 'line', subpoints: false },
		{ id: 'b-sparse-filter', title: '1-b · Sparse filters', summary: 'Sixteen points, but only a seeded 30% offer the 3rd filter. Waves must be planned around the gaps.', engine: '1-b', seed: 4242, points: 16, stage: 3, task: 'curve', subpoints: true },
		{ id: 'a-stabilizer', title: '1-a · Stabilizer', summary: 'Twelve single-sample points with fractional steps. The stabilizer holds the shift the earlier points built.', engine: '1-a', seed: 20261203, points: 12, stage: 3, task: 'curve', subpoints: false },
		{ id: 'e-damp-trim', title: '1-e · Damp and trim', summary: 'Twenty-four points with four controls each where available: damping absorbs past transients, trim sets the level.', engine: '1-e', seed: 20261203, points: 24, stage: 3, task: 'curve', subpoints: false },
		{ id: 'c-additive', title: '1-c A · Additive kernels', summary: 'Sixteen points whose effects simply add up: a clean place to read each tool’s kernel.', engine: '1-cA', seed: 20261203, points: 16, stage: 3, task: 'curve', subpoints: false },
		{ id: 'c-state-damping', title: '1-c B · Carried state', summary: 'Sixteen points with self-amplifying drift: a small early slope becomes a large late error.', engine: '1-cB', seed: 20261203, points: 16, stage: 3, task: 'curve', subpoints: false },
		{ id: 'c-coarse-fine', title: '1-c C · Coarse to fine', summary: 'Sixteen points; the 3rd control trims only its own sample, so shape early and polish late.', engine: '1-cC', seed: 20261203, points: 16, stage: 3, task: 'curve', subpoints: false },
		{ id: 'qwen-long-wave', title: 'qwen · Long wave', summary: 'Forty points in a windowed view: diverging waves travel far before a filter can calm them.', engine: 'qwen', seed: 20261203, points: 40, stage: 3, task: 'curve', subpoints: false },
	];
}

// exact on purpose: the toolbar may round a custom request to the nearest supported
// option, but a named example that silently changed would no longer be that example
function playgroundPresetCheck(preset, engines) {
	const engine = engines.find(item => item.id === preset.engine);
	if (!engine) return `unknown engine ${preset.engine}`;
	const caps = engine.capabilities;
	if (!Number.isInteger(preset.seed) || preset.seed < 0 || preset.seed > 4294967295) return `seed ${preset.seed} is not an unsigned 32-bit integer`;
	if (!caps.pointCounts.includes(preset.points)) return `${engine.id} has no ${preset.points}-point mode`;
	if (!caps.tasks.includes(preset.task)) return `${engine.id} has no ${preset.task} task`;
	if (![1, 2, 3].includes(preset.stage) || (!caps.stages && preset.stage !== 3)) return `${engine.id} has no stage ${preset.stage}`;
	if (preset.subpoints && (!caps.subpoints || preset.stage < 3)) return `${engine.id} has no sparse 3rd mode at stage ${preset.stage}`;
	return '';
}

function playgroundPresetMatch(presets, config) {
	if (config.designer) return null;
	return presets.find(preset => playgroundPresetKeys.every(key => preset[key] === config[key])) || null;
}

function playgroundPresetConfig(preset) {
	const config = {};
	for (const key of playgroundPresetKeys) config[key] = preset[key];
	return config;
}

if (typeof module !== 'undefined') module.exports = { playgroundPresets, playgroundPresetCheck, playgroundPresetMatch, playgroundPresetConfig };
