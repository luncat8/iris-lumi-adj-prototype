// owns: route, timing dial, workshop, forecast and minigame presentation
// edit for: game copy, accessible controls and live visual feedback

const bellNightView = {
	refs: null,
	routeNodes: [],
	actions: null,

	init(root, actions) {
		const find = id => root.querySelector(`#${id}`);
		this.actions = actions;
		this.refs = {
			restart: find('restart-night'),
			listenArchive: find('listen-archive'),
			listenPlayer: find('listen-player'),
			route: find('route'),
			progress: find('progress-count'),
			alignment: find('alignment-count'),
			gameScreen: find('game-screen'),
			stopName: find('stop-name'),
			stepLabel: find('step-label'),
			stopLine: find('stop-line'),
			noteChip: find('note-chip'),
			yourPointer: find('your-pointer'),
			timingState: find('timing-state'),
			timingValue: find('timing-value'),
			timingExplainer: find('timing-explainer'),
			clue: find('bell-clue'),
			forecastOne: find('forecast-one'),
			forecastOneName: find('forecast-one-name'),
			forecastOneResult: find('forecast-one-result'),
			forecastTwo: find('forecast-two'),
			forecastTwoName: find('forecast-two-name'),
			forecastTwoResult: find('forecast-two-result'),
			resetBell: find('reset-bell'),
			strikerChoices: find('striker-choices'),
			springChoices: find('spring-choices'),
			springHint: find('spring-hint'),
			escapementSection: find('escapement-section'),
			startEscapement: find('start-escapement'),
			escapementGame: find('escapement-game'),
			escapementProgress: find('escapement-progress'),
			pendulumTrack: find('pendulum-marker').parentElement,
			catchPendulum: find('catch-pendulum'),
			cancelEscapement: find('cancel-escapement'),
			minigameResult: find('escapement-result'),
			calibrationStatus: find('calibration-status'),
			benchNote: find('bench-note'),
			backBell: find('back-bell'),
			actionHint: find('action-hint'),
			sealNext: find('seal-next'),
			finale: find('finale'),
			finaleTitle: find('finale-title'),
			finaleCopy: find('finale-copy'),
			finaleCount: find('finale-count'),
			finaleDetail: find('finale-detail'),
			finaleListen: find('finale-listen'),
			liveMessage: find('live-message'),
		};
		this.buildRoute();
		this.buildChoices(this.refs.strikerChoices, -3, 3, 'striker', 'striker steps');
		this.buildChoices(this.refs.springChoices, -2, 2, 'spring', 'spring turns');
		this.bind();
	},

	buildRoute() {
		const route = this.refs.route;
		for (let x = 0; x < BELL_NIGHT_STOPS.length; x++) {
			const stop = BELL_NIGHT_STOPS[x];
			const item = document.createElement('li');
			const marker = document.createElement('span');
			const name = document.createElement('span');
			const status = document.createElement('span');
			item.className = 'route-stop';
			marker.className = 'route-marker';
			marker.textContent = String(x + 1).padStart(2, '0');
			name.className = 'route-stop-name';
			name.textContent = stop.name;
			status.className = 'route-stop-status';
			item.append(marker, name, status);
			route.append(item);
			this.routeNodes.push({ item, marker, status });
		}
	},

	buildChoices(parent, min, max, key, label) {
		for (let value = min; value <= max; value++) {
			const button = document.createElement('button');
			button.type = 'button';
			button.className = `choice-button ${key}`;
			button.dataset[key] = value;
			button.textContent = value > 0 ? `+${value}` : String(value);
			button.setAttribute('aria-label', `${button.textContent} ${label}`);
			parent.append(button);
		}
	},

	bind() {
		const r = this.refs, a = this.actions;
		r.restart.addEventListener('click', a.restart);
		r.listenArchive.addEventListener('click', a.listenArchive);
		r.listenPlayer.addEventListener('click', a.listenPlayer);
		r.finaleListen.addEventListener('click', a.listenPlayer);
		r.resetBell.addEventListener('click', a.resetBell);
		r.backBell.addEventListener('click', a.back);
		r.sealNext.addEventListener('click', a.advance);
		r.startEscapement.addEventListener('click', a.beginEscapement);
		r.catchPendulum.addEventListener('click', a.catchEscapement);
		r.cancelEscapement.addEventListener('click', a.cancelEscapement);
		r.strikerChoices.addEventListener('click', event => {
			const button = event.target.closest('[data-striker]');
			if (button && !button.disabled) a.striker(Number(button.dataset.striker));
		});
		r.springChoices.addEventListener('click', event => {
			const button = event.target.closest('[data-spring]');
			if (button && !button.disabled) a.spring(Number(button.dataset.spring));
		});
	},

	render(state, message = '') {
		const r = this.refs, x = state.cursor, stop = BELL_NIGHT_STOPS[x];
		let sealed = 0, aligned = 0;
		for (let k = 0; k < BELL_NIGHT_STOPS.length; k++) {
			const item = this.routeNodes[k], status = bellNightStatus(state.error[k]);
			if (state.sealed[k]) sealed++;
			if (status === 'In time') aligned++;
			item.item.className = 'route-stop';
			if (k === x) item.item.classList.add('current');
			if (state.sealed[k]) item.item.classList.add('sealed');
			if (status === 'In time') item.item.classList.add('aligned');
			item.status.textContent = status;
			item.status.className = `route-stop-status ${this.statusClass(status)}`;
			item.item.setAttribute('aria-current', k === x ? 'step' : 'false');
		}
		r.progress.textContent = `${sealed} of ${BELL_NIGHT_STOPS.length} bells sealed`;
		r.alignment.textContent = `${aligned} bell${aligned === 1 ? '' : 's'} in time`;
		r.gameScreen.hidden = state.finished;
		r.finale.hidden = !state.finished;
		r.stopName.textContent = stop.name;
		r.stepLabel.textContent = `BELL ${x + 1} / ${BELL_NIGHT_STOPS.length}`;
		r.stopLine.textContent = stop.line;
		r.noteChip.textContent = stop.note;
		this.renderTiming(state);
		this.renderForecast(state);
		this.renderControls(state);
		this.renderActions(state);
		if (state.finished) this.renderFinale(state);
		r.liveMessage.textContent = message;
	},

	renderTiming(state) {
		const r = this.refs, x = state.cursor, error = state.error[x], status = bellNightStatus(error);
		const magnitude = Math.abs(error), sign = error < 0 ? '−' : '+';
		const angle = Math.max(-1, Math.min(1, error / 0.44)) * 100;
		r.yourPointer.setAttribute('transform', `rotate(${angle.toFixed(1)} 100 100)`);
		r.timingState.textContent = status.toUpperCase();
		r.timingState.className = `timing-state ${this.statusClass(status)}`;
		r.timingValue.textContent = `${sign}${magnitude.toFixed(2)} s`;
		if (status === 'In time') {
			r.timingExplainer.textContent = 'The archive and your strike almost overlap.';
			r.clue.textContent = 'Your strike meets the archive. Let it ring, or tune the next bell.';
			return;
		}
		if (status === 'Ahead') {
			r.timingExplainer.textContent = `The bell arrives ${magnitude.toFixed(2)} s early.`;
			r.clue.textContent = 'The bell rushes ahead. A heavier striker brings this note later.';
			return;
		}
		r.timingExplainer.textContent = `The bell arrives ${magnitude.toFixed(2)} s late.`;
		r.clue.textContent = 'The bell holds back. A lighter striker brings this note forward.';
	},

	renderForecast(state) {
		const r = this.refs, x = state.cursor;
		this.renderForecastStop(r.forecastOne, r.forecastOneName, r.forecastOneResult, x + 1, 'UP NEXT', state);
		this.renderForecastStop(r.forecastTwo, r.forecastTwoName, r.forecastTwoResult, x + 2, 'THEN', state);
	},

	renderForecastStop(card, name, result, point, label, state) {
		if (point >= BELL_NIGHT_STOPS.length) {
			card.hidden = true;
			return;
		}
		card.hidden = false;
		card.querySelector('.forecast-index').textContent = label;
		name.textContent = BELL_NIGHT_STOPS[point].name;
		const status = bellNightStatus(state.error[point]);
		const miss = Math.abs(state.error[point]);
		result.textContent = status === 'In time' ? 'In time with the archive' : `${status} by ${miss.toFixed(2)} s`;
		result.className = `forecast-result ${this.statusClass(status)}`;
		card.classList.toggle('aligned', status === 'In time');
	},

	renderControls(state) {
		const r = this.refs, x = state.cursor, locked = state.finished || state.minigame.active;
		this.renderChoices(r.strikerChoices, state.controls.striker[x], locked);
		this.renderChoices(r.springChoices, state.controls.spring[x], locked || x < BELL_NIGHT_SPRING_UNLOCK);
		r.springHint.textContent = x < BELL_NIGHT_SPRING_UNLOCK
			? 'Opens at the Glass Market. Its pull begins at the next bell.'
			: 'Its pull starts at the next bell; watch the live forecast.';
		r.escapementSection.hidden = !bellNightEscapementAvailable(x);
		r.startEscapement.hidden = state.minigame.active;
		r.startEscapement.textContent = state.controls.calibrated[x] ? 'Retune the escapement' : 'Open the escapement';
		r.startEscapement.disabled = locked;
		r.escapementGame.hidden = !state.minigame.active;
		r.pendulumTrack.classList.toggle('running', state.minigame.active);
		r.catchPendulum.disabled = !state.minigame.active;
		r.escapementProgress.textContent = `Three catches · ${Math.min(state.minigame.taps + 1, 3)} of 3`;
		r.minigameResult.textContent = state.minigame.taps
			? `${Math.round(state.minigame.lastAccuracy * 100)}% on the last catch. Keep the rhythm.`
			: 'Wait for the marker to cross the center line.';
		r.calibrationStatus.hidden = state.minigame.active || !state.controls.calibrated[x];
		r.calibrationStatus.textContent = `Escapement settled at ${Math.round(state.controls.escapement[x] * 100)}% quality.`;
		r.resetBell.disabled = locked;
		if (state.minigame.active) r.benchNote.textContent = 'Catch the moving marker three times. A clean sequence steadies the incoming swing.';
		else if (state.controls.calibrated[x]) r.benchNote.textContent = 'The escapement is set. Its damping calms the wobble arriving at this bell.';
		else if (bellNightEscapementAvailable(x)) r.benchNote.textContent = 'This tower has a repair stand. The timing game tunes the escapement; there is no hidden slider.';
		else r.benchNote.textContent = 'Try a striker weight, then ring the bell to hear the change.';
	},

	renderChoices(parent, selected, disabled) {
		for (const button of parent.children) {
			const value = Number(button.dataset.striker || button.dataset.spring);
			const active = value === selected;
			button.disabled = disabled;
			button.classList.toggle('selected', active);
			button.setAttribute('aria-pressed', String(active));
		}
	},

	renderActions(state) {
		const r = this.refs, active = state.minigame.active;
		r.backBell.disabled = active || (!state.finished && state.cursor === 0);
		r.backBell.textContent = state.finished ? '↶ Reopen last bell' : '← Back one bell';
		r.sealNext.hidden = state.finished;
		r.sealNext.disabled = active;
		r.sealNext.textContent = state.cursor === BELL_NIGHT_STOPS.length - 1
			? 'Finish the hymn'
			: 'Seal bell & continue';
		r.actionHint.textContent = state.finished
			? 'Your run is saved for this night. Reopen the last bell for a final adjustment.'
			: active ? 'Finish the three catches before leaving this tower.' : 'Listen, tune, then let the bell ring.';
	},

	renderFinale(state) {
		const r = this.refs, summary = bellNightSummary(state);
		r.finaleTitle.textContent = summary.title;
		r.finaleCopy.textContent = summary.text;
		r.finaleCount.textContent = `${summary.aligned} / ${summary.total}`;
		r.finaleDetail.textContent = `bells in time · ${summary.percent}% of the archive`;
	},

	statusClass(status) {
		if (status === 'In time') return 'in-time';
		return status.toLowerCase();
	},
};

if (typeof module !== 'undefined') module.exports = { bellNightView };