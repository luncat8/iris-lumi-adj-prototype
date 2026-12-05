// owns: gold expedition controls, cards, pan illustration and finale
// edit for: gold fiction and visuals

const skinGold = {
	id: 'gold', title: 'Gold Hunt', C: 1,
	cards: [
		{ name: 'Basalt flats', flavour: 'Cold grey basalt', signGroup: -1 },
		{ name: 'Glacier creek', flavour: 'Pale glacial gravel', signGroup: -1 },
		{ name: 'Slate hollow', flavour: 'Cool slate shadows', signGroup: -1 },
		{ name: 'Quiet basin', flavour: 'Balanced sandy soil', signGroup: 0 },
		{ name: 'Quartz ridge', flavour: 'Warm iron-red soil', signGroup: 1 },
		{ name: 'Copper gulch', flavour: 'Rust-red gravel', signGroup: 1 },
		{ name: 'Sunset wash', flavour: 'Warm ochre sand', signGroup: 1 },
	],
	controls: [
		{ id: 'a1', type: 1, label: 'landing site', min: -3, max: 3, step: 1, widget: 'card' },
		{ id: 'a2', type: 2, label: 'route', min: -1, max: 1, step: 0.05, ends: 'river valleys ↔ high ridges' },
		{ id: 'a3f', type: 3, label: 'pan', min: 0, max: 0.4, step: 0.08, choices: ['none', 'coarse sieve', 'fine sieve', 'sluice', 'shaking table', 'centrifuge'] },
		{ id: 'a3t', type: 3, label: 'detector', min: -0.3, max: 0.3, step: 0.05 },
	],
	candidates(game, type, x) { return type === 1 ? cardsCandidates() : null; },
	randomControls(rng, x, ctrl, level) { cardsRandomControls(rng, x, ctrl, level, skinGold.controls); },
	map(ctrl, x, adj, level) { cardsMap(ctrl, x, adj, level); },
	finale(sum, level, game) {
		if (sum.solved >= 0.85 && sum.max < 4 * level.tol) {
			const facts = [];
			for (let x = 0; x < level.N; x++) if (levelPointLoss(game, x) < 1) facts.push(`${['basalt gravel', 'glacial placer', 'slate deposits', 'basin sediments', 'quartz veins', 'copper-bearing gravel', 'ochre sand'][game.ctrl.a1[x] + 3]} at day ${x + 1}`);
			return { tier: 'clean', title: 'Theory of gold mineralogy accepted', text: `Nugget atlas: ${facts.join('; ')}.` };
		}
		if (sum.solved >= 0.5) return { tier: 'partial', title: 'Field notes', text: 'Promising but inconsistent.' };
		return { tier: 'failed', title: "Fool's gold expedition", text: 'The expedition needs another look.' };
	},
};

if (typeof module !== 'undefined') module.exports = { skinGold };

function goldCue(game) {
	const x = game.cursor + 1;
	if (x >= game.level.N) return 'The expedition ends here.';
	const err = game.run.err[x], strength = Math.abs(err) < game.level.tol ? 'steady' : Math.abs(err) < 4 * game.level.tol ? 'slightly' : 'strongly';
	return `Geologist’s rumour: ${strength === 'steady' ? 'the vein looks steady' : `ore needs to ${err < 0 ? 'rise' : 'fall'} ${strength}`} ahead; water ripple ${game.run.beatShadow[x].toFixed(2)}.`;
}

function goldDraw(game) {
	plotResize();
	const ctx = plotDom.ctx, w = plotDom.w, h = plotDom.h, visible = turnVisible(game), cols = Math.min(8, visible);
	ctx.clearRect(0, 0, w, h);
	for (let x = 0; x < visible; x++) {
		const col = x % 8, row = Math.floor(x / 8), cw = w / Math.max(1, cols), ch = h / 3;
		const px = col * cw + cw / 2, py = row * ch + ch * 0.55, err = game.run.err[x], solved = Math.abs(err) < game.level.tol;
		ctx.fillStyle = '#9b7850'; ctx.beginPath(); ctx.ellipse(px, py, Math.min(cw * 0.35, 48), 22, 0, 0, Math.PI * 2); ctx.fill();
		ctx.strokeStyle = '#b9c8c5'; ctx.lineWidth = 1 + Math.min(4, game.run.beatShadow[x]); ctx.beginPath(); ctx.ellipse(px, py - 5, Math.min(cw * 0.3, 42), 10, 0, 0, Math.PI * 2); ctx.stroke();
		ctx.fillStyle = solved ? '#ffda48' : err > 0 ? '#887237' : '#544735';
		const count = solved ? 4 : err > 0 ? Math.min(9, 2 + Math.ceil(Math.abs(err) / game.level.tol)) : 3;
		for (let i = 0; i < count; i++) ctx.fillRect(px - 18 + (i % 5) * 8, py - 7 + Math.floor(i / 5) * 8, 5, 5);
		ctx.fillStyle = x === game.cursor ? '#fff' : '#bbb'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(`Day ${x + 1}`, px, row * ch + 14);
	}
}
skinGold.draw = goldDraw;
skinGold.cue = goldCue;
