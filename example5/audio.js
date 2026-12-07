// owns: local generated bell playback for archive and player runs
// edit for: note envelope, timing and oscillator tone

const bellNightAudio = {
	context: null,

	play(state, archive) {
		const AudioContextType = window.AudioContext || window.webkitAudioContext;
		if (!AudioContextType) return false;
		if (!this.context) this.context = new AudioContextType();
		const context = this.context;
		const offsets = archive ? state.target : state.result;
		const schedule = () => {
			const first = context.currentTime + 0.12;
			for (let x = 0; x < BELL_NIGHT_STOPS.length; x++) {
				const when = first + x * 0.58 + Math.max(-0.2, Math.min(0.2, offsets[x] * 0.22));
				const oscillator = context.createOscillator();
				const volume = context.createGain();
				oscillator.type = 'triangle';
				oscillator.frequency.setValueAtTime(BELL_NIGHT_STOPS[x].hz, when);
				volume.gain.setValueAtTime(0.0001, when);
				volume.gain.exponentialRampToValueAtTime(0.12, when + 0.018);
				volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.32);
				oscillator.connect(volume);
				volume.connect(context.destination);
				oscillator.start(when);
				oscillator.stop(when + 0.34);
			}
		};
		if (context.state === 'suspended') context.resume().then(schedule).catch(() => {});
		else schedule();
		return true;
	},
};

if (typeof module !== 'undefined') module.exports = { bellNightAudio };