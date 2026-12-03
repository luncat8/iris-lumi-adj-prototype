// owns: headless UI smoke (L1): page scripts on a permissive DOM stub; toolbar, hint modes, turn flow to finale, minigame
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
check('toolbar_click', () => {
	const buttons = find(els.toolbar, 'button');
	for (const b of buttons) b.listeners.click();
	return `buttons=${buttons.length}`;
});
check('hint_modes', () => {
	const sel = find(els.turnbar, 'select')[1];
	for (const m of ['result', 'adj', 'off']) {
		sel.value = m;
		sel.listeners.change();
	}
});
check('turn_to_finale', () => {
	const game = page.get('game');
	const sel = find(els.turnbar, 'select')[0];
	sel.value = 'turn';
	sel.listeners.change();
	const next = find(els.turnbar, 'button')[0];
	let clicks = 0;
	while (game.cursor < game.level.N - 1 || game.phase < 3) {
		next.listeners.click();
		if (++clicks > 200) throw new Error('turn flow stuck');
	}
	next.listeners.click();
	const again = find(els.overlay, 'button').pop();
	again.listeners.click();
	return `clicks=${clicks} cursor_after_new=${game.cursor}`;
});
check('minigame', () => {
	const game = page.get('game');
	const mg = find(els.turnbar, 'button')[1];
	mg.listeners.click();
	page.get('mgStop').stop();
	return `cursor=${game.cursor} phase=${game.phase}`;
});
console.log(`fails=${fails}`);
process.exitCode = fails ? 1 : 0;
