// owns: authored 1-b presets mapped into the lab session contract
// edit for: designer witness installation and availability-aware fitting

function playgroundDesignerSession(input) {
	const math = playgroundDesigner();
	const d = math.cloneDesign(input);
	const level = math.makeLevelFromPreset(d);
	const avail = math.availability(d);
	const analysis = math.analyze(level, d);
	if (!analysis.prescribedLegal) throw new Error('Prescribed optimum uses unavailable actions. Enable those actions or edit the optimum before applying.');
	const controls = [], points = new Uint16Array(d.points);
	for (let k = 0; k < d.points; k++) {
		points[k] = k * CFG.S;
		for (const [type, key] of ['a', 'b', 'c'].entries()) controls.push({
			id: `${key}-${k}`, type, x: points[k], name: ['Impulse', 'Wave', 'Minigame filter'][type],
			min: type === 2 ? 0 : -9, max: 9, step: 1,
			enabled: avail.open(k, type), value: 0, solution: level.sol[key][k],
		});
	}
	const s = {
		N: level.N, base: Float64Array.from(level.base), target: Float64Array.from(level.target),
		result: new Float64Array(level.N), influence: Array.from({ length: 3 }, () => new Float64Array(level.N)),
		tolerance: CFG.TOL, controls, points, evidence: playground1bEvidence(analysis.proof1, analysis.proof12),
		designer: d,
		native: { K: d.points, params: zeroParams(d.points), effect: new Float64Array(level.N),
			goal: Float64Array.from(level.gStar), buffer: new Float64Array(level.N) },
	};
	playground1bEvaluate(s);
	return s;
}

async function playgroundDesignerFit(s, mask, strategy, yieldControl) {
	const math = playgroundDesigner(), available = math.availability(s.designer);
	const avail = { open: (k, t) => !!(mask & (1 << t)) && available.open(k, t), cCap: available.cCap };
	if (yieldControl) await yieldControl();
	const p = strategy === 'human' ? math.humanFitAvail(s.native.goal, s.points.length, avail)
		: math.fitAll(s.native.goal, s.points.length, { a: !!(mask & 1), b: !!(mask & 2), c: !!(mask & 4) }, avail);
	for (let k = 0; k < s.points.length; k++) for (const [type, key] of ['a', 'b', 'c'].entries()) s.controls[k * 3 + type].value = p[key][k];
}

if (typeof module !== 'undefined' && module.exports) module.exports = { playgroundDesignerSession, playgroundDesignerFit };
