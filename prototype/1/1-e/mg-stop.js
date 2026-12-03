// owns: stop-the-needle minigame: timing precision becomes performance p
// edit for: needle speed, zone width, scoring

const MG_STOP_W = 320, MG_STOP_H = 44;
// harder with difficulty: faster needle, narrower zone
const MG_STOP_SPEED = [2.2, 5.5];
const MG_STOP_ZONE = [0.1, 0.03];

const mgStop = {
	id: 'stop',
	title: 'stop the needle in the green zone',
	st: { ctx: null, g: null, raf: 0, t0: 0, pos: 0.5, speed: 1, zone: 0.1, running: false },

	open(body, ctx) {
		const st = mgStop.st, cv = document.createElement('canvas'), btn = document.createElement('button');
		const k = ctx.difficulty;
		cv.width = MG_STOP_W;
		cv.height = MG_STOP_H;
		btn.textContent = 'stop (space)';
		btn.addEventListener('click', mgStop.stop);
		body.append(cv, document.createElement('br'), btn);
		st.ctx = ctx;
		st.g = cv.getContext('2d');
		st.speed = MG_STOP_SPEED[0] + (MG_STOP_SPEED[1] - MG_STOP_SPEED[0]) * k;
		st.zone = MG_STOP_ZONE[0] + (MG_STOP_ZONE[1] - MG_STOP_ZONE[0]) * k;
		st.t0 = performance.now();
		st.running = true;
		window.addEventListener('keydown', mgStop.onKey);
		st.raf = requestAnimationFrame(mgStop.frame);
	},

	close() {
		mgStop.st.running = false;
		cancelAnimationFrame(mgStop.st.raf);
		window.removeEventListener('keydown', mgStop.onKey);
	},

	onKey(e) {
		if (e.code !== 'Space') return;
		e.preventDefault();
		mgStop.stop();
	},

	frame(now) {
		const st = mgStop.st;
		if (!st.running) return;
		st.pos = 0.5 + 0.5 * Math.sin((now - st.t0) / 1000 * st.speed);
		mgStop.draw();
		st.raf = requestAnimationFrame(mgStop.frame);
	},

	draw() {
		const st = mgStop.st, g = st.g, zw = st.zone * MG_STOP_W;
		g.fillStyle = '#2a2e37';
		g.fillRect(0, 0, MG_STOP_W, MG_STOP_H);
		g.fillStyle = '#3c8a4a';
		g.fillRect(MG_STOP_W / 2 - zw, 0, zw * 2, MG_STOP_H);
		g.fillStyle = '#f2f2f2';
		g.fillRect(st.pos * MG_STOP_W - 1.5, 0, 3, MG_STOP_H);
	},

	// inside the zone p = 0.9..1, outside it falls to 0 at the bar end
	stop() {
		const st = mgStop.st;
		if (!st.running) return;
		const d = Math.abs(st.pos - 0.5);
		const p = d <= st.zone ? 1 - 0.1 * d / st.zone : Math.max(0, 0.9 * (1 - (d - st.zone) / (0.5 - st.zone)));
		st.ctx.done(p);
	},
};

if (typeof module !== 'undefined') module.exports = { mgStop };
