/**
 * Accounts and records, saved in this browser with IndexedDB.
 * A password is never stored: only a salted SHA-256 hash of it.
 */
const DB_NAME = 'impress-a-girl', DB_VER = 1;
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('This browser cannot save games (no IndexedDB).')); return; }
      const r = indexedDB.open(DB_NAME, DB_VER);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('accounts')) d.createObjectStore('accounts', { keyPath: 'key' });
        if (!d.objectStoreNames.contains('saves')) d.createObjectStore('saves', { keyPath: 'key' });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbp;
}
async function run(storeName, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(storeName, mode);
    const req = fn(t.objectStore(storeName));
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
const keyOf = (name) => name.trim().toLowerCase();
async function hash(salt, pass) {
  const data = new TextEncoder().encode(`${salt}:${pass}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** a fresh record sheet for a new account */
export function newRecords(name) {
  return {
    name, created: Date.now(), lastPlayed: Date.now(),
    money: 50000, followers: 0, pets: [], pet: null,
    games: 0, impressed: [], bakso: 0, yandere: 0, bullyWins: 0,
    best: {}, // best score per mini game
    shifts: 0, earned: 0, videos: 0,
  };
}

export async function signUp(name, pass) {
  name = name.trim();
  if (name.length < 2 || name.length > 16) throw new Error('Pick a name with 2 to 16 letters.');
  if (pass.length < 4) throw new Error('Your password needs at least 4 characters.');
  const key = keyOf(name);
  const existing = await run('accounts', 'readonly', (s) => s.get(key));
  if (existing) throw new Error('That name is already taken on this device.');
  const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
  const acc = { key, salt, hash: await hash(salt, pass), records: newRecords(name) };
  await run('accounts', 'readwrite', (s) => s.put(acc));
  return acc.records;
}
export async function signIn(name, pass) {
  const acc = await run('accounts', 'readonly', (s) => s.get(keyOf(name)));
  if (!acc || acc.hash !== (await hash(acc.salt, pass))) throw new Error('Wrong name or password.');
  acc.records.lastPlayed = Date.now();
  await run('accounts', 'readwrite', (s) => s.put(acc));
  return acc.records;
}
/** save the record sheet of a signed-in player */
export async function saveRecords(records) {
  const acc = await run('accounts', 'readonly', (s) => s.get(keyOf(records.name)));
  if (!acc) return;
  acc.records = records;
  await run('accounts', 'readwrite', (s) => s.put(acc));
}
/** everyone who has played on this device, for the leaderboard */
export async function allRecords() {
  const list = await run('accounts', 'readonly', (s) => s.getAll());
  return (list || []).map((a) => a.records);
}
export async function saveGame(name, data) { await run('saves', 'readwrite', (s) => s.put({ key: keyOf(name), data, at: Date.now() })); }
export async function loadGame(name) { const r = await run('saves', 'readonly', (s) => s.get(keyOf(name))); return r ? r.data : null; }
export async function clearGame(name) { await run('saves', 'readwrite', (s) => s.delete(keyOf(name))); }

/** remember who signed in last, for the title screen */
export function lastUser(set) {
  try {
    if (set === undefined) return localStorage.getItem('impress-last-user');
    if (set === null) localStorage.removeItem('impress-last-user'); else localStorage.setItem('impress-last-user', set);
  } catch (e) { /* private mode: never mind */ }
  return null;
}
