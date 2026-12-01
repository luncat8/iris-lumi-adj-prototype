// owns: vertical slider widget — drag, arrow keys, double-click reset
// edit for: step behavior, key bindings, handle geometry

const VSL_TRACK_H = 116;
const VSL_TRACK_W = 14;
const VSL_HANDLE = 18;

function createVSlider(o) {
	const bipolar = o.min < 0 && o.max > 0;
	let value = o.value;
	let dragging = false;

	const clampSnap = (v) => {
		const s = Math.round(v / o.step) * o.step;
		const r = Number(Math.min(o.max, Math.max(o.min, s)).toFixed(2));
		return r === 0 ? 0 : r;
	};

	const el = document.createElement("div");
	el.className = "vsl";
	el.tabIndex = 0;
	el.setAttribute("role", "slider");
	el.setAttribute("aria-label", o.label);
	el.setAttribute("aria-valuemin", o.min);
	el.setAttribute("aria-valuemax", o.max);
	el.style.setProperty("--c", o.color);

	const zeroLine = document.createElement("div");
	zeroLine.className = "vsl-zero";
	const fill = document.createElement("div");
	fill.className = "vsl-fill";
	const handle = document.createElement("div");
	handle.className = "vsl-handle";
	handle.style.width = handle.style.height = VSL_HANDLE + "px";
	el.append(zeroLine, fill, handle);

	function paint() {
		const f = (value - o.min) / (o.max - o.min);
		const zeroF = bipolar ? (0 - o.min) / (o.max - o.min) : 0;
		el.setAttribute("aria-valuenow", value);
		zeroLine.style.display = bipolar ? "" : "none";
		zeroLine.style.top = (1 - zeroF) * VSL_TRACK_H - 0.5 + "px";
		fill.style.top = (1 - Math.max(f, zeroF)) * VSL_TRACK_H + "px";
		fill.style.height = Math.abs(f - zeroF) * VSL_TRACK_H + "px";
		handle.style.top = (1 - f) * VSL_TRACK_H - VSL_HANDLE / 2 + "px";
	}

	function set(v) {
		value = clampSnap(v);
		paint();
	}

	// внешняя синхронизация без обратного вызова; во время перетаскивания значение уже совпадает
	function sync(v) {
		const c = clampSnap(v);
		if (c === value) return;
		value = c;
		paint();
	}

	function fromY(clientY) {
		const b = el.getBoundingClientRect();
		if (!b.height) return value;
		const f = 1 - (clientY - b.top) / b.height;
		return clampSnap(o.min + f * (o.max - o.min));
	}

	el.addEventListener("pointerdown", (e) => {
		if (e.button !== 0) return;
		e.preventDefault();
		dragging = true;
		el.setPointerCapture(e.pointerId);
		const v = fromY(e.clientY);
		set(v);
		o.onChange(value);
	});
	el.addEventListener("pointermove", (e) => {
		if (!dragging) return;
		const v = fromY(e.clientY);
		if (v === value) return;
		set(v);
		o.onChange(value);
	});
	const up = (e) => {
		if (!dragging) return;
		dragging = false;
		try {
			el.releasePointerCapture(e.pointerId);
		} catch {
			// pointer уже отпущен
		}
		o.onCommit();
	};
	el.addEventListener("pointerup", up);
	el.addEventListener("pointercancel", up);

	el.addEventListener("keydown", (e) => {
		let v = null;
		switch (e.key) {
			case "ArrowUp":
			case "ArrowRight":
				v = value + o.step;
				break;
			case "ArrowDown":
			case "ArrowLeft":
				v = value - o.step;
				break;
			case "PageUp":
				v = value + 1;
				break;
			case "PageDown":
				v = value - 1;
				break;
			case "Home":
				v = o.min;
				break;
			case "End":
				v = o.max;
				break;
			default:
				return;
		}
		e.preventDefault();
		set(v);
		o.onChange(value);
		o.onCommit();
	});
	el.addEventListener("dblclick", () => {
		set(bipolar ? 0 : o.min);
		o.onChange(value);
		o.onCommit();
	});

	paint();
	return { el, sync, get: () => value };
}

if (typeof module !== "undefined") module.exports = { createVSlider };
