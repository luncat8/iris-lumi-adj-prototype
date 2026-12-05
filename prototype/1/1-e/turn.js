// owns: progression: debug/turn mode, cursor, phase order 1st->2nd->3rd, back-1 rule, finale, turn bar
// edit for: turn rules, phase order, finale display

const TURN_PHASE_NAMES = ['', '1st', '2nd', '3rd'];
const turnDom = { mode: null, info: null, next: null, mg: null, cue: null };

function turnBuild(root, game, act) {
	turnDom.mode = document.createElement('select');
	turnDom.mode.append(new Option('debug mode', 'debug'), new Option('turn mode', 'turn'));
	turnDom.mode.title = 'turn: points after the cursor hidden, only cursor and previous point editable';
	turnDom.mode.addEventListener('change', () => {
		turnSetMode(game, turnDom.mode.value);
		act.changed();
	});
	turnDom.info = document.createElement('span');
	turnDom.next = document.createElement('button');
	turnDom.next.addEventListener('click', () => {
		turnAdvance(game, act);
		act.changed();
	});
	turnDom.mg = document.createElement('button');
	turnDom.mg.title = 'play the minigame instead of setting this adj type directly';
	turnDom.mg.addEventListener('click', () => turnMinigame(game, act));
	turnDom.cue = document.createElement('span');
	root.append(turnDom.mode, turnDom.info, turnDom.next, turnDom.mg, turnDom.cue);
}

function turnStart(game) {
	game.cursor = 0;
	game.phase = 1;
}

// entering turn mode replays the level from scratch, as a player would
function turnSetMode(game, mode) {
	game.mode = mode;
	if (mode !== 'turn') return;
	ctrlReset(game.skin, game.ctrl);
	levelApplyAll(game);
	turnStart(game);
}

function turnVisible(game) {
	return game.mode === 'turn' ? game.cursor + 1 : game.level.N;
}

function turnEditable(game, type, x) {
	if (!levelOpen(game.level, type, x)) return false;
	if (game.mode !== 'turn') return true;
	if (x === game.cursor - 1) return true;
	return x === game.cursor && type <= game.phase;
}

function turnFocus(game, x) {
	if (game.mode !== 'turn') game.cursor = x;
}

function turnNextPhase(game, x, phase) {
	for (let t = phase + 1; t <= 3; t++) {
		if (levelOpen(game.level, t, x)) return t;
	}
	return 0;
}

function turnAdvance(game, act) {
	const ph = turnNextPhase(game, game.cursor, game.phase);
	if (ph) {
		game.phase = ph;
		return;
	}
	if (game.cursor === game.level.N - 1) {
		turnFinale(game, act);
		return;
	}
	game.cursor++;
	game.phase = turnNextPhase(game, game.cursor, 0);
}

function turnMinigameType(game) {
	if (game.mode === 'turn') return game.phase;
	for (let t = 3; t > 1; t--) {
		if (levelOpen(game.level, t, game.cursor)) return t;
	}
	return 1;
}

function turnMinigame(game, act) {
	const type = turnMinigameType(game);
	minigamePlay(game, game.cursor, type, (p, r) => {
		act.note(`minigame x=${game.cursor} type=${type} p=${p.toFixed(2)} residual=${r.toFixed(2)}`);
		act.changed();
	});
}

function turnFinale(game, act) {
	const sum = levelSummary(game, levelSummaryCreate(), game.level.N);
	const f = game.skin.finale(sum, game.level, game);
	const body = overlayOpen(f.title);
	const p = document.createElement('p');
	const btn = document.createElement('button');
	p.textContent = f.text;
	btn.textContent = 'new level';
	btn.addEventListener('click', () => {
		overlayClose();
		act.level();
	});
	body.append(p, btn);
}

function turnNextLabel(game) {
	const ph = turnNextPhase(game, game.cursor, game.phase);
	if (ph) return 'to ' + TURN_PHASE_NAMES[ph];
	return game.cursor === game.level.N - 1 ? 'finish' : 'next point';
}

function turnRefresh(game) {
	const turn = game.mode === 'turn';
	turnDom.mode.value = game.mode;
	turnDom.cue.textContent = game.skin.cue ? game.skin.cue(game) : '';
	turnDom.info.textContent = turn ? ` x=${game.cursor} phase=${TURN_PHASE_NAMES[game.phase]} ` : ` focus x=${game.cursor} `;
	turnDom.next.style.display = turn ? '' : 'none';
	turnDom.next.textContent = turnNextLabel(game);
	turnDom.mg.textContent = 'minigame ' + TURN_PHASE_NAMES[turnMinigameType(game)];
}

if (typeof module !== 'undefined') module.exports = { turnBuild, turnStart, turnSetMode, turnVisible, turnEditable, turnFocus, turnAdvance, turnRefresh };
