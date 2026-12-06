// owns: adjustment columns aligned to the chart and in-place control/readout updates
// edit for: grouped sliders, local residual labels, chapter headers, grid layout

const playgroundGridLevels = ['good', 'mid', 'poor'];

function playgroundGrid(root, onChange, onActive, onPoint) {
	const columns = [];
	function build(s) {
		columns.length = 0;
		root.replaceChildren();
		for (const x of s.points) {
			const column = document.createElement('div');
			column.className = 'pg-column';
			column.setAttribute('role', 'group');
			column.setAttribute('aria-label', `Adjustments at x=${x}`);
			const label = document.createElement('button');
			label.type = 'button';
			label.className = 'pg-point-label num';
			label.textContent = `x=${x}`;
			label.addEventListener('click', () => onPoint(x));
			const percent = document.createElement('span');
			percent.className = 'pg-chapter-percent num';
			label.append(percent);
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
			columns.push({ x, column, label, percent, loss, items });
		}
	}
	function layout(geometry) {
		root.style.width = geometry.width + 'px';
		for (const entry of columns) {
			entry.column.style.width = geometry.colW + 'px';
			entry.column.style.left = geometry.left + entry.x * geometry.dx + 'px';
		}
	}
	function chapterLevel(play, k) {
		if (play.matched(k)) return 'good';
		return play.score(k) >= 60 ? 'mid' : 'poor';
	}
	// every header always carries its chapter's live level and percentage in play mode
	function paintChapter(entry, k, play, frozen) {
		const level = play ? chapterLevel(play, k) : '';
		entry.column.classList.toggle('chapter', !!play);
		for (const name of playgroundGridLevels) entry.column.classList.toggle(name, level === name);
		entry.column.classList.toggle('sealed', !!play && play.isSealed(k));
		entry.column.classList.toggle('current', !!play && play.chapter === k);
		entry.column.classList.toggle('frozen', frozen);
		entry.percent.textContent = play ? `${Math.round(play.score(k))}%` : '';
		if (play) entry.label.setAttribute('aria-label', `Chapter ${k + 1}, x=${entry.x}: ${Math.round(play.score(k))}% alignment, ${play.matched(k) ? 'matched' : 'not matched'}, ${play.isSealed(k) ? 'sealed' : 'not sealed'}`);
		else entry.label.removeAttribute('aria-label');
		if (play && play.chapter === k) entry.label.setAttribute('aria-current', 'step'); else entry.label.removeAttribute('aria-current');
	}
	function update(s, reveal, activeX, play) {
		root.classList.toggle('playing', !!play);
		for (let k = 0; k < columns.length; k++) {
			const entry = columns[k];
			const frozen = !!play && (play.chapter !== k || play.finished);
			paintChapter(entry, k, play, frozen);
			const error = s.result[entry.x] - s.target[entry.x];
			entry.loss.textContent = playgroundNumber(error);
			entry.loss.style.color = playgroundLossColor(error, s.tolerance);
			entry.column.classList.toggle('active', activeX === entry.x);
			for (const item of entry.items) {
				item.slider.sync(reveal, frozen);
				item.value.textContent = !item.control.enabled ? '—' : item.control.value > 0 ? '+' + item.control.value : String(item.control.value);
			}
		}
	}
	return { build, layout, update };
}

if (typeof module !== 'undefined') module.exports = { playgroundGrid };
