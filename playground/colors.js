// owns: shared plot palette and numeric formatting
// edit for: loss thresholds, type colors, signed readouts

const playgroundColors = {
	types: ['#2563eb', '#b52bba', '#0891b2'],
	target: '#20252d', base: '#96958e', good: '#188251',
};

function playgroundLossColor(error, tolerance) {
	const distance = Math.abs(error);
	if (distance < tolerance) return playgroundColors.good;
	const blend = Math.min(1, Math.sqrt(distance / 3));
	return `hsl(${Math.round(70 - 70 * blend)}, 78%, 39%)`;
}

function playgroundNumber(value) {
	if (Math.abs(value) < 0.0005) return '0.000';
	if (Math.abs(value) > 9999) return value.toExponential(2);
	return (value > 0 ? '+' : '−') + Math.abs(value).toFixed(3);
}

if (typeof module !== 'undefined') module.exports = { playgroundColors, playgroundLossColor, playgroundNumber };
