// owns: final rule validation - margins, one-step ceilings, gate convergence
// run: node experiments/flight-gate-final.js
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console, performance });
for (const file of ['prototype/1/1-b/src/game/model.js', 'playground/subpoints.js', 'playground/engines/e1b.js', 'flight/model.js'])
	vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
const playground1b = vm.runInContext('playground1b', context);
const mulberry32 = vm.runInContext('mulberry32', context);
const CFG = vm.runInContext('CFG', context);
const score = (s, k) => {
	const start = k * CFG.S, end = k + 1 < s.points.length ? (k + 1) * CFG.S : s.N;
	let square = 0;
	for (let n = start; n < end; n++) { const e = s.result[n] - s.target[n]; square += e * e; }
	return 100 / (1 + (Math.sqrt(square / (end - start)) / .5) ** 2);
};
function polish(session, k, passes) {
	for (let pass = 0; pass < passes; pass++) {
		let moved = false;
		for (let type = 0; type < 3; type++) {
			const item = session.controls[k * 3 + type];
			let best = item.value, top = score(session, k);
			for (let value = item.min; value <= item.max; value++) {
				item.value = value; playground1b.evaluate(session);
				const got = score(session, k);
				if (got > top + 1e-9) { top = got; best = value; moved = true; }
			}
			item.value = best; playground1b.evaluate(session);
		}
		if (!moved) break;
	}
	return score(session, k);
}
function availability(seed, count) {
	const random = mulberry32((seed ^ 0x2b9e71d3) >>> 0);
	const odds = [.9, .7, .6, .3], opens = [0, 1, 3, 0];
	const matrix = new Uint8Array(count * 4);
	for (let k = 0; k < count; k++) {
		for (let kind = 0; kind < 4; kind++) {
			let chance = odds[kind];
			if (kind === 1 && k > opens[1] && matrix[(k - 1) * 4 + 1]) chance = .9;
			if (kind === 2 && k >= opens[2] && (matrix[k * 4 + 1] || (k && matrix[(k - 1) * 4 + 1]))) chance = .95;
			matrix[k * 4 + kind] = k >= opens[kind] && random() < chance ? 1 : 0;
		}
		if (k >= 1 && !matrix[k * 4] && !matrix[k * 4 + 1]) matrix[k * 4] = 1;
	}
	return matrix;
}
const rows = [];
for (let seed = 1; seed <= 40; seed++) {
	const random = mulberry32((seed ^ 0x410d5a17) >>> 0);
	const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
	const session = playground1b.create(seed, { points: 8, stage: 3, task: 'curve', subpoints: false });
	let drift = 0;
	for (let k = 0; k < 8; k++) {
		const pulse = session.controls[k * 3], trim = session.controls[k * 3 + 1], damping = session.controls[k * 3 + 2];
		pulse.solution = integer(1, 6) * (random() < .5 ? -1 : 1);
		trim.solution = integer(4, 7) * (drift > 0 ? -1 : drift < 0 ? 1 : random() < .5 ? -1 : 1);
		drift += trim.solution;
		damping.solution = k ? integer(5, 9) : 0;
		pulse.value = pulse.solution; trim.value = trim.solution; damping.value = damping.solution;
	}
	session.availability = availability(seed, 8);
	for (let k = 0; k < 8; k++) for (let t = 0; t < 3; t++) {
		const item = session.controls[k * 3 + t];
		if (!session.availability[k * 4 + t]) { item.solution = 0; item.value = 0; }
	}
	playground1b.evaluate(session);
	session.target.set(session.result);
	for (const item of session.controls) item.value = 0;
	playground1b.evaluate(session);
	for (let k = 1; k < 8; k++) {
		for (let j = 0; j < k; j++) for (let t = 0; t < 3; t++) {
			const item = session.controls[j * 3 + t];
			item.value = session.availability[j * 4 + t] ? item.solution : 0;
		}
		playground1b.evaluate(session);
		for (const [type, span] of [[0, 3], [1, 2], [2, 3]]) {
			if (!session.availability[(k - 1) * 4 + type]) continue;
			const item = session.controls[(k - 1) * 3 + type];
			for (const sign of [1, -1]) for (let d = 1; d <= span; d++) {
				const shifted = item.value + sign * d;
				if (shifted < item.min || shifted > item.max || shifted === item.value) continue;
				const tools = session.controls.slice(k * 3, k * 3 + 3).map(item => item.value);
				const slipped = item.value;
				item.value = shifted; playground1b.evaluate(session);
				const before = score(session, k);
				let one = before;
				for (let t = 0; t < 3; t++) {
					if (!session.availability[k * 4 + t]) continue;
					const tool = session.controls[k * 3 + t], hold = tool.value;
					for (let value = tool.min; value <= tool.max; value++) {
						tool.value = value; playground1b.evaluate(session);
						one = Math.max(one, score(session, k));
					}
					tool.value = hold; playground1b.evaluate(session);
				}
				const two = polish(session, k, 2), eight = polish(session, k, 8);
				rows.push({ seed, k, type, d, before, one, two, eight,
					tools: [0, 1, 2].filter(t => session.availability[k * 4 + t]).map(t => 'PTD'[t]).join('') || '-' });
				item.value = slipped;
				session.controls[k * 3].value = tools[0];
				session.controls[k * 3 + 1].value = tools[1];
				session.controls[k * 3 + 2].value = tools[2];
				playground1b.evaluate(session);
			}
		}
	}
}
for (const cls of ['pulse d1', 'pulse d2', 'pulse d3', 'trim d1', 'trim d2', 'damper d1', 'damper d2', 'damper d3']) {
	const box = rows.filter(r => `${['pulse', 'trim', 'damper'][r.type]} d${r.d}` === cls);
	const two = box.map(r => r.two), eight = box.map(r => r.eight), one = box.map(r => r.one);
	console.log(`class=${cls} n=${box.length} two_min=${Math.min(...two).toFixed(1)} two_p05=${two.slice().sort((a, b) => a - b)[Math.floor(two.length * .05)].toFixed(1)} eight_min=${Math.min(...eight).toFixed(1)} onestep_max=${Math.max(...one).toFixed(1)}`);
}
const help = rows.filter(r => r.type === 1 && r.d === 2).map(r => r.eight - r.before).sort((a, b) => a - b);
console.log(`trim_d2_help(eight-minus-arrival): min=${help[0].toFixed(1)} p05=${help[Math.floor(help.length * .05)].toFixed(1)} p50=${help[Math.floor(help.length * .5)].toFixed(1)}`);
const helpTwo = rows.filter(r => r.type === 1 && r.d === 2).map(r => r.two - r.before).sort((a, b) => a - b);
console.log(`trim_d2_help(two-minus-arrival): min=${helpTwo[0].toFixed(1)} p05=${helpTwo[Math.floor(helpTwo.length * .05)].toFixed(1)} p50=${helpTwo[Math.floor(helpTwo.length * .5)].toFixed(1)}`);
