// owns: help modal open/close
// edit for: help content lives in index.html

function initHelp(o) {
	o.openBtn.addEventListener("click", () => o.onToggle(true));
	o.closeBtn.addEventListener("click", () => o.onToggle(false));
	// клик по подложке закрывает; клик по содержимому — нет
	o.modal.addEventListener("click", (e) => {
		if (e.target === o.modal) o.onToggle(false);
	});
}

function setHelpVisible(modal, show) {
	modal.hidden = !show;
}

if (typeof module !== "undefined") module.exports = { initHelp, setHelpVisible };
