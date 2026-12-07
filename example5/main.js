// owns: standalone app composition and action wiring
// edit for: boot order and model/view action routing

const bellNightMain = { state: null };

function bellNightMainRender(message = '') {
	bellNightView.render(bellNightMain.state, message);
}

function bellNightMainRestart() {
	bellNightMain.state = bellNightCreate();
	bellNightMainRender('A new night begins. The archive is the same; your tuning is clear.');
}

function bellNightMainListen(archive) {
	const played = bellNightAudio.play(bellNightMain.state, archive);
	bellNightMainRender(played ? (archive ? 'The archive hymn is playing.' : 'Your current run is playing.') : 'Sound playback is unavailable here; the timing dial and previews still work.');
}

function bellNightMainSetStriker(value) {
	if (!bellNightSetStriker(bellNightMain.state, value)) return;
	bellNightMainRender('Striker changed. Listen for the note and its small echo.');
}

function bellNightMainSetSpring(value) {
	if (!bellNightSetSpring(bellNightMain.state, value)) return;
	bellNightMainRender('Mainspring changed. Its pull begins at the next bell.');
}

function bellNightMainResetBell() {
	if (!bellNightResetBell(bellNightMain.state)) return;
	bellNightMainRender('This bell is back to its arrival setting. Earlier choices remain.');
}

function bellNightMainBeginEscapement() {
	if (!bellNightBeginEscapement(bellNightMain.state, performance.now())) return;
	bellNightMainRender('Watch the pendulum. Catch it at the brass mark three times.');
}

function bellNightMainCatchEscapement() {
	const state = bellNightMain.state;
	if (!state.minigame.active) return;
	const complete = bellNightTapEscapement(state, performance.now());
	if (complete) {
		bellNightMainRender(`Escapement set at ${Math.round(state.minigame.quality * 100)}% timing quality. The incoming wobble is damped here.`);
		return;
	}
	bellNightMainRender(`Catch ${state.minigame.taps}: ${Math.round(state.minigame.lastAccuracy * 100)}% timing quality.`);
}

function bellNightMainCancelEscapement() {
	if (!bellNightCancelEscapement(bellNightMain.state)) return;
	bellNightMainRender('Escapement attempt set aside. The previous calibration is unchanged.');
}

function bellNightMainAdvance() {
	if (!bellNightAdvance(bellNightMain.state)) return;
	if (bellNightMain.state.finished) {
		const summary = bellNightSummary(bellNightMain.state);
		bellNightMainRender(`${summary.aligned} of ${summary.total} bells are in time with the archive.`);
		return;
	}
	bellNightMainRender(`Bell ${bellNightMain.state.cursor + 1} is open. Earlier tuning carries forward.`);
}

function bellNightMainBack() {
	const state = bellNightMain.state;
	if (state.finished) {
		bellNightReopenFinal(state);
		bellNightMainRender('The last tower is open for one more adjustment.');
		return;
	}
	if (!bellNightBack(state)) return;
	bellNightMainRender('One bell back. Changes here will travel into the later chimes.');
}

function bellNightMainKeydown(event) {
	if (event.code !== 'Space' || !bellNightMain.state.minigame.active) return;
	if (event.target.closest('button, a, input, textarea, select')) return;
	event.preventDefault();
	bellNightMainCatchEscapement();
}

function bellNightMainBoot() {
	bellNightMain.state = bellNightCreate();
	bellNightView.init(document.getElementById('app'), {
		restart: bellNightMainRestart,
		listenArchive: () => bellNightMainListen(true),
		listenPlayer: () => bellNightMainListen(false),
		striker: bellNightMainSetStriker,
		spring: bellNightMainSetSpring,
		resetBell: bellNightMainResetBell,
		beginEscapement: bellNightMainBeginEscapement,
		catchEscapement: bellNightMainCatchEscapement,
		cancelEscapement: bellNightMainCancelEscapement,
		advance: bellNightMainAdvance,
		back: bellNightMainBack,
	});
	document.addEventListener('keydown', bellNightMainKeydown);
	bellNightMainRender();
}

if (typeof document !== 'undefined') bellNightMainBoot();
if (typeof module !== 'undefined') module.exports = { bellNightMain };