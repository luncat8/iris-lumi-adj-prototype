// owns: runnable engine catalogue
// edit for: adding validated engine adapters

function playgroundEngines() {
	return [playground1b, playground1a, playground1e, playground1cA, playground1cB, playground1cC, playgroundQwen];
}

if (typeof module !== 'undefined') module.exports = { playgroundEngines };
