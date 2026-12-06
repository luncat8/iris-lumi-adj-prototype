// owns: root HTML-derived classic-script test loader
// edit for: shared VM context and adapter API exposure

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const testRoot = path.resolve(__dirname, '../..');

function playgroundTestLoad() {
	const html = fs.readFileSync(path.join(testRoot, 'index.html'), 'utf8');
	const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
	const context = vm.createContext({ console, performance });
	for (const script of scripts) {
		if (script === 'playground/main.js') continue;
		vm.runInContext(fs.readFileSync(path.join(testRoot, script), 'utf8'), context, { filename: script });
	}
	return vm.runInContext('({ goldEngine: goldRiverEngine(), presets: playgroundPresets(), presetCheck: playgroundPresetCheck, presetMatch: playgroundPresetMatch, presetConfig: playgroundPresetConfig, play: playgroundPlay, registry: playgroundEngines(), engines: { "1-b": playground1b, "1-a": playground1a, "1-e": playground1e, "1-cA": playground1cA, "1-cB": playground1cB, "1-cC": playground1cC, "qwen": playgroundQwen }, engine: playground1b, evidence: playground1bEvidence, oneAEvidence: playground1aEvidence, oneEEvidence: playground1eEvidence, oneCEvidence: playground1cEvidence, oneQwenEvidence: playgroundQwenEvidence, oneQwenGenerate: Q3_generatePuzzle, oneQwenCompute: (a1, a2, a3, base) => Q3_computeCurves(a1, a2, a3, base).result, oneQwenN: Q3_N, oneQwenUnlock3: Q3_UNLOCK3, oneQwenMulberry: mulberry32, subpoints: playgroundSubpoints, makeLevel, simulate, sequentialFit, humanFit, zeroParams, puzzle: generatePuzzle, oneAEvaluate: evaluate, oneAClean: clean, oneACheckOnly1: checkOnly1, colors: playgroundLossColor, oneCConfig: CONTROL_CONFIG, oneCGenerate: generateTarget, oneCModels: { a: getModel("a"), b: getModel("b"), c: getModel("c") } })', context);
}

module.exports = { playgroundTestLoad, testRoot };
