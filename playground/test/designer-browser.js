// owns: designer authoring browser workflow checks reused for HTTP and file URLs
// edit for: slider capture, lock editing, proposals and authored play regressions

const assert = require('node:assert/strict');

async function designerBrowserCheck(page) {
	const ui = name => page.locator(`[data-ui="${name}"]`);
	const author = name => page.locator(`[data-designer="${name}"]`);
	await page.locator('[data-mode="lab"]').click();
	await ui('engine').selectOption('1-b');
	await ui('stage').selectOption('3');
	await ui('points').fill('0'); await ui('points').dispatchEvent('input');
	await ui('subpoints').uncheck();
	await page.locator('[data-action="reset"]').click();
	await page.locator('.pg-designer summary').click();
	const first = page.locator('.pg-column').first().locator('[role="slider"]').first();
	await first.focus(); await first.press('ArrowUp');
	await author('capture').click();
	assert.equal(await author('rows').locator('tr').count(), 8);
	assert.equal(await page.getByRole('checkbox', { name: 'Lock all 1st optimum', exact: true }).isChecked(), true);
	assert.equal(await page.getByRole('checkbox', { name: 'Lock all Minigame available', exact: true }).isChecked(), true);
	assert.match(await author('report').textContent(), /legal witness found/);
	assert.equal(await author('rows').locator('tr').first().locator('td span').first().textContent(), '1');
	await author('apply').click();
	await page.locator('[data-action="reveal"]').click();
	await page.locator('[data-action="apply"]').click();
	assert.equal(await ui('win').textContent(), '✓ Matched');
	await page.locator('[data-action="reset"]').click();
	await page.locator('[data-action="play"]').click();
	assert.equal(await author('fields').evaluate(el => el.disabled), true, await ui('message').textContent());
	await page.locator('[data-play-action="leave"]').click();
	await page.locator('[data-action="reveal"]').click();
	await page.locator('[data-action="apply"]').click();
	assert.equal(await ui('win').textContent(), '✓ Matched', 'Play keeps the authored target');

	await page.getByRole('checkbox', { name: 'Lock all 2nd optimum', exact: true }).check();
	await page.getByRole('checkbox', { name: 'Lock all 3rd optimum', exact: true }).check();
	await page.getByRole('checkbox', { name: 'Lock all 2nd available', exact: true }).check();
	await page.getByRole('checkbox', { name: 'Lock all Expected completion', exact: true }).check();
	await author('difficulty').fill('1'); await author('difficulty').dispatchEvent('change');
	await author('band').fill('0'); await author('band').dispatchEvent('change');
	await author('tune').click();
	await page.waitForFunction(() => document.querySelector('[data-designer="report"]').textContent.includes('not proof of infeasibility'));
	assert.match(await author('report').textContent(), /No fields changed/);
	await page.getByRole('checkbox', { name: 'Lock all 2nd optimum', exact: true }).uncheck();
	await page.getByRole('checkbox', { name: 'Lock 2nd optimum, scene 2', exact: true }).check();
	assert.equal(await page.getByRole('checkbox', { name: 'Lock all 2nd optimum', exact: true }).evaluate(el => el.indeterminate), true);
	await author('tune').click();
	await page.waitForFunction(() => !document.querySelector('[data-designer="fields"]').disabled);
	assert.match(await author('report').textContent(), /Evaluated \d+ candidates/);
	assert.equal(await author('rows').locator('tr').first().locator('td span').first().textContent(), '1');
	await page.setViewportSize({ width: 390, height: 900 });
	assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Designer table scrolls without widening the page');
	await page.setViewportSize({ width: 1440, height: 1100 });
	await ui('engine').selectOption('1-a');
	assert.equal(await author('fields').evaluate(el => el.disabled), true, await ui('message').textContent());
}

module.exports = { designerBrowserCheck };
