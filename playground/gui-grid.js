// owns: slider grid — one column per gridX, rows per control; locked cells; color-loss value readout
// edit for: grid layout, widget kinds

const PG_LABEL_W = 56;
const pgGrid = { root: null, head: [], rows: [] };

function gridBuild(engine, root, onEdit) {
	pgGrid.root = root;
	pgGrid.head.length = 0;
	pgGrid.rows.length = 0;
	root.textContent = '';
	const cols = engine.gridXs.length;
	root.style.gridTemplateColumns = `${PG_LABEL_W}px repeat(${cols}, 1fr)`;
	gridLabel(root, 'x');
	for (let i = 0; i < cols; i++) {
		const h = document.createElement('div');
		h.className = 'pg-hx';
		h.textContent = engine.gridXs[i];
		root.appendChild(h);
		pgGrid.head.push(h);
	}
	for (const ct of engine.controls) gridRow(engine, root, ct, onEdit);
}

function gridLabel(root, text) {
	const el = document.createElement('div');
	el.className = 'pg-lab';
	el.textContent = text;
	root.appendChild(el);
}

function gridRow(engine, root, ct, onEdit) {
	const cells = [];
	gridLabel(root, ct.label);
	for (let i = 0; i < engine.gridXs.length; i++) {
		const cell = document.createElement('div');
		const input = document.createElement('input');
		const val = document.createElement('span');
		cell.className = 'pg-cell';
		input.type = 'range';
		input.min = ct.min;
		input.max = ct.max;
		input.step = ct.step;
		input.addEventListener('input', () => {
			onEdit(ct.id, i, parseFloat(input.value));
		});
		cell.append(input, val);
		root.appendChild(cell);
		cells.push({ cell, input, val });
	}
	pgGrid.rows.push({ ct, cells });
}

function gridRefresh(engine, ev) {
	const cols = engine.gridXs.length;
	for (let i = 0; i < cols; i++) {
		const l = Math.abs(ev.result[engine.gridXs[i]] - engine.session.target[engine.gridXs[i]]) / engine.tol;
		const h = pgGrid.head[i];
		h.style.background = lossColor(l);
		h.style.color = l < 1 ? '#062' : '#200';
	}
	for (const row of pgGrid.rows) {
		for (let i = 0; i < cols; i++) gridCell(engine, row.ct, row.cells[i], i, ev);
	}
}

function gridCell(engine, ct, c, i, ev) {
	const v = engine.getValues()[ct.id][i];
	const open = ct.avail(i);
	c.input.value = v;
	c.input.disabled = !open;
	c.cell.classList.toggle('locked', !open);
	c.val.textContent = gridFormat(ct, v);
	const l = Math.abs(ev.result[engine.gridXs[i]] - engine.session.target[engine.gridXs[i]]) / engine.tol;
	c.val.style.color = open ? lossColor(l) : '#555';
}

function gridFormat(ct, v) {
	if (v === 0 || ct.step >= 1) return v.toFixed(0);
	return v.toFixed(2).replace(/^(-?)0\./, '$1.');
}

if (typeof module !== 'undefined') module.exports = { gridBuild, gridRefresh, pgGrid };
