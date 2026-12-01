// owns: slider grid under chart points — build once, update texts/classes in place
// edit for: column layout, per-type arrangement

const gridCols = []; // { el, delta, vals: [3 spans], vsl: [3 widgets] }

function buildSliderGrid(root, o) {
	const { padL, padR } = chartGeom();
	root.style.paddingLeft = padL;
	root.style.paddingRight = padR;

	const types = [
		{ key: "v1", name: TYPE_NAMES.v1, color: TYPE_COLORS.v1, range: R1 },
		{ key: "v2", name: TYPE_NAMES.v2, color: TYPE_COLORS.v2, range: R2 },
		{ key: "s", name: TYPE_NAMES.s, color: TYPE_COLORS.s, range: R3 },
	];

	for (let i = 0; i < N; i++) {
		const col = document.createElement("div");
		col.className = "gcol";

		const gx = document.createElement("div");
		gx.className = "gx";
		gx.textContent = `x=${i}`;
		const delta = document.createElement("div");
		delta.className = "gdelta tnum";

		const row = document.createElement("div");
		row.className = "gsliders";
		const vsl = types.map((t) => {
			const w = createVSlider({
				value: 0,
				min: t.range.min,
				max: t.range.max,
				step: t.range.step,
				color: t.color,
				label: `${t.name}, x=${i}`,
				onChange: (v) => o.onChange(t.key, i, v),
				onCommit: o.onCommit,
			});
			row.append(w.el);
			return w;
		});

		const vals = types.map((t) => {
			const v = document.createElement("div");
			v.className = "gv";
			const dot = document.createElement("i");
			dot.className = "dot";
			dot.style.background = t.color;
			const num = document.createElement("span");
			num.className = "tnum";
			v.append(dot, num);
			return num;
		});

		col.append(gx, delta, row, ...vals);
		col.addEventListener("mouseenter", () => o.onHover(i));
		col.addEventListener("mouseleave", () => o.onHover(null));
		col.addEventListener("click", () => o.onSelect(i));
		root.append(col);
		gridCols.push({ el: col, delta, vals, vsl });
	}
}

function updateSliderGrid(a) {
	for (let i = 0; i < N; i++) {
		const c = gridCols[i];
		const ok = isMatch(a.delta[i]);
		c.delta.textContent = ok ? "✓" : fmtSigned(a.delta[i]);
		c.delta.style.color = ok ? "#16a34a" : devColor(a.delta[i]);
		c.el.classList.toggle("sel", i === a.selectedX);
		c.el.classList.toggle("hov", i === a.hoverX && i !== a.selectedX);
		for (let k = 0; k < 3; k++) c.vsl[k].sync(a.params[["v1", "v2", "s"][k]][i]);
		c.vals[0].textContent = fmtSigned(a.params.v1[i]);
		c.vals[1].textContent = fmtSigned(a.params.v2[i]);
		c.vals[2].textContent = fmtPlain(a.params.s[i]);
	}
}

if (typeof module !== "undefined") module.exports = { buildSliderGrid, updateSliderGrid };
