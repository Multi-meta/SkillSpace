const values = new Map();
const TTL_MS = 15000;

function get(key) {
  const entry = values.get(String(key));
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) { values.delete(String(key)); return undefined; }
  return entry.value;
}
function set(key, value) { values.set(String(key), { value, expiresAt: Date.now() + TTL_MS }); return value; }
function clear(key) { if (key === undefined) values.clear(); else values.delete(String(key)); }
module.exports = { get, set, clear, TTL_MS };
