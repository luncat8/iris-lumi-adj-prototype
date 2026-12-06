// owns: courier mission display, controls and live trajectory visualization
// edit for: flight feedback, navigation and player-facing messages

const mission = flightMission(flightScenario());
const refs = {};
for (const node of document.querySelectorAll('[data-ref]')) refs[node.dataset.ref] = node;
const actions = {};
for (const node of document.querySelectorAll('[data-action]')) actions[node.dataset.action] = node;
const controls = document.querySelectorAll('[data-control]');
const TOOL_NAMES = ['Position pulse', 'Drift trim', 'Oscillation damper', 'Minigame'];
const sectors = [], percents = [], here = {}, next = {};
for (let k = 0; k < mission.count; k++) {
	const item = document.createElement('li');
	const dot = document.createElement('button');
	dot.type = 'button';
	dot.className = 'dot';
	dot.dataset.goto = String(k);
	dot.textContent = String(k + 1);
	const percent = document.createElement('span');
	percent.className = 'percent';
	percent.setAttribute('aria-hidden', 'true');
	item.append(dot, percent);
	refs.route.append(item);
	sectors.push(dot);
	percents.push(percent);
}
function difference(value, baseline) {
	const delta = value - baseline;
	return Math.abs(delta) < .05 ? 'No change since arrival' : `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} points since arrival`;
}
const SVG_NS = 'http://www.w3.org/2000/svg';
const SEGS = 16, BARS = 112, LEVELS = 24;
const segPool = [], barPool = [];
for (let i = 0; i < SEGS; i++) { const el = document.createElementNS(SVG_NS, 'line'); refs.actual.append(el); segPool.push(el); }
for (let i = 0; i < BARS; i++) { const el = document.createElementNS(SVG_NS, 'line'); refs.deviation.append(el); barPool.push(el); }
const COLORS = [];
for (let i = 0; i < LEVELS; i++) COLORS.push(errorColor(i / (LEVELS - 1)));
const xs = new Float64Array(64), yi = new Float64Array(64), ya = new Float64Array(64), ee = new Float64Array(64);
function errorColor(t) {
	const hue = t < .5 ? 168 - 120 * (t / .5) : 48 - 42 * ((t - .5) / .5);
	return `hsl(${hue.toFixed(0)} 68% 60%)`;
}
function colorIndex(error) { return Math.round((LEVELS - 1) * error / (error + 1.5)); }
function drawTrajectory(hasNext) {
	const s = mission.session, start = s.points[mission.sector];
	const middle = hasNext ? s.points[mission.sector + 1] : s.N;
	const end = hasNext && mission.sector + 2 < mission.count ? s.points[mission.sector + 2] : s.N;
	let min = Infinity, max = -Infinity;
	for (let n = start; n < end; n++) { min = Math.min(min, s.target[n], s.result[n]); max = Math.max(max, s.target[n], s.result[n]); }
	const range = Math.max(max - min, .1);
	const yOf = value => 130 - 110 * (value - min) / range;
	let ideal = '', seg = 0, bar = 0;
	for (let w = 0; w < 2; w++) {
		const first = w ? middle : start, last = w ? end : middle, count = last - first;
		if (count < 2) continue;
		const x0 = w ? 310 : 10;
		for (let i = 0; i < count; i++) {
			xs[i] = x0 + 280 * i / (count - 1);
			yi[i] = yOf(s.target[first + i]); ya[i] = yOf(s.result[first + i]);
			ee[i] = Math.abs(s.result[first + i] - s.target[first + i]);
			ideal += `${i ? 'L' : 'M'}${xs[i]} ${yi[i]} `;
		}
		for (let i = 0; i < count - 1 && seg < SEGS; i++) {
			const el = segPool[seg++], mid = (ee[i] + ee[i + 1]) * .5;
			el.setAttribute('x1', xs[i]); el.setAttribute('y1', ya[i]);
			el.setAttribute('x2', xs[i + 1]); el.setAttribute('y2', ya[i + 1]);
			el.setAttribute('stroke', COLORS[colorIndex(mid)]);
		}
		for (let x = x0; x <= x0 + 280 + .01 && bar < BARS; x += 7) {
			const u = (x - x0) / 280 * (count - 1), i = Math.min(count - 2, Math.floor(u)), f = u - i;
			const el = barPool[bar++];
			el.setAttribute('x1', x); el.setAttribute('x2', x);
			el.setAttribute('y1', yi[i] + (yi[i + 1] - yi[i]) * f);
			el.setAttribute('y2', ya[i] + (ya[i + 1] - ya[i]) * f);
			el.setAttribute('stroke', COLORS[colorIndex(ee[i] + (ee[i + 1] - ee[i]) * f)]);
		}
	}
	for (; seg < SEGS; seg++) segPool[seg].setAttribute('stroke', 'none');
	for (; bar < BARS; bar++) barPool[bar].setAttribute('stroke', 'none');
	refs.ideal.setAttribute('d', ideal);
	refs['graph-next'].textContent = hasNext ? 'NEXT SECTOR' : 'DOCKING';
}
function levelOf(score) {
	if (score >= 85) return 'good';
	if (score >= 60) return 'mid';
	return 'poor';
}
function render() {
	mission.reading(mission.sector, here);
	const hasNext = mission.sector + 1 < mission.count;
	if (hasNext) mission.reading(mission.sector + 1, next);
	drawTrajectory(hasNext);
	refs.seed.textContent = String(mission.seed);
	let sealedCount = 0, solvedCount = 0;
	for (let k = 0; k < mission.count; k++) { sealedCount += mission.sealed[k]; if (mission.scores[k] >= 85) solvedCount++; }
	refs.average.textContent = sealedCount ? `${(mission.total() / sealedCount).toFixed(1)} / 100` : '—';
	refs.sealed.textContent = `${sealedCount}/${mission.count}`;
	refs.solved.textContent = `${solvedCount}/${mission.count} · ${Math.round(solvedCount / mission.count * 100)}%`;
	refs.sector.textContent = `Sector ${mission.sector + 1} of ${mission.count}`;
	refs.current.textContent = `${here.score.toFixed(1)} / 100`;
	refs['pocket-current'].textContent = here.score.toFixed(1);
	refs['pocket-next'].textContent = hasNext ? next.score.toFixed(1) : 'Docking';
	refs['current-change'].textContent = difference(here.score, mission.arrival[0]);
	refs.next.textContent = hasNext ? `${next.score.toFixed(1)} / 100` : 'Docking';
	refs['next-change'].textContent = hasNext ? difference(next.score, mission.arrival[1]) : 'No further sector';
	refs['forecast-note'].textContent = hasNext ? 'Forecast uses the next sector’s current settings, not an optimized solution.' : 'This is the final sector of the approach.';
	const pulse = mission.available(0), trim = mission.available(1), damper = mission.available(2);
	refs.diagnosis.textContent = here.score >= 85 ? 'Trajectory is close to the safe path.'
		: Math.abs(here.bias) > here.rms * .65 ? (pulse ? (here.bias > 0 ? 'Mostly above the safe path. Try a lower pulse.' : 'Mostly below the safe path. Try a higher pulse.') : 'Mostly off the safe path, but no pulse is offered here.')
		: trim ? (damper ? 'Uneven trajectory. Try drift trim and the incoming-wave damper.' : 'Uneven trajectory. Try adjusting the drift trim.')
		: pulse ? 'Uneven trajectory. Try adjusting the position pulse.' : 'Uneven trajectory. Nothing to adjust at this point.';
	refs.advice.textContent = mission.finished ? 'Route complete. Fly again or open an earlier point to revise the approach.' : here.score < 50 ? 'Large deviation? Tune here first, or open an earlier point to change what arrives.' : mission.sector === 0 ? 'The damper opens at sector 4, when oscillations arrive from upstream.' : 'Balance this sector against the forecast. The next sector can still be tuned later.';
	for (let type = 0; type < 3; type++) {
		const item = mission.control(type), live = mission.available(type);
		controls[type].value = item.value;
		controls[type].disabled = mission.finished || !live;
		refs[`value-${type}`].textContent = !live && !item.value ? 'Locked' : type === 2 ? `${item.value} / 9` : `${item.value > 0 ? '+' : ''}${item.value}`;
	}
	const offline = [];
	for (let kind = 0; kind < 4; kind++) if (!mission.available(kind)) offline.push(TOOL_NAMES[kind]);
	refs.availability.textContent = offline.length ? `Offline here: ${offline.join(', ')}.` : 'All tools online at this point.';
	refs['minigame-block'].hidden = !mission.available(3);
	refs.minigame.value = mission.minigame[mission.sector];
	refs['minigame-value'].textContent = `${mission.minigame[mission.sector]}%`;
	refs['lock-note'].textContent = mission.sealed[mission.sector] ? 'Sealed. Its alignment stays live and counts toward the mission as you keep tuning.' : 'Tune freely. This sector seals when you move on.';
	actions.undo.disabled = !mission.canUndo;
	actions.reset.disabled = mission.finished;
	refs.summary.hidden = !mission.finished;
	if (mission.finished) {
		const score = mission.total() / mission.count;
		refs.ending.textContent = score >= 85 ? 'Delivery on target.' : 'The capsule reached the station off course.';
		refs['ending-detail'].textContent = `Mission alignment: ${score.toFixed(1)} / 100. ${score >= 85 ? 'The medicine arrived safely within the target corridor.' : 'The goal is 85. Retry this route or open an earlier point to improve the final approach.'}`;
	}
	for (let k = 0; k < sectors.length; k++) {
		const score = mission.scores[k], level = levelOf(score), seal = mission.sealed[k];
		sectors[k].className = `dot ${level}${seal ? ' sealed' : ''}${k === mission.sector ? ' current' : ''}`;
		percents[k].className = `percent ${level}`;
		percents[k].textContent = `${Math.round(score)}%`;
		sectors[k].setAttribute('aria-label', `Sector ${k + 1}: ${score.toFixed(1)} alignment, ${seal ? 'sealed' : 'not sealed'}`);
		if (k === mission.sector) sectors[k].setAttribute('aria-current', 'step'); else sectors[k].removeAttribute('aria-current');
	}
}
refs.route.addEventListener('click', event => {
	const dot = event.target.closest('button.dot');
	if (!dot) return;
	mission.goto(Number(dot.dataset.goto));
	render();
	if (mission.finished) refs.summary.focus();
});
for (const input of controls) input.addEventListener('input', () => { mission.set(Number(input.dataset.control), Number(input.value)); render(); });
refs.minigame.addEventListener('input', () => { refs['minigame-value'].textContent = `${refs.minigame.value}%`; });
refs.minigame.addEventListener('change', () => { mission.assist(Number(refs.minigame.value)); render(); });
for (const name in actions) actions[name].addEventListener('click', () => {
	if (name === 'new') { const seed = new Uint32Array(1); crypto.getRandomValues(seed); mission.restart(seed[0]); }
	else mission[name]();
	render();
	if (mission.finished) refs.summary.focus();
});
render();
