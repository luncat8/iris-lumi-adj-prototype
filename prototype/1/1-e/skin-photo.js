// owns: photo expedition controls, companions, landscape illustration and finale
// edit for: photo fiction and visuals

const skinPhoto = {
	id: 'photo', title: 'Photo Album', C: 1,
	cards: [
		{ name: 'Mira', flavour: 'Cool shadows and quiet streets', signGroup: -1 },
		{ name: 'Ash', flavour: 'Cool mist and muted light', signGroup: -1 },
		{ name: 'Robin', flavour: 'Cool skies and soft contrast', signGroup: -1 },
		{ name: 'Alex', flavour: 'Balanced light', signGroup: 0 },
		{ name: 'Sunny', flavour: 'Warm golden light', signGroup: 1 },
		{ name: 'Ember', flavour: 'Warm sunset colours', signGroup: 1 },
		{ name: 'Rio', flavour: 'Warm bright horizons', signGroup: 1 },
	],
	controls: [
		{ id: 'a1', type: 1, label: 'companion', min: -3, max: 3, step: 1, widget: 'card' },
		{ id: 'a2', type: 2, label: 'training', min: -1, max: 1, step: 0.05, ends: 'street ↔ landscape' },
		{ id: 'a3f', type: 3, label: 'stabilizer', min: 0, max: 0.4, step: 0.08, choices: ['none', 'hand', 'monopod', 'tripod', 'gimbal', 'slider rail'] },
		{ id: 'a3t', type: 3, label: 'exposure', min: -0.3, max: 0.3, step: 0.05, scale: 5, suffix: ' EV' },
	],
	candidates(game, type, x) { return type === 1 ? cardsCandidates() : null; },
	randomControls(rng, x, ctrl, level) { cardsRandomControls(rng, x, ctrl, level, skinPhoto.controls); },
	map(ctrl, x, adj, level) { cardsMap(ctrl, x, adj, level); },
	finale(sum, level, game) {
		const keepers = [], gaps = [];
		for (let x = 0; x < level.N; x++) (levelPointLoss(game, x) < 1 ? keepers : gaps).push(x + 1);
		const pages = `Keepers: ${keepers.join(', ') || 'none'}. Blurry pages: ${gaps.join(', ') || 'none'}.`;
		if (sum.solved >= 0.85 && sum.max < 4 * level.tol) return { tier: 'clean', title: 'Photo album', text: `Cover: stop ${keepers[0]}. ${pages}` };
		if (sum.solved >= 0.5) return { tier: 'partial', title: 'Album with gaps', text: pages };
		return { tier: 'failed', title: 'Shoebox of failed prints', text: 'A journey worth photographing again.' };
	},
};

if (typeof module !== 'undefined') module.exports = { skinPhoto };

function photoLandscape(ctx, px, py, w, h, shape, exposure, blur, keeper) {
	const light = Math.max(0.25, Math.min(1.6, 1 + exposure * 0.3));
	ctx.save(); ctx.beginPath(); ctx.rect(px, py, w, h); ctx.clip();
	ctx.fillStyle = `rgb(${Math.round(90 * light)},${Math.round(145 * light)},${Math.min(255, Math.round(190 * light))})`; ctx.fillRect(px, py, w, h);
	ctx.fillStyle = `rgb(${Math.min(255, Math.round(235 * light))},${Math.min(255, Math.round(207 * light))},${Math.round(110 * light)})`;
	ctx.beginPath(); ctx.arc(px + w * (0.25 + (shape % 4) * 0.15), py + h * 0.25, h * 0.1, 0, Math.PI * 2); ctx.fill();
	ctx.fillStyle = `rgb(${Math.round(58 * light)},${Math.round(103 * light)},${Math.round(76 * light)})`;
	ctx.beginPath(); ctx.moveTo(px, py + h); ctx.lineTo(px, py + h * 0.7); ctx.lineTo(px + w * 0.35, py + h * (0.3 + (shape % 3) * 0.08)); ctx.lineTo(px + w * 0.65, py + h * 0.65); ctx.lineTo(px + w, py + h * 0.4); ctx.lineTo(px + w, py + h); ctx.fill();
	if (blur > 0.03) { ctx.globalAlpha = Math.min(0.45, blur * 0.15); ctx.fillStyle = '#ddd'; for (let i = 0; i < 4; i++) ctx.fillRect(px, py + h * (0.35 + i * 0.14), w, Math.min(6, blur * 3)); }
	ctx.globalAlpha = 1; if (keeper) { ctx.fillStyle = '#ffdf62'; ctx.font = '16px system-ui'; ctx.fillText('★', px + w - 19, py + 17); }
	ctx.restore();
}

function photoDraw(game) {
	plotResize();
	const ctx = plotDom.ctx, w = plotDom.w, h = plotDom.h, x = game.cursor;
	ctx.clearRect(0, 0, w, h);
	const gap = 20, width = Math.min(360, (w - gap * 3) / 2), height = Math.min(h - 55, width * 0.65);
	ctx.font = '14px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#ddd';
	ctx.fillText(`Postcard · stop ${x + 1}`, gap, 20); ctx.fillText('Your photo', gap * 2 + width, 20);
	const shape = ((game.level.seed ^ Math.imul(x + 1, 0x9e3779b1)) >>> 0);
	const reference = Math.tanh(game.level.target[x] * 0.2);
	const exposure = Math.tanh(game.run.y[x] * 0.2);
	photoLandscape(ctx, gap, 30, width, height, shape, reference, 0, false);
	const keeper = Math.abs(game.run.err[x]) < game.level.tol;
	photoLandscape(ctx, gap * 2 + width, 30, width, height, shape, exposure, keeper ? 0 : game.run.beatShadow[x], keeper);
}

function photoCue(game) {
	const x = game.cursor + 1;
	if (x >= game.level.N) return 'The last stop is here.';
	const err = game.run.err[x];
	let note = Math.abs(err) < game.level.tol ? 'light looks balanced' : `the next photo needs ${err < 0 ? 'more' : 'less'} light`;
	if (game.cursor >= 2 && levelPointLoss(game, game.cursor - 1) >= 1 && levelPointLoss(game, game.cursor - 2) >= 1) note += `; try a ${game.run.err[game.cursor] < 0 ? 'warm' : 'cool'} companion`;
	return `Itinerary: ${note}.`;
}
skinPhoto.draw = photoDraw;
skinPhoto.cue = photoCue;
