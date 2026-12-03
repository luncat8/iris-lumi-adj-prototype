// owns: engine registry — the switchable engine list and the active engine
// edit for: engine list, registration

const registry = { list: [], active: null };

function registrySet(engines) {
	registry.list = engines;
}

function registryById(id) {
	for (const e of registry.list) if (e.id === id) return e;
	return null;
}

function registryActive() {
	return registry.active;
}

function registryChoose(id) {
	registry.active = registryById(id);
	return registry.active;
}

if (typeof module !== 'undefined') module.exports = { registry, registrySet, registryById, registryActive, registryChoose };
