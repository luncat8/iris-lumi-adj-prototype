// owns: slider columns for the visible window — build per window, update in place
// edit for: column markup, lock rules

const slCols = []; // { el, x, pill, r1, r2, r3, v1, v2, v3 }

function buildSliders(root, o) {
	slCols.length = 0;
	root.innerHTML = "";

	for (const x of o.xs) {
		const col = document.createElement("div");
		col.className = "col";

		const head = document.createElement("div");
		head.className = "colhead";
		const xlab = document.createElement("span");
		xlab.className = "xlab";
		xlab.textContent = `x${x}`;
		const pill = document.createElement("span");
		pill.className = "errpill";
		head.append(xlab, pill);
		head.addEventListener("click", () => o.onSelect(x));

		const mkRange = (type, min, max, step, val, fmtFn) => {
			const row = document.createElement("div");
			row.className = "srow";
			const chip = document.createElement("span");
			chip.className = `chip c${type}`;
			chip.textContent = String(type);
			const input = document.createElement("input");
			input.type = "range";
			input.min = min;
			input.max = max;
			input.step = step;
			input.value = val;
			input.addEventListener("input", () => o.onChange(type, x, Number(input.value)));
			const num = document.createElement("span");
			num.className = "val mono";
			num.textContent = fmtFn(val);
			row.append(chip, input, num);
			return { row, input, num };
		};
		const mkLock = (type, fromX) => {
			const row = document.createElement("div");
			row.className = "srow";
			const chip = document.createElement("span");
			chip.className = `chip c${type}`;
			chip.textContent = String(type);
			const lock = document.createElement("span");
			lock.className = "lock mono";
			lock.textContent = `с x${fromX}`;
			row.append(chip, lock);
			return { row };
		};

		const r1 = mkRange(1, -3, 3, 1, o.a1[x], (v) => (v > 0 ? "+" + v : String(v)));
		const r2 = x >= Q3_UNLOCK2 ? mkRange(2, -3, 3, 0.1, o.a2[x], (v) => fmt(v, 1)) : mkLock(2, Q3_UNLOCK2);
		const r3 = x >= Q3_UNLOCK3 ? mkRange(3, 0, 0.8, 0.05, o.a3[x], (v) => v.toFixed(2)) : mkLock(3, Q3_UNLOCK3);

		col.append(head, r1.row, r2.row, r3.row);
		root.append(col);
		slCols.push({ el: col, x, pill, r1, r2, r3 });
	}
}

function updateSliders(o) {
	for (const c of slCols) {
		const x = c.x;
		const e = Math.abs(o.comp.result[x] - o.puzzle.target[x]);
		const col = errColor(e);
		c.pill.textContent = fmt(o.comp.result[x] - o.puzzle.target[x]);
		c.pill.style.background = col + "26";
		c.pill.style.color = col;
		c.el.classList.toggle("seld", o.sel === x);

		c.r1.input.value = o.a1[x];
		c.r1.num.textContent = o.a1[x] > 0 ? "+" + o.a1[x] : String(o.a1[x]);
		if (c.r2.input) {
			c.r2.input.value = o.a2[x];
			c.r2.num.textContent = fmt(o.a2[x], 1);
		}
		if (c.r3.input) {
			c.r3.input.value = o.a3[x];
			c.r3.num.textContent = o.a3[x].toFixed(2);
		}
	}
}

if (typeof module !== "undefined") module.exports = { buildSliders, updateSliders };
