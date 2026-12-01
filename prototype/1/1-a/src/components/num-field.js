// owns: numeric input with local text state (keeps partial input like "1." intact)
// edit for: commit / normalize rules

function createNumField(o) {
	const clamp = (v) => Math.min(o.range.max, Math.max(o.range.min, v));
	let txt = String(o.value);

	const label = document.createElement("label");
	label.className = "nf";
	const name = document.createElement("span");
	name.className = "nf-name";
	const dot = document.createElement("i");
	dot.className = "dot";
	dot.style.background = o.color;
	name.append(dot, document.createTextNode(o.label));
	const input = document.createElement("input");
	input.type = "number";
	input.inputMode = "decimal";
	input.step = o.range.step;
	input.min = o.range.min;
	input.max = o.range.max;
	input.value = txt;
	label.append(name, input);

	input.addEventListener("input", () => {
		txt = input.value;
		const v = parseFloat(input.value);
		if (Number.isFinite(v)) o.onChange(snapTo(clamp(v), o.range.step));
	});
	input.addEventListener("blur", () => {
		const v = parseFloat(input.value);
		const final = Number.isFinite(v) ? snapTo(clamp(v), o.range.step) : o.getValue();
		o.onChange(final);
		txt = String(final);
		input.value = txt;
		o.onCommit();
	});
	input.addEventListener("keydown", (e) => {
		if (e.key === "Enter") input.blur();
	});

	// внешнее обновление: не затираем текст, пока он совпадает с числом
	function sync(v) {
		if (parseFloat(txt) === v) return;
		txt = String(v);
		input.value = txt;
	}

	return { el: label, sync };
}

if (typeof module !== "undefined") module.exports = { createNumField };
