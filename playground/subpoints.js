// owns: independently seeded sparse availability masks
// edit for: eligible-point selection and retained fraction

function playgroundSubpoints(seed, eligible, fraction = 0.3) {
	let state = (seed ^ 0x53a9b4d1) >>> 0;
	const candidates = [];
	const enabled = new Uint8Array(eligible.length);
	for (let i = 0; i < eligible.length; i++) if (eligible[i]) candidates.push(i);
	for (let i = candidates.length - 1; i > 0; i--) {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		const j = Math.floor(state / 4294967296 * (i + 1));
		const value = candidates[i];
		candidates[i] = candidates[j];
		candidates[j] = value;
	}
	const count = candidates.length ? Math.max(1, Math.round(candidates.length * fraction)) : 0;
	for (let i = 0; i < count; i++) enabled[candidates[i]] = 1;
	return enabled;
}

if (typeof module !== 'undefined') module.exports = { playgroundSubpoints };
