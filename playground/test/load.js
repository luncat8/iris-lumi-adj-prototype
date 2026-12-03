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
	return vm.runInContext('({ engine: playground1b, evidence: playground1bEvidence, subpoints: playgroundSubpoints, makeLevel, simulate, sequentialFit, zeroParams, colors: playgroundLossColor })', context);
}

module.exports = { playgroundTestLoad, testRoot };
