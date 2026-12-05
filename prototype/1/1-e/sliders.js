// owns: control grid under the plot: point header row and one slider row per skin control
// edit for: widget kinds, grid layout, value display

const SLIDERS_LABEL_W = 60;
const slidersDom = { root: null, head: [], rows: [] };

function slidersBuild(game, root, onEdit) {
	const N = game.level.N;
	slidersDom.root = root;
	slidersDom.head.length = 0;
	slidersDom.rows.length = 0;
	root.textContent = '';
	root.style.gridTemplateColumns = `${SLIDERS_LABEL_W}px repeat(${N}, 1fr)`;
	slidersLabel(root, game.skin.cards ? 'stop' : 'x');
	for (let x = 0; x < N; x++) {
		const h = document.createElement('div');
		h.className = 'hx';
		h.textContent = game.skin.cards ? x + 1 : x;
		root.appendChild(h);
		slidersDom.head.push(h);
	}
	for (const ct of game.skin.controls) slidersRow(game, root, ct, onEdit);
}

function slidersLabel(root, text) {
	const el = document.createElement('div');
	el.className = 'lab';
	el.textContent = text;
	root.appendChild(el);
}

function slidersRow(game, root, ct, onEdit) {
	const cells = [];
	slidersLabel(root, ct.label);
	for (let x = 0; x < game.level.N; x++) {
		const cell = document.createElement('div');
		const input = document.createElement(ct.widget === 'card' || ct.choices ? 'select' : 'input');
		const val = document.createElement('span');
		cell.className = 'cell';
		if (ct.widget === 'card') {
			for (let i = 0; i < game.skin.cards.length; i++) {
				const card = game.skin.cards[i], option = new Option(card.name, i - 3);
				option.title = card.flavour;
				input.append(option);
			}
		} else if (ct.choices) {
			for (let i = 0; i < ct.choices.length; i++) input.append(new Option(ct.choices[i], ctrlValue(ct, i)));
		} else {
			input.type = 'range';
			input.min = ct.min; input.max = ct.max; input.step = ct.step;
		}
		input.title = ct.ends || ct.label;
		input.addEventListener('input', () => {
			game.ctrl[ct.id][x] = parseFloat(input.value);
			onEdit(x);
		});
		cell.append(input, val);
		root.appendChild(cell);
		cells.push({ cell, input, val });
	}
	slidersDom.rows.push({ ct, cells });
}

function slidersFormat(ct, v) {
	if (v === 0 || ct.step >= 1) return v.toFixed(0);
	return v.toFixed(2).replace(/^(-?)0\./, '$1.');
}

function slidersRefresh(game) {
	const N = game.level.N, V = turnVisible(game);
	for (let x = 0; x < N; x++) {
		const l = levelPointLoss(game, x), h = slidersDom.head[x];
		h.style.background = x < V ? lossColor(l) : '#2a2e37';
		h.style.color = x >= V ? '#666' : l < 1 ? '#062' : '#200';
		h.style.outline = x === game.cursor ? '2px solid #ddd' : '';
	}
	for (const row of slidersDom.rows) {
		for (let x = 0; x < N; x++) slidersCell(game, row.ct, row.cells[x], x);
	}
}

function slidersCell(game, ct, c, x) {
	const v = game.ctrl[ct.id][x], open = turnEditable(game, ct.type, x);
	c.input.value = ct.choices ? ctrlSnap(ct, v) : v;
	c.input.disabled = !open;
	c.cell.classList.toggle('locked', !open);
	c.val.textContent = ct.widget === 'card' ? game.skin.cards[v + 3].flavour : ct.choices ? '' : slidersFormat(ct, ct.scale ? v * ct.scale : v) + (ct.suffix || '');
	c.val.style.color = v === (ct.def || 0) ? '#666' : '#eee';
}

if (typeof module !== 'undefined') module.exports = { slidersBuild, slidersRefresh };
