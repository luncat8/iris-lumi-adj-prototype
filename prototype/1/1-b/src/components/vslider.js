// owns: integer vertical slider widget — drag, keys, ghost marker, disabled state
// edit for: key bindings, handle geometry

const VSL_H = 112;

function createVSlider(o) {
	let value = o.value;
	let ghost = o.ghost ?? null;
	let disabled = !!o.disabled;
	let dragging = false;

	const clamp = (v) => Math.max(o.min, Math.min(o.max, v));
	const yOf = (v) => ((o.max - v) / (o.max - o.min)) * (VSL_H - 8) + 4;

	const el = document.createElement("div");
	el.className = "vs";
	el.tabIndex = disabled ? -1 : 0;
	el.setAttribute("role", "slider");
	el.setAttribute("aria-label", o.label);
	el.setAttribute("aria-orientation", "vertical");
	el.setAttribute("aria-valuemin", o.min);
	el.setAttribute("aria-valuemax", o.max);
	el.title = o.label;
	el.style.setProperty("--c", o.color);

	const zeroLine = document.createElement("div");
	zeroLine.style.cssText = "position:absolute;left:0;right:0;height:1px;background:#b9b8b0";
	const bar = document.createElement("div");
	bar.style.cssText = "position:absolute;left:7px;width:6px;background:" + o.color + ";opacity:.45";
	const ghostEl = document.createElement("div");
	ghostEl.style.cssText = "position:absolute;left:-2px;right:-2px;height:3px;background:#16181d;border-radius:2px";
	const thumb = document.createElement("div");
	thumb.style.cssText = "position:absolute;left:1px;right:1px;height:8px;border-radius:2px;box-shadow:0 0 0 1px #fff;background:" + o.color;
	el.append(zeroLine, bar, ghostEl, thumb);

	function paint() {
		const y = yOf(value), y0 = yOf(clamp(0));
		el.setAttribute("aria-valuenow", value);
		zeroLine.style.top = y0 - 0.5 + "px";
		bar.style.top = Math.min(y, y0) + "px";
		bar.style.height = Math.abs(y - y0) + "px";
		thumb.style.top = y - 4 + "px";
		ghostEl.style.display = ghost === null ? "none" : "";
		if (ghost !== null) ghostEl.style.top = yOf(ghost) - 1.5 + "px";
	}

	function set(v) {
		const c = clamp(v);
		if (c === value) return;
		value = c;
		paint();
		o.onChange(c);
	}

	// внешняя синхронизация без обратного вызова
	function sync(v) {
		const c = clamp(v);
		if (c === value) return;
		value = c;
		paint();
	}

	function setGhost(g) {
		const c = g === null ? null : clamp(g);
		if (c === ghost) return;
		ghost = c;
		paint();
	}

	function setDisabled(b) {
		if (!!b === disabled) return;
		disabled = !!b;
		el.tabIndex = disabled ? -1 : 0;
		if (disabled) el.setAttribute("aria-disabled", "true");
		else el.removeAttribute("aria-disabled");
	}

	function fromEvent(e) {
		const r = el.getBoundingClientRect();
		if (!r.height) return value;
		const t = (e.clientY - r.top - 4) / (r.height - 8);
		return clamp(Math.round(o.max - t * (o.max - o.min)));
	}

	el.addEventListener("pointerdown", (e) => {
		if (disabled) return;
		el.setPointerCapture(e.pointerId);
		dragging = true;
		o.onActive?.();
		set(fromEvent(e));
	});
	el.addEventListener("pointermove", (e) => {
		if (dragging && !disabled) set(fromEvent(e));
	});
	el.addEventListener("pointerup", () => (dragging = false));
	el.addEventListener("pointercancel", () => (dragging = false));

	el.addEventListener("keydown", (e) => {
		if (disabled) return;
		const k = e.key;
		let v = null;
		if (k === "ArrowUp" || k === "ArrowRight") v = value + 1;
		else if (k === "ArrowDown" || k === "ArrowLeft") v = value - 1;
		else if (k === "PageUp") v = value + 3;
		else if (k === "PageDown") v = value - 3;
		else if (k === "Home") v = o.min;
		else if (k === "End") v = o.max;
		else if (k === "0" || k === "Delete" || k === "Backspace") v = clamp(0);
		if (v === null) return;
		e.preventDefault();
		set(v);
	});
	el.addEventListener("dblclick", () => {
		if (!disabled) set(clamp(0));
	});
	el.addEventListener("focus", () => o.onActive?.());

	paint();
	if (disabled) setDisabled(true);
	return { el, sync, setGhost, setDisabled, get: () => value };
}

if (typeof module !== "undefined") module.exports = { createVSlider };
