// owns: playground toolbar — engine/seed/base/subpoints, auto suite, curve toggles, badge, status
// edit for: buttons, badge logic

const PG_AUTO = [
	{ mask: 1, label: '1st' }, { mask: 2, label: '2nd' }, { mask: 4, label: '3rd' },
	{ mask: 3, label: '1+2' }, { mask: 5, label: '1+3' }, { mask: 6, label: '2+3' }, { mask: 7, label: 'all' },
];
const PG_CURVES = [['c1', 'c1'], ['c2', 'c2'], ['c3', 'c3']];

const pgToolbar = {
	engine: null, seed: null, base: null, subpoints: null,
	badge: null, status: null, note: '', curveBtns: [],
};

function toolbarBuild(root, statusEl, act) {
	pgToolbar.status = statusEl;
	const eng = toolbarGroup(root, 'engine');
	pgToolbar.engine = document.createElement('select');
	for (const e of registry.list) pgToolbar.engine.append(new Option(e.title, e.id));
	pgToolbar.engine.addEventListener('change', () => act.engine(pgToolbar.engine.value));
	eng.appendChild(pgToolbar.engine);

	const lv = toolbarGroup(root, 'level');
	pgToolbar.seed = document.createElement('input');
	pgToolbar.seed.type = 'number';
	pgToolbar.seed.style.width = '70px';
	pgToolbar.seed.title = 'seed: same seed gives the same level';
	pgToolbar.seed.addEventListener('change', () => act.seed(pgToolbar.seed.value));
	lv.appendChild(pgToolbar.seed);
	toolbarButton(lv, 'new', 'new level from seed', act.new);
	pgToolbar.base = document.createElement('select');
	pgToolbar.base.style.display = 'none';
	pgToolbar.base.addEventListener('change', () => act.base(pgToolbar.base.value));
	lv.appendChild(pgToolbar.base);

	const sp = toolbarGroup(root, 'subpoints');
	pgToolbar.subpoints = toolbarToggle(sp, '3rd @30%', 'cut type-3 points to ~30% usable (seeded)', act.subpoints);

	const sol = toolbarGroup(root, '');
	toolbarButton(sol, 'reset', 'all controls to rest', act.reset);
	toolbarButton(sol, 'show solution', 'load the controls that generated the target', act.solution);

	const au = toolbarGroup(root, 'auto');
	for (const a of PG_AUTO) toolbarButton(au, a.label, 'auto-solve using only these adj types', () => act.auto(a.mask));
	toolbarButton(au, 'human-like', 'player playthrough (1-e) or full auto (others)', act.human);

	const cu = toolbarGroup(root, 'curves');
	for (const [key, label] of PG_CURVES) {
		const b = toolbarToggle(cu, label, 'show this influence curve', (on) => act.curve(key, on));
		pgToolbar.curveBtns.push({ key, b });
	}

	const bd = toolbarGroup(root, '');
	pgToolbar.badge = document.createElement('span');
	bd.appendChild(pgToolbar.badge);
}

function toolbarGroup(root, label) {
	const g = document.createElement('div');
	g.className = 'pg-group';
	if (label) g.append(label + ':');
	root.appendChild(g);
	return g;
}

function toolbarButton(parent, label, title, fn) {
	const b = document.createElement('button');
	b.textContent = label;
	b.title = title;
	b.addEventListener('click', fn);
	parent.appendChild(b);
	return b;
}

function toolbarToggle(parent, label, title, fn) {
	const b = toolbarButton(parent, label, title, () => {
		const on = !b.classList.contains('on');
		b.classList.toggle('on', on);
		fn(on);
	});
	return b;
}

function toolbarSync(engine, seed, baseMode, subpoints) {
	pgToolbar.engine.value = engine.id;
	pgToolbar.seed.value = seed;
	const modes = engine.baseModes || [];
	pgToolbar.base.style.display = modes.length > 1 ? '' : 'none';
	pgToolbar.base.textContent = '';
	for (const m of modes) pgToolbar.base.append(new Option(m, m));
	pgToolbar.base.value = baseMode;
	pgToolbar.subpoints.classList.toggle('on', subpoints);
	for (const { key, b } of pgToolbar.curveBtns) {
		b.classList.toggle('on', pgChart.view[key]);
	}
}

function toolbarBadge(engine, subpoints) {
	if (subpoints && engine.verifiable) return { cls: 'pg-badge-amber', text: 'not guaranteed (subpoints on)' };
	if (engine.verifiable) return { cls: 'pg-badge-green', text: 'certified' };
	return { cls: 'pg-badge-amber', text: 'best-effort, not certified' };
}

function toolbarRefresh(engine, ev, seed, baseMode, subpoints) {
	const b = toolbarBadge(engine, subpoints);
	pgToolbar.badge.className = b.cls;
	pgToolbar.badge.textContent = b.text;
	pgToolbar.badge.title = engine.diligence;
	const N = engine.N;
	let solved = 0, max = 0;
	for (let x = 0; x < N; x++) {
		const e = Math.abs(ev.result[x] - engine.session.target[x]);
		if (e <= engine.tol) solved++;
		if (e > max) max = e;
	}
	pgToolbar.status.textContent =
		`engine=${engine.id} seed=${seed} base=${baseMode} solved=${(solved / N).toFixed(2)} max=${max.toFixed(3)} tol=${engine.tol} ${pgToolbar.note}`;
}

function toolbarNote(text) { pgToolbar.note = text; }

if (typeof module !== 'undefined') module.exports = { toolbarBuild, toolbarSync, toolbarRefresh, toolbarNote, pgToolbar };
