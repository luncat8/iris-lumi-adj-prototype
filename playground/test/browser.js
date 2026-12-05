// owns: real Chromium smoke of root boot, slider interaction and configuration lifecycle
// edit for: browser regressions, file/HTTP loading and responsive alignment checks

const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const { testRoot } = require('./load.js');

async function launch() {
	if (process.env.CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'], headless: true });
	const packed = require('@sparticuz/chromium');
	// The npm-distributed libraries keep tests offline even on a minimal Linux host.
	const binaryRoot = path.resolve(path.dirname(require.resolve('@sparticuz/chromium')), '../bin');
	await packed.inflate(path.join(binaryRoot, 'al2023.tar.br'));
	packed.setupLambdaEnvironment(path.join(os.tmpdir(), 'al2023/lib'));
	return chromium.launch({
		executablePath: await packed.default.executablePath(), headless: true,
		args: packed.default.args.filter(arg => !['--disable-web-security', '--allow-running-insecure-content', '--disable-site-isolation-trials'].includes(arg)),
	});
}

async function run() {
	const browser = await launch();
	const server = http.createServer(async (request, response) => {
		const url = new URL(request.url, 'http://localhost');
		const file = path.join(testRoot, url.pathname === '/' ? 'index.html' : url.pathname);
		if (!file.startsWith(testRoot + path.sep)) { response.writeHead(403).end(); return; }
		try {
			const contentType = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html';
			response.setHeader('Content-Type', contentType);
			response.end(await fs.readFile(file));
		} catch { response.writeHead(404).end(); }
	});
	await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
	try {
		const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
		const errors = [], external = [];
		page.on('pageerror', error => errors.push(error.message));
		page.on('requestfailed', request => errors.push(`${request.url()}: ${request.failure().errorText}`));
		page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith('http://127.0.0.1:')) external.push(request.url()); });
		const ui = name => page.locator(`[data-ui="${name}"]`);
		const action = name => page.locator(`[data-action="${name}"]`);
		const sliders = page.locator('.pg-slider');
		const gold = name => page.locator(`[data-gold="${name}"]`);
		const goldAction = name => page.locator(`[data-gold-action="${name}"]`).first();
		const setPoints = async index => { await ui('points').fill(String(index)); await ui('points').dispatchEvent('input'); };
		const value = async slider => Number(await slider.getAttribute('aria-valuenow'));
		const snapshot = () => page.locator('.pg-column').evaluateAll(columns => columns.map(column => ({
			x: column.querySelector('.pg-point-label').textContent,
			loss: column.querySelector('output').textContent,
			controls: [...column.querySelectorAll('[role="slider"]')].map(slider => [slider.getAttribute('aria-valuenow'), slider.getAttribute('aria-disabled'), slider.querySelector('.pg-slider-ghost').style.top]),
		})));
		await page.goto(pathToFileURL(path.join(testRoot, 'index.html')).href);
		assert.equal(await page.locator('#gold-game').isVisible(), true);
		assert.ok((await page.locator('.gold-navigation').boundingBox()).y < 680, 'Desktop decisions must fit without a large introductory area');
		assert.equal(await goldAction('advance').isDisabled(), true);
		assert.equal(await page.locator('[data-gold-control="2"]').isDisabled(), true);
		const originalCatch = await gold('current').textContent();
		const originalForecast = await gold('next').textContent();
		const feed = page.getByRole('slider', { name: 'Feed gate offset', exact: true });
		await feed.focus(); await feed.press('End');
		assert.notEqual(await gold('current').textContent(), originalCatch);
		await page.getByRole('slider', { name: 'Water-flow trim', exact: true }).fill('8');
		assert.notEqual(await gold('next').textContent(), originalForecast);
		await goldAction('restore').click();
		assert.equal(await gold('current').textContent(), originalCatch);
		await goldAction('wash').click();
		const recorded = await gold('total').textContent();
		assert.equal(await goldAction('wash').isDisabled(), true);
		await goldAction('advance').click();
		assert.match(await gold('location').textContent(), /STATION 2/);
		assert.equal(await page.locator('[data-gold-control="2"]').isDisabled(), false);
		await goldAction('back').click();
		assert.equal(await gold('total').textContent(), '0.0 g');
		assert.equal(await goldAction('back').isDisabled(), true);
		await goldAction('wash').click();
		assert.equal(await gold('total').textContent(), recorded);
		await goldAction('advance').click();
		for (let k = 1; k < 8; k++) { await goldAction('wash').click(); await goldAction('advance').click(); }
		assert.equal(await gold('summary').isVisible(), true);
		assert.equal(await feed.isDisabled(), true);
		await gold('summary').getByRole('button', { name: 'Retry this river' }).click();
		assert.equal(await gold('summary').isHidden(), true);
		assert.equal(await gold('current').textContent(), originalCatch);
		await page.setViewportSize({ width: 390, height: 900 });
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Gold game must fit mobile width');
		assert.equal(await page.locator('.gold-pocket-assay').isVisible(), true);
		await feed.fill('-9');
		assert.match(await gold('current').textContent(), new RegExp((await gold('pocket-current').textContent()).replace('.', '\\.')));
		await goldAction('restore').click();
		await page.setViewportSize({ width: 1440, height: 1100 });
		await page.getByRole('button', { name: 'Curve lab', exact: true }).click();
		assert.equal(await sliders.count(), 36);
		assert.equal(await ui('engine').locator('option').count(), 7);
		assert.match(await ui('evidence-detail').textContent(), /Other pairs and uniqueness are not proved/);
		const initial = await snapshot();
		const first = sliders.first();
		await first.evaluate(el => { el.dataset.identity = 'retained'; });
		await first.focus(); await first.press('ArrowUp');
		assert.equal(await value(first), 1);
		await first.press('PageUp'); assert.equal(await value(first), 4);
		await first.press('End'); assert.equal(await value(first), 9);
		await first.press('ArrowUp'); assert.equal(await value(first), 9);
		await first.press('Home'); assert.equal(await value(first), -9);
		await first.press('0'); assert.equal(await value(first), 0);
		assert.equal(await first.getAttribute('data-identity'), 'retained');
		const rect = await first.boundingBox();
		await page.mouse.move(rect.x + 10, rect.y + 6); await page.mouse.down();
		await page.mouse.move(rect.x + 10, rect.y + 108, { steps: 6 }); await page.mouse.up();
		assert.equal(await value(first), -9);
		await first.dblclick(); assert.equal(await value(first), 0);
		await action('reveal').click();
		assert.equal(await page.locator('.pg-slider-ghost:visible').count(), 36);
		assert.equal(await value(first), 0);
		await action('apply').click();
		assert.equal(await ui('matched').textContent(), '72/72');
		assert.equal(await ui('max').textContent(), '0.000');
		await action('reset').click();
		assert.equal(await value(first), 0);
		await ui('task').selectOption('line');
		assert.equal(await page.locator('.pg-slider-ghost:visible').count(), 0);
		assert.equal(await action('apply').isHidden(), true);
		assert.equal(await ui('message').textContent(), '');
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '72/72');
		await ui('task').selectOption('curve');
		assert.deepEqual(await snapshot(), initial);
		await ui('stage').selectOption('1');
		assert.equal(await page.locator('[role="slider"][aria-disabled="true"]').count(), 24);
		const disabled = page.locator('[role="slider"][aria-disabled="true"]').first();
		assert.equal(await disabled.getAttribute('tabindex'), '-1');
		await disabled.dispatchEvent('keydown', { key: 'End' });
		assert.equal(await value(disabled), 0);
		assert.equal(await ui('subpoints').isDisabled(), true);
		await ui('stage').selectOption('3');
		await ui('subpoints').check();
		assert.equal(await page.locator('[role="slider"][aria-disabled="true"]').count(), 8);
		const sparse = await snapshot();
		for (const mask of [1, 2, 4, 3, 5, 6, 7]) {
			await page.locator(`[data-action="fit"][data-mask="${mask}"]:not([data-strategy])`).click();
			await page.waitForFunction(() => document.querySelector('[data-ui="controls"]').disabled === false);
			assert.match(await ui('message').textContent(), /Best-effort.*max \|Δ\|/);
			const controls = await sliders.evaluateAll(elements => elements.map(el => ({ value: Number(el.getAttribute('aria-valuenow')), type: el.parentElement.querySelector('span').textContent, disabled: el.getAttribute('aria-disabled') === 'true' })));
			for (const control of controls) if (control.disabled || !(mask & (1 << (Number.parseInt(control.type) - 1)))) assert.equal(control.value, 0);
		}
		await page.locator('[data-strategy="human"]').click();
		await page.waitForFunction(() => document.querySelector('[data-ui="controls"]').disabled === false);
		assert.match(await ui('message').textContent(), /Human-like/);
		await action('reset').click();
		assert.equal(await ui('message').textContent(), '');
		assert.deepEqual(await snapshot(), sparse);
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '72/72');
		await ui('seed').fill('18'); await ui('seed').press('Tab');
		await ui('seed').fill('20261203'); await ui('seed').press('Tab');
		assert.deepEqual(await snapshot(), sparse);
		await setPoints(3);
		assert.equal(await ui('points-value').textContent(), '24');
		assert.equal(await sliders.count(), 72);
		assert.equal(await page.locator('[role="slider"][aria-disabled="true"]').count(), 17);
		await page.evaluate(() => {
			document.body.dataset.fitTicks = '0';
			const timer = setInterval(() => { document.body.dataset.fitTicks = String(Number(document.body.dataset.fitTicks) + 1); }, 5);
			document.addEventListener('stop-fit-timer', () => clearInterval(timer), { once: true });
		});
		await page.locator('[data-action="fit"][data-mask="7"]:not([data-strategy])').click();
		await page.waitForFunction(() => document.querySelector('[data-ui="controls"]').disabled === false);
		const ticks = await page.evaluate(() => { document.dispatchEvent(new Event('stop-fit-timer')); return Number(document.body.dataset.fitTicks); });
		assert.ok(ticks > 2, 'Search must yield to browser tasks');
		await action('reset').click();
		await page.setViewportSize({ width: 390, height: 900 });
		await page.waitForFunction(() => document.querySelector('canvas').style.width === '1881px');
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		const alignment = await page.evaluate(() => {
			const canvas = document.querySelector('canvas').getBoundingClientRect();
			const column = document.querySelector('.pg-column').getBoundingClientRect();
			return column.left + column.width / 2 - canvas.left;
		});
		assert.ok(Math.abs(alignment - 48) < 1);
		await page.locator('.pg-scroll').evaluate(el => { el.scrollLeft = 800; });
		const midSlider = sliders.nth(36);
		await midSlider.focus(); await midSlider.press('ArrowUp'); assert.equal(await value(midSlider), 1);
		const scroll = await page.locator('.pg-scroll').evaluate(el => el.scrollLeft);
		assert.ok(scroll > 0);
		await action('new').click();
		assert.notEqual(await ui('seed').inputValue(), '20261203');
		assert.equal(await ui('message').textContent(), '');
		await page.setViewportSize({ width: 1440, height: 1100 });
		await setPoints(0);
		await ui('subpoints').uncheck();
		await ui('seed').fill('-5.9'); await ui('seed').press('Tab');
		assert.equal(await ui('seed').inputValue(), '0');
		await ui('seed').fill('20261203'); await ui('seed').press('Tab');
		for (const input of await page.locator('[data-visibility], [data-influence]').all()) { await input.uncheck(); await input.check(); }
		const url = `http://127.0.0.1:${server.address().port}/`;
		await page.goto(url);
		assert.equal(await page.locator('#gold-game').isVisible(), true);
		await page.getByRole('button', { name: 'Curve lab', exact: true }).click();
		assert.equal(await sliders.count(), 36);
		assert.equal(await ui('seed').inputValue(), '20261203');
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '72/72');
		await ui('engine').selectOption('1-a');
		assert.equal(await sliders.count(), 36);
		assert.equal(await ui('stage').isDisabled(), true);
		assert.equal(await ui('task').isDisabled(), true);
		assert.equal(await ui('points').isDisabled(), true);
		assert.equal(await ui('subpoints').isDisabled(), false);
		assert.match(await ui('evidence-detail').textContent(), /heuristic/);
		const floatStep = sliders.first();
		await floatStep.focus(); await floatStep.press('ArrowUp');
		assert.equal(await value(floatStep), 0.5);
		await floatStep.press('0');
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '12/12');
		assert.ok(parseFloat(await ui('max').textContent()) <= 0.001);
		await page.locator('[data-action="fit"][data-mask="7"]:not([data-strategy])').click();
		await page.waitForFunction(() => document.querySelector('[data-ui="controls"]').disabled === false);
		assert.match(await ui('message').textContent(), /max \|Δ\|/);
		await ui('engine').selectOption('1-e');
		assert.equal(await sliders.count(), 96);
		assert.equal(await ui('stage').isDisabled(), true);
		assert.equal(await ui('task').isDisabled(), true);
		assert.equal(await ui('points').isDisabled(), true);
		assert.equal(await ui('subpoints').isDisabled(), true);
		assert.match(await ui('evidence-detail').textContent(), /experimental measurements, not certification/);
		const eIntStep = sliders.first();
		await eIntStep.focus(); await eIntStep.press('ArrowUp');
		assert.equal(await value(eIntStep), 1);
		const eFloatStep = sliders.nth(17);
		await eFloatStep.focus(); await eFloatStep.press('ArrowUp');
		assert.equal(await value(eFloatStep), 0.05);
		await eIntStep.press('0'); await eFloatStep.press('0');
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '24/24');
		assert.ok(parseFloat(await ui('max').textContent()) <= 0.001);
		await page.locator('[data-action="fit"][data-mask="7"]:not([data-strategy])').click();
		await page.waitForFunction(() => document.querySelector('[data-ui="controls"]').disabled === false);
		assert.match(await ui('message').textContent(), /max \|Δ\|/);
		await action('reset').click();
		assert.equal(await ui('message').textContent(), '');
		await ui('engine').selectOption('qwen');
		assert.equal(await sliders.count(), 120);
		assert.equal(await ui('stage').isDisabled(), true);
		assert.equal(await ui('task').isDisabled(), true);
		assert.equal(await ui('points').isDisabled(), true);
		assert.equal(await ui('subpoints').isDisabled(), false);
		assert.match(await ui('evidence-detail').textContent(), /maxErr 0 by construction/);
		const qImpulse = sliders.first();
		await qImpulse.focus(); await qImpulse.press('ArrowUp');
		assert.equal(await value(qImpulse), 1);
		const qWave = sliders.nth(16);
		await qWave.focus(); await qWave.press('ArrowUp');
		assert.equal(await value(qWave), 0.1);
		const qFilter = sliders.nth(29);
		await qFilter.focus(); await qFilter.press('ArrowUp');
		assert.equal(await value(qFilter), 0.05);
		assert.equal(await sliders.nth(26).getAttribute('aria-disabled'), 'true');
		await qImpulse.press('0'); await qWave.press('0'); await qFilter.press('0');
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '40/40');
		assert.ok(parseFloat(await ui('max').textContent()) <= 0.001);
		await page.locator('[data-action="fit"][data-mask="7"]:not([data-strategy])').click();
		await page.waitForFunction(() => document.querySelector('[data-ui="controls"]').disabled === false);
		assert.match(await ui('message').textContent(), /max \|Δ\|/);
		await action('reset').click();
		assert.equal(await ui('message').textContent(), '');
		await ui('engine').selectOption('1-cA');
		assert.equal(await sliders.count(), 48);
		assert.equal(await ui('stage').isDisabled(), true);
		assert.equal(await ui('task').isDisabled(), true);
		assert.equal(await ui('points').isDisabled(), true);
		assert.equal(await ui('subpoints').isDisabled(), false);
		assert.match(await ui('evidence-detail').textContent(), /stored witness reaches it exactly/);
		const cImpulse = sliders.first();
		await cImpulse.focus(); await cImpulse.press('ArrowUp');
		assert.equal(await value(cImpulse), 1);
		const cSlope = sliders.nth(16);
		await cSlope.focus(); await cSlope.press('ArrowUp');
		assert.equal(await value(cSlope), 0.25);
		assert.equal(await sliders.nth(26).getAttribute('aria-disabled'), 'true');
		await cImpulse.press('0'); await cSlope.press('0');
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '16/16');
		assert.ok(parseFloat(await ui('max').textContent()) <= 0.001);
		await page.locator('[data-action="fit"][data-mask="7"]:not([data-strategy])').click();
		await page.waitForFunction(() => document.querySelector('[data-ui="controls"]').disabled === false);
		assert.match(await ui('message').textContent(), /max \|Δ\|/);
		await action('reset').click();
		assert.equal(await ui('message').textContent(), '');
		await ui('engine').selectOption('1-cB');
		assert.equal(await sliders.count(), 48);
		await action('reveal').click(); await action('apply').click();
		assert.equal(await ui('matched').textContent(), '16/16');
		await ui('engine').selectOption('1-cC');
		assert.equal(await sliders.count(), 48);
		await ui('subpoints').check();
		assert.equal(await page.locator('[role="slider"][aria-disabled="true"]').count(), 19);
		await ui('subpoints').uncheck();
		await ui('engine').selectOption('1-b');
		assert.equal(await ui('stage').isDisabled(), false);
		assert.equal(await ui('task').isDisabled(), false);
		assert.equal(await ui('points').isDisabled(), false);
		await setPoints(1);
		assert.deepEqual(await snapshot(), initial);
		assert.deepEqual(errors, []); assert.deepEqual(external, []);
		console.log('gold_browser=1 gold_mobile=1 mode_switch=1 points_range=1 browser_pass=1 file_boot=1 http_boot=1 keyboard=1 pointer=1 masks=7 sparse=1 responsive=1 cooperative_fit=1 page_errors=0 external_requests=0');
	} finally {
		await browser.close();
		await new Promise(resolve => server.close(resolve));
	}
}

run().catch(error => { console.error(error); process.exitCode = 1; });
