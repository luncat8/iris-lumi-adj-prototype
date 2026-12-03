// owns: adjustment columns aligned to the chart and in-place control/readout updates
// edit for: grouped sliders, local residual labels, grid layout

function playgroundGrid(root, onChange, onActive) {
	const columns = [];
	function build(s) {
		columns.length = 0;
		root.replaceChildren();
		for (const x of s.points) {
			const column = document.createElement('div');
			column.className = 'pg-column';
			column.setAttribute('role', 'group');
			column.setAttribute('aria-label', `Adjustments at x=${x}`);
			const label = document.createElement('span');
			label.className = 'pg-point-label num';
			label.textContent = `x=${x}`;
			const loss = document.createElement('output');
			loss.className = 'pg-point-loss num';
			loss.title = 'Local error: current − target (not an individual control contribution)';
			const sliders = document.createElement('div');
			sliders.className = 'pg-column-sliders';
			const items = [];
			for (const control of s.controls) {
				if (control.x !== x) continue;
				const box = document.createElement('div');
				box.className = 'pg-control';
				box.classList.toggle('locked', !control.enabled);
				box.title = control.enabled ? control.name : `${control.name}: unavailable in this configuration`;
				const name = document.createElement('span');
				name.className = 'pg-control-type';
				name.textContent = String(control.type + 1);
				box.style.color = playgroundColors.types[control.type];
				const slider = playgroundSlider(control, playgroundColors.types[control.type], onChange, onActive);
				const value = document.createElement('span');
				value.className = 'pg-control-value num';
				box.append(name, slider.el, value);
				sliders.append(box);
				items.push({ control, slider, value });
			}
			column.append(label, loss, sliders);
			column.addEventListener('pointerenter', () => onActive(x));
			root.append(column);
			columns.push({ x, column, loss, items });
		}
	}
	function layout(geometry) {
		root.style.width = geometry.width + 'px';
		for (const entry of columns) {
			entry.column.style.width = geometry.colW + 'px';
			entry.column.style.left = geometry.left + entry.x * geometry.dx + 'px';
		}
	}
	function update(s, reveal, activeX) {
		for (const entry of columns) {
			const error = s.result[entry.x] - s.target[entry.x];
			entry.loss.textContent = playgroundNumber(error);
			entry.loss.style.color = playgroundLossColor(error, s.tolerance);
			entry.column.classList.toggle('active', activeX === entry.x);
			for (const item of entry.items) {
				item.slider.sync(reveal);
				item.value.textContent = !item.control.enabled ? '—' : item.control.value > 0 ? '+' + item.control.value : String(item.control.value);
			}
		}
	}
	return { build, layout, update };
}

if (typeof module !== 'undefined') module.exports = { playgroundGrid };
