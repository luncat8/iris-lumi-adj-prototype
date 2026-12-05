// owns: toolbar (level, solution, auto-solve helpers, curve toggles) and the status line
// edit for: debug helper buttons, status text

const TOOLBAR_AUTO = [
	{ mask: 1, label: '1st' }, { mask: 2, label: '2nd' }, { mask: 4, label: '3rd' },
	{ mask: 3, label: '1+2' }, { mask: 5, label: '1+3' }, { mask: 6, label: '2+3' }, { mask: 7, label: 'all' },
];
const TOOLBAR_CURVES = [['c1', 'c1'], ['c2', 'c2'], ['c3', 'c3'], ['beat', 'beat']];

const toolbarDom = { skin: null, seed: null, base: null, status: null, note: '', sum: null };

function toolbarBuild(root, statusEl, act) {
	toolbarDom.status = statusEl;
	toolbarDom.sum = levelSummaryCreate();
	const lv = toolbarGroup(root, 'level');
	toolbarDom.skin = document.createElement('select');
	toolbarDom.skin.title = 'choose a skin';
	toolbarDom.skin.append(new Option('Debug', 'debug'), new Option('Gold Hunt', 'gold'), new Option('Photo Album', 'photo'));
	toolbarDom.skin.addEventListener('change', () => act.level(toolbarSeed()));
	lv.appendChild(toolbarDom.skin);
	toolbarDom.seed = document.createElement('input');
	toolbarDom.seed.type = 'number';
	toolbarDom.seed.style.width = '70px';
	toolbarDom.seed.title = 'seed: same seed gives the same level';
	toolbarDom.seed.addEventListener('change', () => act.level(toolbarSeed()));
	lv.appendChild(toolbarDom.seed);
	toolbarButton(lv, 'new random', 'random seed', () => act.level(1 + Math.floor(Math.random() * 99999)));
	toolbarDom.base = document.createElement('select');
	toolbarDom.base.title = 'initial curve';
	toolbarDom.base.append(new Option('flat base', 'flat'), new Option('walk base', 'walk'));
	toolbarDom.base.addEventListener('change', () => act.level(toolbarSeed()));
	lv.appendChild(toolbarDom.base);
	const sol = toolbarGroup(root, '');
	toolbarButton(sol, 'show solution', 'load the controls that generated the target', act.solution);
	toolbarButton(sol, 'reset', 'all controls to rest', act.reset);
	const au = toolbarGroup(root, 'auto');
	for (const a of TOOLBAR_AUTO) toolbarButton(au, a.label, 'greedy auto-solve using only these adj types', () => act.auto(a.mask, a.label));
	toolbarButton(au, 'human-like', 'player playthrough: 1st, 2nd, 3rd per point, accept small gaps, retry once, back-1 for big gaps', () => act.human());
	const cu = toolbarGroup(root, 'curves');
	for (const [key, label] of TOOLBAR_CURVES) toolbarToggle(cu, label, key, act.redraw);
}

function toolbarGroup(root, label) {
	const g = document.createElement('div');
	g.className = 'group';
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

function toolbarToggle(parent, label, key, redraw) {
	const b = toolbarButton(parent, label, 'show this curve', () => {
		plotView[key] = !plotView[key];
		b.classList.toggle('on', plotView[key]);
		redraw();
	});
	b.classList.toggle('on', plotView[key]);
}

function toolbarSeed() {
	return Math.max(1, parseInt(toolbarDom.seed.value, 10) || 1);
}

function toolbarSkin() {
	if (toolbarDom.skin.value === 'gold') return skinGold;
	if (toolbarDom.skin.value === 'photo') return skinPhoto;
	return skinDebug;
}

function toolbarBaseMode() {
	return toolbarDom.base.value;
}

function toolbarSync(game) {
	toolbarDom.seed.value = game.level.seed;
	toolbarDom.skin.value = game.skin.id;
	toolbarDom.base.value = game.level.baseMode;
}

function toolbarNote(text) {
	toolbarDom.note = text;
}

function toolbarStatus(game) {
	const s = levelSummary(game, toolbarDom.sum, turnVisible(game));
	toolbarDom.status.textContent = `points=${s.points}  solved=${s.solved.toFixed(2)}  band1=${s.band[0].toFixed(3)}  band2=${s.band[1].toFixed(3)}  band3=${s.band[2].toFixed(3)}  max=${s.max.toFixed(3)}  tol=${game.level.tol}  ${toolbarDom.note}`;
}

if (typeof module !== 'undefined') module.exports = { toolbarBuild, toolbarStatus, toolbarSync };
