// owns: 1-e adapter — wraps the real sim/solver/level/skin-debug modules behind the Engine contract
// edit for: 1-e session mapping, mask bridging
// 1-e core scripts (rng, sim, level, solver, skin-debug) are loaded by index.html; this wraps them.

const e1e = {
	id: '1-e',
	title: '1-e · spine (solver + human)',
	verifiable: true,
	diligence: 'solver + human experiments (solvable 0.94, human 0.88)',
	tol: LEVEL_TOL,
	baseModes: ['flat', 'walk'],
	N: 0, C: 1, gridXs: [], controls: [], session: null, subpointsOn: false,

	generate(seed, baseMode) {
		const game = { skin: skinDebug, level: null, ctrl: null, adj: null, run: null, mode: 'debug', cursor: 0, phase: 1 };
		levelStart(game, skinDebug, seed, baseMode);
		const N = game.level.N;
		const r = rngCreate((seed ^ 0x9e3779b9) >>> 0);
		const usable = subpointsUsable(() => rngNext(r), Array.from({length:N},(_,i)=>i));
		this.session = {
			game,
			target: game.level.target,
			base: game.level.base,
			controls: game.ctrl,
			solution: game.level.solution,
			usable,
		};
		this.N = N;
		this.C = game.level.C;
		this.gridXs = Array.from({length:N},(_,i)=>i);
		this.controls = skinDebug.controls.map(ct => ({
			id: ct.id, type: ct.type, label: ct.label,
			min: ct.min, max: ct.max, step: ct.step, def: ct.def || 0,
			avail: i => levelOpen(game.level, ct.type, i) && (ct.type !== 3 || !this.subpointsOn || usable.has(i)),
		}));
		return this;
	},

	evaluate() {
		const g = this.session.game;
		levelApplyAll(g);
		return { result: g.run.y, infl: { c1: g.run.c1, c2: g.run.c2, c3: g.run.c3 } };
	},

	setValue(id, i, v) {
		const ct = this.ctrlOf(id);
		this.session.controls[id][i] = ctrlSnap(ct, v);
	},
	getValues() { return this.session.controls; },
	resetControls() {
		ctrlReset(this.session.game.skin, this.session.controls);
		levelApplyAll(this.session.game);
	},
	showSolution() {
		ctrlCopy(this.session.game.skin, this.session.controls, this.session.solution);
		levelApplyAll(this.session.game);
	},

	autoFit(mask) {
		solverAuto(this.session.game, mask);
		levelApplyAll(this.session.game);
		return this.summary();
	},
	humanLike() {
		solverHuman(this.session.game);
		levelApplyAll(this.session.game);
		return this.summary();
	},

	setSubpoints(on) { this.subpointsOn = on; },

	ctrlOf(id) {
		for (const ct of this.controls) if (ct.id === id) return ct;
		return this.controls[0];
	},
	summary() {
		const s = levelSummary(this.session.game, levelSummaryCreate(), this.session.game.level.N);
		return { solved: s.solved, maxErr: s.max };
	},
};


if (typeof module !== 'undefined') module.exports = { e1e };
