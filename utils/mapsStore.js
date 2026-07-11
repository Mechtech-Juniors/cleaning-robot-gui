const STORAGE_KEY = "cr_saved_maps";

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeAll(maps) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(maps));
  return maps;
}

export function getSavedMaps() {
  return readAll();
}

export function getActiveMap() {
  return readAll().find((m) => m.active) || null;
}

export function saveMap(name, meta = {}) {
  const maps = readAll();
  const newMap = {
    id: Date.now().toString(),
    name: name && name.trim() ? name.trim() : `Map ${maps.length + 1}`,
    createdAt: new Date().toISOString(),
    active: maps.length === 0,
    ...meta,
  };
  return writeAll([...maps, newMap]);
}

export function setActiveMap(id) {
  const maps = readAll().map((m) => ({ ...m, active: m.id === id }));
  return writeAll(maps);
}

export function deleteMap(id) {
  const maps = readAll().filter((m) => m.id !== id);
  if (maps.length && !maps.some((m) => m.active)) {
    maps[0].active = true;
  }
  return writeAll(maps);
}

export function renameMap(id, newName) {
  const maps = readAll().map((m) =>
    m.id === id ? { ...m, name: newName } : m
  );
  return writeAll(maps);
}
