// owns: modal overlay panel shared by finale and minigames
// edit for: overlay layout

const overlayDom = { root: null, title: null, body: null };

function overlayInit(root) {
	const panel = document.createElement('div');
	panel.className = 'panel';
	overlayDom.root = root;
	overlayDom.title = document.createElement('h3');
	overlayDom.body = document.createElement('div');
	panel.append(overlayDom.title, overlayDom.body);
	root.appendChild(panel);
}

function overlayOpen(title) {
	overlayDom.title.textContent = title;
	overlayDom.body.textContent = '';
	overlayDom.root.style.display = 'flex';
	return overlayDom.body;
}

function overlayClose() {
	overlayDom.root.style.display = 'none';
}

if (typeof module !== 'undefined') module.exports = { overlayInit, overlayOpen, overlayClose };
