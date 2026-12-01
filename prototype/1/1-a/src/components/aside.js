// owns: right column — match panel, point inspector, puzzle checks
// edit for: inspector rows, check wording

const asideRefs = { cells: [], fields: null };

function buildAside(o) {
	const strip = $("match-strip");
	for (let i = 0; i < N; i++) {
		const cell = document.createElement("div");
		cell.className = "mcell";
		strip.append(cell);
		asideRefs.cells.push(cell);
	}

	const fields = $("fields");
	const mk = (t) =>
		createNumField({
			label: t.name,
			color: t.color,
			value: 0,
			range: t.range,
			getValue: () => o.getParam(t.key),
			onChange: (v) => o.onChange(t.key, v),
			onCommit: o.onCommit,
		});
	const list = [
		{ key: "v1", name: TYPE_NAMES.v1, color: TYPE_COLORS.v1, range: R1 },
		{ key: "v2", name: TYPE_NAMES.v2, color: TYPE_COLORS.v2, range: R2 },
		{ key: "s", name: TYPE_NAMES.s, color: TYPE_COLORS.s, range: R3 },
	];
	asideRefs.fields = list.map((t) => {
		const f = mk(t);
		fields.append(f.el);
		return f;
	});
}

function renderMatch(a) {
	$("match-count").textContent = a.matched;
	for (let i = 0; i < N; i++) {
		asideRefs.cells[i].style.background = devColor(a.delta[i]);
		asideRefs.cells[i].title = `x=${i}: Δ ${fmtSigned(a.delta[i])}`;
	}
}

function renderPoint(a) {
	const x = a.selectedX;
	$("point-x").textContent = x;
	$("pt-initial").textContent = fmtPlain(a.puzzle.initial[x]);
	$("pt-target").textContent = fmtPlain(a.puzzle.target[x]);
	$("pt-result").textContent = fmtPlain(a.curve.result[x]);
	const dEl = $("pt-delta");
	dEl.textContent = fmtSigned(a.delta[x]);
	dEl.style.color = a.selMatch ? "#16a34a" : devColor(a.delta[x]);

	const alignBtn = $("btn-align");
	alignBtn.disabled = a.selMatch;
	$("align-hint").textContent = a.selMatch ? "точка совпадает" : `1я → ${fmtSigned(a.needV1)}`;

	const warn = $("align-warn");
	warn.hidden = !a.shortOf;
	if (a.shortOf) warn.textContent = `Одной 1й не хватает: нужно ${fmtPlain(a.needV1)} при пределе ±${R1.max}. Подведите кривую раньше — 2й или 3й.`;

	asideRefs.fields[0].sync(a.params.v1[x]);
	asideRefs.fields[1].sync(a.params.v2[x]);
	asideRefs.fields[2].sync(a.params.s[x]);

	$("req-shift").textContent = fmtSigned(a.needed[x]);
	$("req-v1").textContent = fmtSigned(a.curve.c1[x]);
	$("req-v2").textContent = fmtSigned(a.curve.c2[x]);
	$("req-s").textContent = fmtSigned(a.curve.c3[x]);
}

function renderChecks(puzzle) {
	const { checks } = puzzle;
	const rows = [
		{
			ok: !checks.only1.passable,
			title: "Только 1я",
			detail: checks.only1.passable
				? `совпадает, max|1я| = ${checks.only1.bestMaxAbs.toFixed(1)}`
				: `нужна 1я = ${checks.only1.bestMaxAbs.toFixed(1)} при пределе ${R1.max} (x=${checks.only1.atX})`,
			note: "точно",
		},
		{
			ok: !checks.only12.passable,
			title: "1я + 2я",
			detail: `лучшая из ${checks.only12.attempts} попыток: max|1я| = ${checks.only12.bestMaxAbs.toFixed(1)}`,
			note: "поиск",
		},
		{
			ok: !checks.only13.passable,
			title: "1я + 3я",
			detail: `лучшая из ${checks.only13.attempts} попыток: max|1я| = ${checks.only13.bestMaxAbs.toFixed(1)}`,
			note: "для справки",
		},
	];

	let html = `<div class="checks">`;
	for (const r of rows) {
		html += `<div class="check-row">`;
		html += r.ok
			? `<span class="check-ok"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg></span>`
			: `<span class="check-warn">!</span>`;
		html += `<div><div class="check-title">${r.title} — ${r.ok ? "не проходит" : "проходит"}</div>`;
		html += `<div class="check-detail tnum">${r.detail} · ${r.note}</div></div>`;
		html += `</div>`;
	}
	html += `</div>`;
	$("checks").innerHTML = html;

	$("checks-solution").textContent =
		`Решение (все три): max|1я| = ${checks.solutionMaxAbs.toFixed(1)}, 3я используется в ${checks.solutionStops} из ${N} точек.`;
	const deg = $("checks-degraded");
	deg.hidden = !puzzle.degraded;
	if (puzzle.degraded) deg.textContent = "Не удалось гарантировать, что без 3й не пройти. Нажмите «Новая случайная».";
}

if (typeof module !== "undefined") module.exports = { buildAside, renderMatch, renderPoint, renderChecks };
