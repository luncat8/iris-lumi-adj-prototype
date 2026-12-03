// owns: loading the playground page scripts into one node vm context in index.html order
// edit for: script discovery, context globals

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');

function pageScripts() {
	const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
	return [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
}

// top-level const/let live in the shared script scope, so callers read them through get()
function loadPage(globals) {
	const ctx = vm.createContext(Object.assign({ console }, globals));
	for (const src of pageScripts()) {
		vm.runInContext(fs.readFileSync(path.join(ROOT, src), 'utf8'), ctx, { filename: src });
	}
	return { ctx, get: expr => vm.runInContext(expr, ctx) };
}

module.exports = { loadPage, pageScripts };
