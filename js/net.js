/**
 * Peer-to-peer multiplayer with WebRTC (PeerJS). No game server: one player
 * hosts a room and gets a 4-letter code, friends join with that code, and the
 * host passes every message on to everyone else. Only small messages travel:
 * who you are, where you stand, and chat.
 * PeerJS's free public broker is used to find each other; ?peerhost=&peerport=
 * in the address can point at your own PeerServer instead.
 */
const PEERJS_URL = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'impress-girl-room-';
let loading = null;
function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PEERJS_URL;
      s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS did not load')));
      s.onerror = () => { loading = null; reject(new Error('Could not load the multiplayer library. Check your internet.')); };
      document.head.append(s);
    });
  }
  return loading;
}
function peerOptions() {
  const q = new URLSearchParams(location.search);
  if (!q.get('peerhost')) return { debug: 0 };
  return { host: q.get('peerhost'), port: +q.get('peerport') || 9000, path: q.get('peerpath') || '/', secure: q.get('peersecure') === '1', debug: 0 };
}
const code4 = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');

export class Net {
  /** onMsg(msg, fromId) for every message from another player; onStatus(text) for the panel */
  constructor(onMsg, onStatus = () => {}) {
    this.onMsg = onMsg;
    this.onStatus = onStatus;
    this.peer = null;
    this.conns = new Map(); // id -> DataConnection
    this.host = false;
    this.code = null;
    this.id = null;
  }
  get online() { return !!this.peer && (this.host || this.conns.size > 0); }
  get count() { return this.conns.size + 1; }

  async hostRoom() {
    const Peer = await loadPeer();
    for (let tries = 0; tries < 4; tries++) {
      const code = code4();
      try {
        await this.#open(new Peer(PREFIX + code, peerOptions()));
        this.host = true;
        this.code = code;
        this.peer.on('connection', (c) => this.#accept(c));
        this.onStatus(`Room ${code} is open. Tell your friends the code!`);
        return code;
      } catch (e) {
        if (!/taken|unavailable/i.test(e.message)) throw e;
      }
    }
    throw new Error('Could not open a room. Try again.');
  }
  async joinRoom(code) {
    code = code.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) throw new Error('A room code is 4 letters.');
    const Peer = await loadPeer();
    await this.#open(new Peer(undefined, peerOptions()));
    const c = this.peer.connect(PREFIX + code, { reliable: true });
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`No room ${code} found. Check the code.`)), 12000);
      c.on('open', () => { clearTimeout(t); resolve(); });
      c.on('error', (e) => { clearTimeout(t); reject(e); });
      this.peer.on('error', (e) => { if (e.type === 'peer-unavailable') { clearTimeout(t); reject(new Error(`No room ${code} found. Check the code.`)); } });
    });
    this.code = code;
    this.#wire(c);
    this.onStatus(`Joined room ${code}!`);
  }
  #open(peer) {
    return new Promise((resolve, reject) => {
      peer.on('open', (id) => { this.peer = peer; this.id = id; resolve(); });
      peer.on('error', (e) => { if (!this.peer) { peer.destroy(); reject(new Error(e.type === 'unavailable-id' ? 'taken' : e.message || String(e))); } });
    });
  }
  #accept(c) { c.on('open', () => this.#wire(c)); }
  #wire(c) {
    this.conns.set(c.peer, c);
    c.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      const from = msg.from || c.peer;
      // the host passes messages on to everyone else
      if (this.host) for (const [id, o] of this.conns) if (id !== c.peer && o.open) o.send({ ...msg, from });
      this.onMsg(msg, from);
    });
    const gone = () => {
      this.conns.delete(c.peer);
      this.onMsg({ t: 'bye' }, c.peer);
      if (this.host) for (const o of this.conns.values()) if (o.open) o.send({ t: 'bye', from: c.peer });
      if (!this.host && this.conns.size === 0) this.onStatus('The host left the room.');
    };
    c.on('close', gone);
    c.on('error', gone);
  }
  send(msg) {
    msg = { ...msg, from: this.id };
    for (const c of this.conns.values()) if (c.open) c.send(msg);
  }
  leave() {
    for (const c of this.conns.values()) try { c.close(); } catch (e) { /* already gone */ }
    this.conns.clear();
    if (this.peer) this.peer.destroy();
    this.peer = null;
    this.host = false;
    this.code = null;
  }
}
