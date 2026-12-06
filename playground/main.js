// owns: root references, feature composition and boot
// edit for: playground wiring only; script load order lives in index.html

const $ = id => document.getElementById(id);
const playgroundRoot = $('pg-shell');
const playgroundApp = playgroundSession();
const playgroundToolbarView = playgroundToolbar(playgroundRoot, {
	configure: playgroundApp.configure, new: playgroundApp.newLevel,
	reset: playgroundApp.reset, reveal: playgroundApp.toggleSolution,
	apply: playgroundApp.apply, fit: playgroundApp.fit, visibility: playgroundApp.render,
	load: playgroundApp.load, play: playgroundApp.startPlay, resume: playgroundApp.resume,
});
const playgroundChartView = playgroundChart($('pg-plot'), playgroundApp.activate, playgroundApp.render);
const playgroundGridView = playgroundGrid($('pg-grid'), playgroundApp.change, playgroundApp.activate, playgroundApp.chapter);
const playgroundPlayPanel = playgroundPlayView(playgroundRoot.querySelector('[data-ui="play"]'), {
	reset: playgroundApp.resetChapter, seal: playgroundApp.seal, leave: playgroundApp.leave, restart: () => playgroundApp.startPlay('custom'),
});

const playgroundAuthorView = playgroundDesignerView(playgroundRoot.querySelector('.pg-designer'), {
	snapshot: playgroundApp.designerSnapshot, install: playgroundApp.designerInstall, busy: playgroundApp.designerBusy,
});

playgroundApp.boot({ toolbar: playgroundToolbarView, chart: playgroundChartView, grid: playgroundGridView, play: playgroundPlayPanel, designer: playgroundAuthorView }, playgroundEngines(), playgroundPresets());

const goldExpedition = goldRunModel(goldRiverEngine());
const goldExpeditionView = goldRunView($('gold-game'), goldExpedition, document.querySelectorAll('[data-mode]'), playgroundRoot, playgroundApp.render);
