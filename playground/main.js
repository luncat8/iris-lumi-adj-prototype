// owns: root references, feature composition and boot
// edit for: playground wiring only; script load order lives in index.html

const $ = id => document.getElementById(id);
const playgroundRoot = $('pg-shell');
const playgroundApp = playgroundSession();
const playgroundToolbarView = playgroundToolbar(playgroundRoot, {
	configure: playgroundApp.configure, new: playgroundApp.newLevel,
	reset: playgroundApp.reset, reveal: playgroundApp.toggleSolution,
	apply: playgroundApp.apply, fit: playgroundApp.fit, visibility: playgroundApp.render,
});
const playgroundChartView = playgroundChart($('pg-plot'), playgroundApp.activate, playgroundApp.render);
const playgroundGridView = playgroundGrid($('pg-grid'), playgroundApp.change, playgroundApp.activate);

playgroundApp.boot({ toolbar: playgroundToolbarView, chart: playgroundChartView, grid: playgroundGridView }, playgroundEngines());

const goldExpedition = goldRunModel(goldRiverEngine());
const goldExpeditionView = goldRunView($('gold-game'), goldExpedition, document.querySelectorAll('[data-mode]'), playgroundRoot, playgroundApp.render);
