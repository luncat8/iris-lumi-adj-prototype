// owns: stepped vertical slider interaction and witness marker
// edit for: pointer/keyboard behavior, accessibility, slider geometry, external freeze

function playgroundSlider(control, color, onChange, onActive) {
	const el = document.createElement('div');
	el.className = 'pg-slider';
	el.tabIndex = control.enabled ? 0 : -1;
	el.setAttribute('role', 'slider');
	el.setAttribute('aria-label', `${control.name}, x=${control.x}${control.enabled ? '' : ', unavailable'}`);
	el.setAttribute('aria-orientation', 'vertical');
	el.setAttribute('aria-valuemin', control.min);
	el.setAttribute('aria-valuemax', control.max);
	el.setAttribute('aria-disabled', String(!control.enabled));
	el.style.setProperty('--control-color', color);
	const track = document.createElement('i');
	track.className = 'pg-slider-fill';
	const zero = document.createElement('i');
	zero.className = 'pg-slider-zero';
	const ghost = document.createElement('i');
	ghost.className = 'pg-slider-ghost';
	const thumb = document.createElement('i');
	thumb.className = 'pg-slider-thumb';
	el.append(track, zero, ghost, thumb);
	let dragging = false, frozen = false;
	const position = value => 4 + (control.max - value) / (control.max - control.min) * 104;
	// play mode freezes columns outside the current chapter without touching `enabled`
	function sync(reveal, freeze = false) {
		if (frozen !== freeze) {
			frozen = freeze;
			el.tabIndex = control.enabled && !frozen ? 0 : -1;
			el.setAttribute('aria-disabled', String(!control.enabled || frozen));
		}
		const y = position(control.value), origin = position(0);
		el.setAttribute('aria-valuenow', control.value);
		thumb.style.top = y - 4 + 'px';
		zero.style.top = origin + 'px';
		track.style.top = Math.min(y, origin) + 'px';
		track.style.height = Math.abs(y - origin) + 'px';
		ghost.hidden = !reveal;
		ghost.style.top = position(control.solution) - 1 + 'px';
	}
	function set(value) {
		if (!control.enabled || frozen) return;
		const decimals = (String(control.step).split('.')[1] || '').length;
		const quantized = Number((control.min + Math.round((value - control.min) / control.step) * control.step).toFixed(decimals));
		const next = Math.max(control.min, Math.min(control.max, quantized));
		if (control.value !== next) onChange(control, next);
	}
	function pointer(event) {
		const rect = el.getBoundingClientRect();
		if (rect.height <= 8) return;
		set(control.max - (event.clientY - rect.top - 4) / (rect.height - 8) * (control.max - control.min));
	}
	el.addEventListener('pointerdown', event => {
		if (!control.enabled || frozen || event.button !== 0) return;
		event.preventDefault();
		el.focus();
		el.setPointerCapture(event.pointerId);
		dragging = true;
		onActive(control.x);
		pointer(event);
	});
	el.addEventListener('pointermove', event => { if (dragging) pointer(event); });
	el.addEventListener('pointerup', () => { dragging = false; });
	el.addEventListener('pointercancel', () => { dragging = false; });
	el.addEventListener('lostpointercapture', () => { dragging = false; });
	el.addEventListener('focus', () => onActive(control.x));
	el.addEventListener('dblclick', () => set(0));
	el.addEventListener('keydown', event => {
		if (!control.enabled || frozen) return;
		let value;
		switch (event.key) {
			case 'ArrowUp': case 'ArrowRight': value = control.value + control.step; break;
			case 'ArrowDown': case 'ArrowLeft': value = control.value - control.step; break;
			case 'PageUp': value = control.value + 3 * control.step; break;
			case 'PageDown': value = control.value - 3 * control.step; break;
			case 'Home': value = control.min; break;
			case 'End': value = control.max; break;
			case '0': case 'Delete': case 'Backspace': value = 0; break;
			default: return;
		}
		event.preventDefault();
		set(value);
	});
	sync(false);
	return { el, sync };
}

if (typeof module !== 'undefined') module.exports = { playgroundSlider };
