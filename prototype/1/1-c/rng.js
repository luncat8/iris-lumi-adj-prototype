// owns: seeded deterministic RNG (mulberry32) so targets/trials are repeatable.
const RNG = (function () {
	let s = 1;
	function seed(n) {
		s = n >>> 0;
		if (s === 0) s = 0x9e3779b9;
	}
	function next() {
		s = (s + 0x6D2B79F5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}
	function range(min, max) { return min + (max - min) * next(); }
	function intRange(min, max) { return Math.floor(range(min, max + 1)); }
	return {
		seed, next, range, intRange,
		get state() { return s; }
	};
})();
if (typeof module !== 'undefined') module.exports = RNG;
