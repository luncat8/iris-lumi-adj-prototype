// owns: seeded pseudo random numbers (mulberry32)
// edit for: generator algorithm, seeding

function rngCreate(seed) {
	return { s: seed >>> 0 };
}

function rngNext(r) {
	r.s = (r.s + 0x6D2B79F5) >>> 0;
	let t = r.s;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function rngRange(r, lo, hi) {
	return lo + (hi - lo) * rngNext(r);
}

function rngChance(r, p) {
	return rngNext(r) < p;
}

if (typeof module !== 'undefined') module.exports = { rngCreate, rngNext, rngRange, rngChance };
