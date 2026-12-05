// owns: real-browser journey skin interactions and preview smoke
// edit for: cards, turn cues, renderer and finale checks

const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

async function run() {
	const packed = require('@sparticuz/chromium');
	const binaryRoot = path.resolve(path.dirname(require.resolve('@sparticuz/chromium')), '../bin');
	await packed.inflate(path.join(binaryRoot, 'al2023.tar.br'));
	packed.setupLambdaEnvironment(path.join(os.tmpdir(), 'al2023/lib'));
	const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || await packed.default.executablePath(), args: packed.default.args, headless: true });
	try {
		const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
		const errors = [];
		page.on('pageerror', e => errors.push(e.message));
		await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href);
		for (const name of ['gold', 'photo']) {
			await page.locator('#toolbar select').first().selectOption(name);
			assert.equal(await page.locator('#grid select').count(), 48);
			await page.locator('#grid select').first().selectOption('1');
			assert.equal(await page.evaluate(() => game.ctrl.a1[0]), 1);
			await page.locator('#turnbar select').first().selectOption('turn');
			for (let i = 0; i < 4; i++) await page.locator('#turnbar button').first().click();
			await page.locator('#turnbar button').first().click();
			assert.equal(await page.evaluate(() => game.phase), 2);
			const cue = await page.locator('#turnbar').textContent();
			assert.match(cue, name === 'gold' ? /Geologist’s rumour/ : /Itinerary/);
			const before = await page.evaluate(() => game.run.err[game.cursor + 1]);
			await page.locator('#grid input[type=range]').nth(4).fill('1');
			assert.notEqual(await page.evaluate(() => game.run.err[game.cursor + 1]), before);
			const pan = page.locator('#grid select').nth(24 + 9);
			await page.locator('#turnbar select').first().selectOption('debug');
			await pan.selectOption('0.08');
			assert.equal(await pan.inputValue(), '0.08');
			await page.evaluate(() => { ctrlCopy(game.skin, game.ctrl, game.level.solution); levelApplyAll(game); turnFinale(game, { level: mainLevel }); });
			assert.match(await page.locator('#overlay h3').textContent(), name === 'gold' ? /accepted/ : /Photo album/);
			await page.locator('#overlay button').click();
		}
		assert.deepEqual(errors, []);
		console.log('check=journey_browser ok=1');
	} finally { await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
