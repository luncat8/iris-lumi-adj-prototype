// owns: row of integer sliders under the chart — build, layout, in-place updates
// edit for: column markup, type arrangement

const rowCols = []; // { el, items: [{ label, vsl, val }] }

// цвета/диапазоны берутся из chart/model в момент сборки, не на загрузке файла
function sliderTypes() {
	return [
		{ key: "a", n: "①", name: "импульс", color: COLORS.e1, min: -CFG.A_MAX, max: CFG.A_MAX, stage: 1 },
		{ key: "b", n: "②", name: "дальнее действие", color: COLORS.e2, min: -CFG.B_MAX, max: CFG.B_MAX, stage: 2 },
		{ key: "c", n: "③", name: "фильтр", color: COLORS.e3, min: 0, max: CFG.C_MAX, stage: 3 },
	];
}

function buildSliderRow(root, o) {
	rowCols.length = 0;
	root.innerHTML = "";
	const types = sliderTypes();

	for (let k = 0; k < o.K; k++) {
		const col = document.createElement("div");
		col.className = "scol";
		col.setAttribute("role", "group");
		col.setAttribute("aria-label", `Точка x=${k * CFG.S}`);
		const items = types.map((t) => {
			const box = document.createElement("div");
			box.className = "stype";
			const label = document.createElement("span");
			label.className = "sn";
			label.textContent = t.n;
			const vsl = createVSlider({
				value: 0,
				min: t.min,
				max: t.max,
				color: t.color,
				label: `${t.n} ${t.name}, точка x=${k * CFG.S}`,
				disabled: t.stage > o.stage,
				ghost: o.showSol ? o.sol[t.key][k] : null,
				onChange: (v) => o.onChange(t.key, k, v),
				onActive: () => o.onActive(k),
			});
			const val = document.createElement("span");
			val.className = "sval num";
			box.append(label, vsl.el, val);
			col.append(box);
			return { t, label, vsl, val };
		});
		col.addEventListener("mouseenter", () => o.onActive(k));
		root.append(col);
		rowCols.push({ el: col, items });
	}
}

function layoutSliderRow(dx) {
	for (let k = 0; k < rowCols.length; k++) {
		rowCols[k].el.style.left = PADL + k * CFG.S * dx - 32 + "px";
	}
}

function updateSliderRow(o) {
	for (let k = 0; k < rowCols.length; k++) {
		const col = rowCols[k];
		col.el.classList.toggle("on", k === o.activeK);
		for (const item of col.items) {
			const off = item.t.stage > o.stage;
			const v = o.params[item.t.key][k];
			item.vsl.sync(v);
			item.vsl.setDisabled(off);
			item.vsl.setGhost(o.showSol ? o.sol[item.t.key][k] : null);
			item.label.style.color = off ? "#c4c3bc" : item.t.color;
			item.val.textContent = v > 0 ? "+" + v : v < 0 ? "−" + -v : "0";
			item.val.style.color = off || v === 0 ? "#a3a29b" : item.t.color;
		}
	}
}

if (typeof module !== "undefined") module.exports = { buildSliderRow, layoutSliderRow, updateSliderRow };
