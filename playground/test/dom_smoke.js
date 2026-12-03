// owns: headless UI smoke (L1): page scripts on a permissive DOM stub; boot, toolbar, engine switch, subpoints
// edit for: stub surface, exercised actions

const { loadPage } = require('../experiments/load.js');

// any property is a callable stub; numbers coerce to 0; listeners and set values are kept
function stub(tag) {
	const store = { tagName: tag, children: [], listeners: {} };
	const fn = function () { return stub(); };
	return new Proxy(fn, {
		get(t, k) {
			if (k in store) return store[k];
			if (k === Symbol.toPrimitive) return () => 0;
			if (k === 'addEventListener') return (type, cb) => { store.listeners[type] = cb; };
			if (k === 'appendChild' || k === 'append') return (...els) => { store.children.push(...els); return els[0]; };
			if (k === 'getContext') return () => stub('ctx');
			if (k === 'measureText') return () => ({ width: 10 });
			return stub();
		},
		set(t, k, v) { store[k] = v; return true; },
		apply() { return stub(); },
	});
}

const els = {};
const document = {
	getElementById: id => els[id] || (els[id] = stub(id)),
	createElement: tag => stub(tag),
};
const window = { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };
function Option() { return stub('option'); }
const performance = { now: () => Date.now() };
const requestAnimationFrame = () => 1, cancelAnimationFrame = () => {};
let fails = 0;

function check(name, fn) {
	try {
		const detail = fn();
		console.log(`check=${name} ok=1${detail ? ' ' + detail : ''}`);
	} catch (e) {
		fails++;
		console.log(`check=${name} ok=0 error=${JSON.stringify(e.message)}`);
	}
}

function find(root, tag) {
	const out = [];
	const walk = el => {
		if (typeof el !== 'function') return;
		if (el.tagName === tag) out.push(el);
		for (const c of el.children) walk(c);
	};
	walk(root);
	return out;
}

let page;
check('boot', () => {
	page = loadPage({ document, window, Option, performance, requestAnimationFrame, cancelAnimationFrame, Math });
});

check('toolbar_buttons', () => {
	const buttons = find(els.toolbar, 'button');
	for (const b of buttons) b.listeners.click();
	return `buttons=${buttons.length}`;
});

check('slider_edit', () => {
	const inputs = find(els.grid, 'input');
	for (const inp of inputs) if (inp.listeners.input) inp.listeners.input();
	return `inputs=${inputs.length}`;
});

check('engine_switch', () => {
	const sel = find(els.toolbar, 'select')[0];
	for (const id of ['1-b', '1-c·a', '2-qwen', '2-claude', '1-e']) {
		sel.value = id;
		sel.listeners.change();
	}
	return `switched`;
});

check('subpoints_toggle', () => {
	const toggles = find(els.toolbar, 'button').filter(b => /3rd @30%/.test(b.textContent || ''));
	for (const t of toggles) t.listeners.click();
	return `toggles=${toggles.length}`;
});

check('curve_toggles', () => {
	const toggles = find(els.toolbar, 'button').filter(b => /^c[123]$/.test(b.textContent || ''));
	for (const t of toggles) t.listeners.click();
	return `toggles=${toggles.length}`;
});

check('seed_change', () => {
	const seed = find(els.toolbar, 'input')[0];
	seed.value = '99';
	seed.listeners.change();
	return `seed=99`;
});

console.log(`fails=${fails}`);
process.exitCode = fails ? 1 : 0;
