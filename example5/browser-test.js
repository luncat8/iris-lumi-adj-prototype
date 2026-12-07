// owns: isolated Chromium smoke for file and HTTP launches
// edit for: player-facing browser regressions

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const appRoot = __dirname;

async function launch() {
	if (process.env.CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'], headless: true });
	const packed = require('@sparticuz/chromium');
	const binaryRoot = path.resolve(path.dirname(require.resolve('@sparticuz/chromium')), '../bin');
	await packed.inflate(path.join(binaryRoot, 'al2023.tar.br'));
	packed.setupLambdaEnvironment(path.join(os.tmpdir(), 'al2023/lib'));
	return chromium.launch({
		executablePath: await packed.default.executablePath(),
		headless: true,
		args: packed.default.args.filter(arg => !['--disable-web-security', '--allow-running-insecure-content', '--disable-site-isolation-trials'].includes(arg)),
	});
}

async function serve() {
	const server = http.createServer(async (request, response) => {
		const pathName = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
		const file = path.resolve(appRoot, `.${pathName}`);
		if (file !== appRoot && !file.startsWith(`${appRoot}${path.sep}`)) {
			response.writeHead(403).end();
			return;
		}
		try {
			const contentType = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html';
			response.setHeader('Content-Type', contentType);
			response.end(await fs.readFile(file));
		} catch {
			response.writeHead(404).end();
		}
	});
	await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
	return server;
}

async function run() {
	const browser = await launch();
	const server = await serve();
	const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
	const errors = [], external = [];
	page.on('pageerror', error => errors.push(error.message));
	page.on('requestfailed', request => errors.push(`${request.url()}: ${request.failure().errorText}`));
	page.on('request', request => {
		if (/^https?:/.test(request.url()) && !request.url().startsWith('http://127.0.0.1:')) external.push(request.url());
	});
	try {
		await page.goto(pathToFileURL(path.join(appRoot, 'index.html')).href);
		assert.equal(await page.locator('.route-stop').count(), 8);
		assert.equal(await page.locator('#spring-choices button').first().isDisabled(), true, 'mainspring begins locked');
		assert.equal(await page.locator('#escapement-section').isHidden(), true, 'repair stands are authored at fixed towers');
		const firstTiming = await page.locator('#timing-value').textContent();
		await page.locator('[data-striker="2"]').click();
		assert.notEqual(await page.locator('#timing-value').textContent(), firstTiming, 'striker updates the active chime');
		await page.locator('#listen-archive').click();
		await page.locator('#seal-next').click();
		await page.locator('#seal-next').click();
		assert.equal(await page.locator('#spring-choices button').first().isDisabled(), false, 'mainspring opens at tower three');
		const forecast = await page.locator('#forecast-one-result').textContent();
		await page.locator('[data-spring="2"]').click();
		assert.notEqual(await page.locator('#forecast-one-result').textContent(), forecast, 'spring changes the next-bell preview');
		await page.locator('#seal-next').click();
		assert.equal(await page.locator('#escapement-section').isVisible(), true, 'the Bridge End repair stand opens its timing game');
		await page.locator('#start-escapement').click();
		assert.equal(await page.locator('#escapement-game').isVisible(), true);
		await page.locator('#catch-pendulum').focus();
		await page.keyboard.press('Enter');
		await page.locator('#cancel-escapement').click();
		assert.equal(await page.locator('#escapement-game').isHidden(), true, 'the timing game can be set aside');
		await page.locator('#start-escapement').click();
		await page.locator('#catch-pendulum').focus();
		await page.keyboard.press('Space');
		await page.locator('#catch-pendulum').click();
		await page.locator('#catch-pendulum').click();
		assert.equal(await page.locator('#calibration-status').isVisible(), true, 'three catches produce one damping setting');
		for (let step = 0; step < 4; step++) await page.locator('#seal-next').click();
		assert.match(await page.locator('#seal-next').textContent(), /Finish the hymn/);
		await page.locator('#seal-next').click();
		assert.equal(await page.locator('#finale').isVisible(), true, 'the last bell opens the ending');
		assert.match(await page.locator('#finale-title').textContent(), /valley|melody|bells/i);
		await page.locator('#back-bell').click();
		assert.equal(await page.locator('#game-screen').isVisible(), true, 'the ending can be reopened at the last bell');
		await page.locator('#seal-next').click();
		await page.locator('#restart-night').click();
		assert.match(await page.locator('#progress-count').textContent(), /0 of 8/);
		await page.setViewportSize({ width: 390, height: 844 });
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'mobile layout stays within the viewport');
		await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
		assert.equal(await page.locator('#stop-name').textContent(), 'North Gate', 'HTTP boot works independently');
		assert.deepEqual(errors, []);
		assert.deepEqual(external, []);
	} finally {
		await browser.close();
		await new Promise(resolve => server.close(resolve));
	}
	console.log('example5 browser: file + HTTP, keyboard, adjustments, cancellation, ending, mobile; errors=0 external=0');
}

run().catch(error => {
	console.error(error);
	process.exitCode = 1;
});