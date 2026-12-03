// owns: toolbar buttons, the per-point control panel (sliders under each x), line toggles, readout.
const UI = (function () {
	const $ = id => document.getElementById(id);
	let cols = [];

	function buildPanel() {
		const panel = $('panel');
		panel.innerHTML = '';
		cols = [];
		const cfg = CONTROL_CONFIG;
		for (let i = 0; i < App.N; i++) {
			const col = document.createElement('div');
			col.className = 'col';
			col.innerHTML = `<div class="x">x=${i}</div>`;

			col.appendChild(sliderRow('1st', cfg.a, 'a', i, i < cfg.a.unlockFrom));
			col.appendChild(sliderRow('2nd', cfg.b, 'b', i, i < cfg.b.unlockFrom));
			col.appendChild(sliderRow('3rd', cfg.c, 'c', i, i < cfg.c.unlockFrom));

			const res = document.createElement('div');
			res.className = 'res';
			col.appendChild(res);

			panel.appendChild(col);
		}
	}

	function sliderRow(label, c, key, i, locked) {
		const wrap = document.createElement('div');
		wrap.className = 'srow' + (locked ? ' locked' : '');
		const inp = document.createElement('input');
		inp.type = 'range';
		inp.min = c.min; inp.max = c.max; inp.step = c.step;
		inp.disabled = locked;
		const val = document.createElement('span');
		val.className = 'v';
		inp.addEventListener('input', () => {
			App.controls[key][i] = quantize(parseFloat(inp.value), c.step);
			refresh();
		});
		wrap.innerHTML = `<span class="lbl">${label}</span>`;
		wrap.appendChild(inp);
		wrap.appendChild(val);
		if (locked) {
			const note = document.createElement('span');
			note.className = 'lock';
			note.textContent = `≥${c.unlockFrom}`;
			wrap.appendChild(note);
		}
		wrap._inp = inp; wrap._val = val;
		return wrap;
	}
	// stash refs on the column for update()
	function captureRefs() {
		const panel = $('panel');
		cols = [];
		for (let i = 0; i < App.N; i++) {
			const col = panel.children[i];
			const rows = col.querySelectorAll('.srow');
			const res = col.querySelector('.res');
			cols.push({
				aIn: rows[0]._inp, aVal: rows[0]._val,
				bIn: rows[1]._inp, bVal: rows[1]._val,
				cIn: rows[2]._inp, cVal: rows[2]._val,
				res
			});
		}
	}

	function resColor(t) {
		t = t < 0 ? 0 : t > 1 ? 1 : t;
		const r = Math.round(34 + t * (239 - 34));
		const g = Math.round(197 - t * (197 - 68));
		const b = Math.round(94 - t * (94 - 68));
		return `rgb(${r},${g},${b})`;
	}

	function update() {
		const ref = Math.max(App.tolerance * 2, App.err.maxAbs, 1e-6);
		for (let i = 0; i < App.N; i++) {
			const c = cols[i];
			const set = (inp, val, v) => { if (!inp.disabled) inp.value = v; val.textContent = v.toFixed(2); };
			set(c.aIn, c.aVal, App.controls.a[i]);
			set(c.bIn, c.bVal, App.controls.b[i]);
			set(c.cIn, c.cVal, App.controls.c[i]);
			const diff = App.target[i] - App.current[i];
			const t = Math.abs(diff) / ref;
			c.res.style.color = resColor(t);
			c.res.textContent = (diff >= 0 ? '+' : '') + diff.toFixed(2);
			c.res.title = `target ${App.target[i].toFixed(2)} · current ${App.current[i].toFixed(2)}`;
		}
		const e = App.err;
		$('readout').innerHTML =
			`model <b>${App.model.label}</b> · ` +
			`max error <b style="color:${e.match ? '#16a34a' : '#dc2626'}">${e.maxAbs.toFixed(3)}</b> · ` +
			`RMSE <b>${e.rmse.toFixed(3)}</b> · ` +
			`tol ${App.tolerance.toFixed(2)} · ` +
			(e.match ? '<b style="color:#16a34a">matched</b>' : 'not matched');
	}

	function wire() {
		$('modelSel').addEventListener('change', e => App.setModel(e.target.value));
		$('baselineSel').addEventListener('change', e => App.setBaseline(e.target.value));
		$('btnNew').addEventListener('click', () => { App.newTarget(); refresh(); });
		$('btnSolution').addEventListener('click', () => { App.showSolution(); refresh(); });
		$('btnReset').addEventListener('click', () => { App.reset(); refresh(); });
		$('btnAutoA').addEventListener('click', () => { Help.autoAdjust(App, ['a']); refresh(); });
		$('btnAutoB').addEventListener('click', () => { Help.autoAdjust(App, ['b']); refresh(); });
		$('btnAutoC').addEventListener('click', () => { Help.autoAdjust(App, ['c']); refresh(); });
		$('btnAutoAll').addEventListener('click', () => { Help.autoAdjustAll(App); refresh(); });
		$('btnCheck').addEventListener('click', () => runCheck());
		$('tBase').addEventListener('change', e => { App.showBase = e.target.checked; refresh(); });
		$('tTarget').addEventListener('change', e => { App.showTarget = e.target.checked; refresh(); });
		$('tCurrent').addEventListener('change', e => { App.showCurrent = e.target.checked; refresh(); });
		$('tEffects').addEventListener('change', e => { App.showEffects = e.target.checked; refresh(); });
		$('tol').addEventListener('change', e => { App.tolerance = Math.max(0.001, parseFloat(e.target.value) || 0.05); App.recompute(); refresh(); });
	}

	function runCheck() {
		const rows = Help.difficultyCheck(App);
		const el = $('checkOut');
		let html = '<table class="chk"><tr><th>families</th><th>max error</th><th>RMSE</th><th>tol ' + App.tolerance.toFixed(2) + '</th></tr>';
		for (const r of rows) {
			html += `<tr><td>${r.keys}</td><td>${r.maxAbs.toFixed(3)}</td><td>${r.rmse.toFixed(3)}</td>` +
				`<td style="color:${r.solved ? '#16a34a' : '#dc2626'}">${r.solved ? 'solved' : 'not'}</td></tr>`;
		}
		html += '</table>';
		html += '<div class="note">Approximate search from a zero start; not a proof of impossibility.</div>';
		el.innerHTML = html;
		refresh();
	}

	return {
		build() { buildPanel(); captureRefs(); wire(); },
		update
	};
})();
