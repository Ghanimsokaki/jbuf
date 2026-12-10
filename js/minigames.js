/**
 * Mini games, each played on its own full-screen card:
 *   saman      Tari Saman: hit the moves in time with the row of dancers
 *   stunt      film a stunt: type the arrow combo before time runs out
 *   barista    a shift at Kopi Senja: serve every order before they leave
 *   fishing    keep the hook on the fish until it's caught
 *   basketball stop the power bar at the right moment, six shots
 *   typing     freelance on the laptop: type the words as fast as you can
 * play(kind, opts) resolves { score, max, ratio, grade, ...extra }.
 */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ARROWS = { arrowleft: '←', arrowdown: '↓', arrowup: '↑', arrowright: '→' };
const ARROW_KEYS = Object.keys(ARROWS);
const grade = (r) => (r >= 0.9 ? 'S' : r >= 0.7 ? 'A' : r >= 0.5 ? 'B' : r >= 0.3 ? 'C' : 'D');

let actx = null;
function beep(freq = 660, dur = 0.08, type = 'square', vol = 0.06) {
  if (window.__muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0005, actx.currentTime + dur);
    o.connect(g).connect(actx.destination);
    o.start(); o.stop(actx.currentTime + dur + 0.02);
  } catch (e) { /* no sound, no problem */ }
}
const clap = () => { beep(180, 0.06, 'sawtooth', 0.08); beep(1200, 0.03, 'square', 0.03); };

const GAMES = {
  /* ------------------------------------------------------------ Tari Saman */
  saman: {
    title: 'Tari Saman',
    help: 'The dancers kneel in a row and move as one. Hit each move when it reaches the line: ← clap · ↓ chest · ↑ knees · → shoulders.',
    buttons: [['arrowleft', '← 👏'], ['arrowdown', '↓ chest'], ['arrowup', '↑ knees'], ['arrowright', '→ shoulders']],
    init(g) {
      g.time = 32; g.notes = []; g.next = 1.2; g.hits = 0; g.perfect = 0; g.total = 0; g.combo = 0; g.flash = [0, 0, 0, 0]; g.pose = 0; g.msg = '';
    },
    update(g, dt) {
      const bpm = 96 + (32 - g.time) * 2.2, beat = 60 / bpm;
      g.next -= dt;
      if (g.next <= 0 && g.time > 1.6) {
        const lane = Math.floor(Math.random() * 4);
        g.notes.push({ lane, y: -0.05 }); g.total++;
        if (g.time < 22 && Math.random() < 0.3) { g.notes.push({ lane: (lane + 2) % 4, y: -0.05 }); g.total++; }
        g.next = beat * (g.time < 12 ? 0.5 : 1);
      }
      const speed = 0.42 + (32 - g.time) * 0.012;
      for (const n of g.notes) n.y += dt * speed;
      for (const n of g.notes) if (!n.done && n.y > 0.9) { n.done = true; g.combo = 0; g.msg = 'miss'; }
      g.notes = g.notes.filter((n) => n.y < 1.05);
      g.flash = g.flash.map((f) => Math.max(0, f - dt * 4));
      g.phase = (g.phase || 0) + dt * (bpm / 60) * Math.PI;
    },
    key(g, k) {
      const lane = ARROW_KEYS.indexOf(k);
      if (lane < 0) return;
      g.flash[lane] = 1;
      g.pose = lane + 1;
      const hitY = 0.8;
      const cand = g.notes.filter((n) => !n.done && n.lane === lane).sort((a, b) => Math.abs(a.y - hitY) - Math.abs(b.y - hitY))[0];
      if (cand && Math.abs(cand.y - hitY) < 0.075) {
        cand.done = true;
        const perfect = Math.abs(cand.y - hitY) < 0.03;
        g.hits += perfect ? 2 : 1; g.perfect += perfect ? 1 : 0; g.combo++;
        g.msg = perfect ? 'PERFECT!' : 'good';
        clap();
      } else { g.combo = 0; g.msg = 'off beat'; beep(140, 0.05, 'triangle', 0.04); }
    },
    draw(g, c, W, H) {
      // the stage and the row of dancers in Aceh costume
      c.fillStyle = '#2a0e1e'; c.fillRect(0, 0, W, H);
      const rowY = H * 0.3, n = 9;
      for (let i = 0; i < n; i++) {
        const x = W * 0.1 + (i * W * 0.8) / (n - 1);
        const sway = Math.sin(g.phase + i * (g.combo > 4 ? 0.9 : 0.4)) * 10;
        c.save(); c.translate(x, rowY);
        c.rotate(sway * 0.012);
        c.fillStyle = '#141018'; c.fillRect(-16, -10, 32, 46); // black top
        for (const [k, col] of ['#e8504f', '#ffd21a', '#4f8a46'].entries()) { c.fillStyle = col; c.fillRect(-16, 4 + k * 8, 32, 4); }
        c.fillStyle = '#d9a07a'; c.beginPath(); c.arc(0, -22, 13, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#e8504f'; c.fillRect(-15, -36, 30, 8); // headband
        c.strokeStyle = '#d9a07a'; c.lineWidth = 6; c.lineCap = 'round';
        const p = g.pose, up = p === 3 ? -30 : p === 4 ? -24 : p === 2 ? 4 : 0, out = p === 1 ? 8 : 18;
        c.beginPath(); c.moveTo(-14, 0); c.lineTo(-out, 12 + up); c.moveTo(14, 0); c.lineTo(out, 12 + up); c.stroke();
        c.restore();
      }
      c.fillStyle = '#5a2a3a'; c.fillRect(0, rowY + 40, W, 10);
      // the four lanes
      const lw = Math.min(110, W / 5), x0 = W / 2 - lw * 2, top = H * 0.48, bot = H * 0.98, hitY = top + (bot - top) * 0.8;
      const cols = ['#ff9fc2', '#ffd95f', '#9fe0ff', '#b8f0a0'];
      for (let i = 0; i < 4; i++) {
        c.fillStyle = `rgba(255,255,255,${0.05 + g.flash[i] * 0.25})`; c.fillRect(x0 + i * lw + 4, top, lw - 8, bot - top);
        c.strokeStyle = cols[i]; c.lineWidth = 3; c.strokeRect(x0 + i * lw + 8, hitY - 18, lw - 16, 36);
        c.fillStyle = '#ffffff'; c.font = '700 16px sans-serif'; c.textAlign = 'center';
        c.fillText(['← 👏', '↓ chest', '↑ knees', '→ shoulders'][i], x0 + i * lw + lw / 2, bot - 6);
      }
      for (const n of g.notes) {
        if (n.done) continue;
        const y = top + (bot - top) * n.y;
        c.fillStyle = cols[n.lane]; c.beginPath(); c.roundRect(x0 + n.lane * lw + 12, y - 14, lw - 24, 28, 10); c.fill();
        c.fillStyle = '#2a0e1e'; c.font = '800 18px sans-serif'; c.fillText('←↓↑→'[n.lane], x0 + n.lane * lw + lw / 2, y + 6);
      }
      c.fillStyle = '#ffd95f'; c.font = '800 22px sans-serif'; c.fillText(g.msg ? `${g.msg}${g.combo > 2 ? `  ×${g.combo}` : ''}` : '', W / 2, top - 12);
    },
    result(g) { return { score: g.hits, max: Math.max(1, g.total * 2) }; },
  },

  /* ------------------------------------------------------------ stunts */
  stunt: {
    title: 'Stunt time',
    help: 'You’re filming for TokTok! Type the arrow combo before time runs out. Five stunts, each one harder.',
    buttons: [['arrowleft', '←'], ['arrowdown', '↓'], ['arrowup', '↑'], ['arrowright', '→']],
    init(g, opts) {
      g.time = 999; g.round = 0; g.done = 0; g.names = opts.names || ['Backflip', 'Moonwalk', 'Kickflip', 'Handstand', 'Wall flip'];
      this.next(g);
    },
    next(g) {
      g.seq = Array.from({ length: 3 + g.round }, () => ARROW_KEYS[Math.floor(Math.random() * 4)]);
      g.pos = 0; g.left = 2.4 + g.seq.length * 0.45; g.max = g.left; g.anim = 0; g.fail = 0;
    },
    update(g, dt) {
      if (g.anim > 0) { g.anim -= dt; if (g.anim <= 0) { g.round++; if (g.round >= 5) g.time = 0; else this.next(g); } return; }
      g.left -= dt;
      if (g.left <= 0) { g.anim = 0.9; g.fail = 1; beep(120, 0.2, 'sawtooth'); }
    },
    key(g, k) {
      if (g.anim > 0 || !ARROWS[k]) return;
      if (k === g.seq[g.pos]) { g.pos++; beep(500 + g.pos * 80, 0.05); if (g.pos === g.seq.length) { g.done++; g.anim = 1.1; g.fail = 0; beep(990, 0.2, 'triangle', 0.08); } }
      else { g.pos = 0; beep(140, 0.08, 'triangle'); }
    },
    draw(g, c, W, H) {
      c.fillStyle = '#101018'; c.fillRect(0, 0, W, H);
      // the phone screen
      const pw = Math.min(W * 0.5, 300), ph = Math.min(H * 0.62, 520), px = W / 2 - pw / 2, py = H * 0.06;
      c.fillStyle = '#000'; c.beginPath(); c.roundRect(px - 8, py - 8, pw + 16, ph + 16, 26); c.fill();
      const sky = c.createLinearGradient(0, py, 0, py + ph); sky.addColorStop(0, '#ff9fc2'); sky.addColorStop(1, '#ffd59a');
      c.fillStyle = sky; c.beginPath(); c.roundRect(px, py, pw, ph, 20); c.fill();
      c.fillStyle = '#5a5a6a'; c.fillRect(px, py + ph * 0.8, pw, ph * 0.2);
      c.fillStyle = '#e8304f'; c.beginPath(); c.arc(px + 22, py + 22, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.font = '800 13px sans-serif'; c.textAlign = 'left'; c.fillText('REC', px + 34, py + 27);
      c.textAlign = 'center'; c.font = '800 16px sans-serif'; c.fillText(g.names[g.round % g.names.length], px + pw / 2, py + 30);
      // the stunt person
      const spin = g.anim > 0 && !g.fail ? (1.1 - g.anim) / 1.1 : 0, hop = Math.sin(spin * Math.PI) * ph * 0.25;
      c.save(); c.translate(px + pw / 2, py + ph * 0.8 - 40 - hop); c.rotate(spin * Math.PI * 2 * (g.round % 2 ? -1 : 1));
      c.fillStyle = '#2f7fd8'; c.fillRect(-12, -20, 24, 34); c.fillStyle = '#2a2a38'; c.fillRect(-12, 14, 10, 24); c.fillRect(2, 14, 10, 24);
      c.fillStyle = '#e8b896'; c.beginPath(); c.arc(0, -32, 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1e1a28'; c.beginPath(); c.arc(0, -36, 13, Math.PI, 0); c.fill();
      c.restore();
      if (g.anim > 0 && g.fail) { c.fillStyle = '#fff'; c.font = '800 22px sans-serif'; c.fillText('…fail. Cut!', px + pw / 2, py + ph * 0.45); }
      if (g.anim > 0 && !g.fail) for (let k = 0; k < 6; k++) { c.fillStyle = '#ff3f6f'; c.font = '22px sans-serif'; c.fillText('♥', px + pw - 30 - (k % 2) * 14, py + ph * 0.75 - (1.1 - g.anim) * 200 - k * 26); }
      // the combo
      const cy = py + ph + 50, bw = 46;
      g.seq.forEach((k, i) => {
        const x = W / 2 + (i - (g.seq.length - 1) / 2) * (bw + 8);
        c.fillStyle = i < g.pos ? '#4fd08a' : '#2a2a3a'; c.beginPath(); c.roundRect(x - bw / 2, cy - bw / 2, bw, bw, 10); c.fill();
        c.fillStyle = '#fff'; c.font = '800 26px sans-serif'; c.fillText(ARROWS[k], x, cy + 9);
      });
      c.fillStyle = '#333'; c.fillRect(W / 2 - 150, cy + 40, 300, 10);
      c.fillStyle = g.left / g.max > 0.3 ? '#ffd95f' : '#e8304f'; c.fillRect(W / 2 - 150, cy + 40, 300 * clamp(g.left / g.max, 0, 1), 10);
    },
    result(g) { return { score: g.done, max: 5 }; },
  },

  /* ------------------------------------------------------------ barista */
  barista: {
    title: 'Shift at Kopi Senja',
    help: 'Serve each customer the drink they ask for: 1 kopi susu · 2 iced Milo · 3 matcha. Be quick, they don’t wait forever!',
    buttons: [['1', '1 ☕'], ['2', '2 🥤'], ['3', '3 🍵']],
    init(g) { g.time = 35; g.queue = []; g.spawn = 0; g.served = 0; g.missed = 0; g.wrong = 0; g.msg = ''; },
    update(g, dt) {
      g.spawn -= dt;
      if (g.spawn <= 0 && g.queue.length < 4) { g.queue.push({ want: 1 + Math.floor(Math.random() * 3), patience: 7, max: 7, face: Math.floor(Math.random() * 5) }); g.spawn = 1.6 + Math.random() * 1.6 - (35 - g.time) * 0.02; }
      for (const q of g.queue) q.patience -= dt;
      const before = g.queue.length;
      g.queue = g.queue.filter((q) => q.patience > 0);
      if (g.queue.length < before) { g.missed += before - g.queue.length; g.msg = 'A customer left…'; beep(150, 0.15, 'triangle'); }
    },
    key(g, k) {
      const n = +k;
      if (!(n >= 1 && n <= 3) || !g.queue.length) return;
      if (g.queue[0].want === n) { g.queue.shift(); g.served++; g.msg = ['', 'Kopi susu!', 'Iced Milo!', 'Matcha!'][n]; beep(880, 0.08, 'triangle'); }
      else { g.wrong++; g.msg = 'Wrong drink!'; beep(140, 0.1, 'triangle'); }
    },
    draw(g, c, W, H) {
      c.fillStyle = '#f2e2c8'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#8a5a3a'; c.fillRect(0, H * 0.62, W, H * 0.38);
      c.fillStyle = '#6a4228'; c.fillRect(0, H * 0.6, W, 16);
      const icons = ['', '☕', '🥤', '🍵'];
      g.queue.forEach((q, i) => {
        const x = W * 0.2 + i * Math.min(170, W * 0.2), y = H * 0.42;
        c.fillStyle = ['#ff9fc2', '#9fe0ff', '#ffd95f', '#b8f0a0', '#c8a0ff'][q.face]; c.fillRect(x - 22, y, 44, 60);
        c.fillStyle = '#e8b896'; c.beginPath(); c.arc(x, y - 16, 20, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - 34, y - 96, 68, 52, 12); c.fill();
        c.font = '30px sans-serif'; c.textAlign = 'center'; c.fillText(icons[q.want], x, y - 58);
        c.fillStyle = '#ddd'; c.fillRect(x - 30, y + 68, 60, 7); c.fillStyle = q.patience / q.max > 0.35 ? '#4fd08a' : '#e8304f'; c.fillRect(x - 30, y + 68, 60 * (q.patience / q.max), 7);
        if (i === 0) { c.fillStyle = '#e8417a'; c.font = '800 14px sans-serif'; c.fillText('NEXT', x, y + 92); }
      });
      c.fillStyle = '#fff'; c.font = '800 22px sans-serif'; c.textAlign = 'center'; c.fillText(g.msg, W / 2, H * 0.75);
      c.font = '700 16px sans-serif'; c.fillText(`Served ${g.served} · left ${g.missed} · wrong ${g.wrong}`, W / 2, H * 0.83);
    },
    result(g) { return { score: g.served, max: Math.max(8, g.served + g.missed + g.wrong), money: g.served * 4000 }; },
  },

  /* ------------------------------------------------------------ fishing */
  fishing: {
    title: 'Fishing at the lake',
    help: 'Hold SPACE (or the button) to raise the green net, let go to drop it. Keep the fish inside the net until the bar is full!',
    buttons: [['hold', 'HOLD to reel']],
    init(g) {
      g.time = 25; g.net = 0.3; g.vel = 0; g.fish = 0.5; g.ft = 0.5; g.prog = 0.4; g.holding = false; g.caught = false;
      const r = Math.random(); g.kind = r < 0.5 ? ['a little ikan nila', 4000] : r < 0.82 ? ['a big ikan mas', 9000] : r < 0.96 ? ['a shiny golden fish', 20000] : ['an old boot', 500];
      g.hard = { 'a little ikan nila': 0.7, 'a big ikan mas': 1, 'a shiny golden fish': 1.4, 'an old boot': 0.4 }[g.kind[0]];
    },
    update(g, dt) {
      if (g.caught) return;
      g.vel += (g.holding ? 1.9 : -1.6) * dt; g.vel *= 0.96;
      g.net = clamp(g.net + g.vel * dt, 0, 0.78); if (g.net <= 0 || g.net >= 0.78) g.vel *= -0.3;
      if (Math.random() < dt * 1.4 * g.hard) g.ft = Math.random();
      g.fish += (g.ft - g.fish) * dt * 2.2 * g.hard;
      const inNet = g.fish >= g.net && g.fish <= g.net + 0.22;
      g.prog = clamp(g.prog + (inNet ? 0.24 : -0.09) * dt, 0, 1);
      if (g.prog >= 1) { g.caught = true; g.time = 0; beep(990, 0.3, 'triangle', 0.08); }
      if (g.prog <= 0) g.time = 0;
    },
    key(g, k, down) { if (k === ' ' || k === 'hold') g.holding = down; },
    draw(g, c, W, H) {
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#9fd0ff'); sky.addColorStop(1, '#4fa8d8');
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      const bx = W / 2 - 30, by = H * 0.1, bh = H * 0.7;
      c.fillStyle = '#6a4228'; c.fillRect(bx - 8, by - 8, 76, bh + 16);
      c.fillStyle = '#2a5a8a'; c.fillRect(bx, by, 60, bh);
      c.fillStyle = 'rgba(80,220,120,0.75)'; c.fillRect(bx, by + bh * (1 - g.net - 0.22), 60, bh * 0.22);
      c.font = '30px sans-serif'; c.textAlign = 'center'; c.fillText(g.kind[0] === 'an old boot' ? '🥾' : '🐟', bx + 30, by + bh * (1 - g.fish) + 10);
      c.fillStyle = '#333'; c.fillRect(bx + 80, by, 16, bh);
      c.fillStyle = g.prog > 0.3 ? '#ffd95f' : '#e8304f'; c.fillRect(bx + 80, by + bh * (1 - g.prog), 16, bh * g.prog);
    },
    result(g) { return { score: g.caught ? 1 : 0, max: 1, fish: g.caught ? g.kind[0] : null, money: g.caught ? g.kind[1] : 0 }; },
  },

  /* ------------------------------------------------------------ basketball */
  basketball: {
    title: 'Three-point challenge',
    help: 'Press SPACE (or SHOOT) when the power is in the green. Six shots!',
    buttons: [[' ', 'SHOOT']],
    init(g) { g.time = 999; g.shot = 0; g.made = 0; g.t = 0; g.fly = null; g.msg = ''; },
    update(g, dt) {
      g.t += dt * (1.6 + g.shot * 0.18);
      if (g.fly) { g.fly.k += dt * 1.4; if (g.fly.k >= 1) { g.msg = g.fly.in ? (g.fly.swish ? 'SWISH!' : 'In!') : 'Brick…'; if (g.fly.in) { g.made++; beep(990, 0.15, 'triangle'); } else beep(140, 0.1, 'triangle'); g.fly = null; g.shot++; if (g.shot >= 6) setTimeout(() => { g.time = 0; }, 700); } }
    },
    key(g, k) {
      if (k !== ' ' || g.fly || g.shot >= 6) return;
      const p = (Math.sin(g.t * 3) + 1) / 2, off = Math.abs(p - 0.62);
      g.fly = { k: 0, p, in: off < 0.1, swish: off < 0.04 };
    },
    draw(g, c, W, H) {
      c.fillStyle = '#e07a4a'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3; c.beginPath(); c.arc(W * 0.78, H * 0.75, H * 0.5, Math.PI, Math.PI * 1.5); c.stroke();
      const hx = W * 0.78, hy = H * 0.3;
      c.fillStyle = '#fff'; c.fillRect(hx - 10, hy - 70, 80, 60); c.fillStyle = '#5a6070'; c.fillRect(hx + 60, hy - 70, 10, H);
      c.strokeStyle = '#ff5a28'; c.lineWidth = 5; c.beginPath(); c.moveTo(hx - 30, hy); c.lineTo(hx + 20, hy); c.stroke();
      const sx0 = W * 0.2, sy0 = H * 0.72;
      if (g.fly) {
        const k = g.fly.k, ex = g.fly.in ? hx - 5 : hx - 5 + (g.fly.p - 0.62) * 300, ey = hy;
        const x = sx0 + (ex - sx0) * k, y = sy0 + (ey - sy0) * k - Math.sin(k * Math.PI) * H * 0.35;
        c.fillStyle = '#ff8a1a'; c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#2f7fd8'; c.fillRect(sx0 - 14, sy0 - 10, 28, 40); c.fillStyle = '#e8b896'; c.beginPath(); c.arc(sx0, sy0 - 22, 13, 0, Math.PI * 2); c.fill();
      const p = (Math.sin(g.t * 3) + 1) / 2;
      c.fillStyle = '#333'; c.fillRect(W * 0.1, H * 0.88, W * 0.5, 18);
      c.fillStyle = 'rgba(80,220,120,0.9)'; c.fillRect(W * 0.1 + W * 0.5 * 0.52, H * 0.88, W * 0.5 * 0.2, 18);
      c.fillStyle = '#fff'; c.fillRect(W * 0.1 + W * 0.5 * p - 3, H * 0.86, 6, 26);
      c.font = '800 22px sans-serif'; c.textAlign = 'center'; c.fillText(`${g.msg}   ${g.made}/${g.shot} · shot ${Math.min(6, g.shot + 1)} of 6`, W / 2, H * 0.12);
    },
    result(g) { return { score: g.made, max: 6 }; },
  },

  /* ------------------------------------------------------------ typing */
  typing: {
    title: 'Freelance on the laptop',
    help: 'A client needs captions for their videos. Type each word and press SPACE or ENTER. Every word is Rp 1.500!',
    buttons: [],
    input: true,
    init(g) {
      g.time = 30; g.typed = 0; g.miss = 0;
      g.words = 'bakso kopi senja bintang sekolah kuliah teman hujan pantai pelangi sate martabak kucing laba-laba pipo pipi pesta prom bunga cinta mimpi semangat sahabat bulan bintang lautan gitar kamera'.split(' ');
      g.word = g.words[Math.floor(Math.random() * g.words.length)];
    },
    update() {},
    submit(g, text) {
      if (text.trim().toLowerCase() === g.word) { g.typed++; beep(880, 0.05, 'triangle'); } else { g.miss++; beep(140, 0.08, 'triangle'); }
      g.word = g.words[Math.floor(Math.random() * g.words.length)];
    },
    draw(g, c, W, H) {
      c.fillStyle = '#1e2030'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#2a2e48'; c.beginPath(); c.roundRect(W / 2 - 260, H * 0.12, 520, H * 0.4, 14); c.fill();
      c.fillStyle = '#9fe0ff'; c.font = '700 16px monospace'; c.textAlign = 'center'; c.fillText('client_captions.txt', W / 2, H * 0.12 + 28);
      c.fillStyle = '#fff'; c.font = '800 46px monospace'; c.fillText(g.word, W / 2, H * 0.34);
      c.font = '700 16px sans-serif'; c.fillText(`words ${g.typed} · typos ${g.miss} · earned Rp ${(g.typed * 1500).toLocaleString('id-ID')}`, W / 2, H * 0.46);
    },
    result(g) { return { score: g.typed, max: Math.max(12, g.typed), money: g.typed * 1500 }; },
  },
};

/** play one mini game; resolves its result */
export function play(kind, opts = {}) {
  const G = GAMES[kind];
  const root = document.createElement('div');
  root.className = 'mg';
  root.innerHTML = `
    <div class="mg-top"><b>${G.title}</b><span class="mg-time"></span><button type="button" class="mg-quit">Quit</button></div>
    <canvas class="mg-canvas"></canvas>
    ${G.input ? '<input class="mg-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="type here, then Enter" />' : ''}
    <div class="mg-btns">${G.buttons.map(([k, l]) => `<button type="button" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="mg-card"><h3>${G.title}</h3><p>${opts.intro ? `${opts.intro}<br><br>` : ''}${G.help}</p><button type="button" class="mg-go">Start!</button></div>`;
  document.body.append(root);
  const cv = root.querySelector('canvas'), c = cv.getContext('2d');
  const card = root.querySelector('.mg-card'), timeEl = root.querySelector('.mg-time');
  const input = root.querySelector('.mg-input');
  const g = {};
  let W = 0, H = 0, running = false, ended = false;
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  return new Promise((resolve) => {
    const finish = async (quit) => {
      if (ended) return;
      ended = true; running = false;
      const r = quit ? { score: 0, max: 1 } : G.result(g);
      r.ratio = clamp(r.score / r.max, 0, 1);
      r.grade = quit ? 'D' : grade(r.ratio);
      r.quit = !!quit;
      window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
      card.innerHTML = quit ? '<h3>You stopped.</h3><button type="button" class="mg-go">Back</button>'
        : `<h3>Grade <span class="mg-grade g-${r.grade}">${r.grade}</span></h3><p>Score ${r.score} / ${r.max}${r.money ? ` · earned <b>Rp ${r.money.toLocaleString('id-ID')}</b>` : ''}${r.fish ? `<br>You caught ${r.fish}!` : ''}</p><button type="button" class="mg-go">Continue</button>`;
      card.hidden = false;
      const go = card.querySelector('.mg-go');
      go.focus();
      await new Promise((ok) => go.addEventListener('click', ok, { once: true }));
      root.remove();
      resolve(r);
    };
    const kd = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
      if (!running) { if ((k === 'enter' || k === ' ') && !card.hidden && !ended) { e.preventDefault(); e.stopPropagation(); start(); } else if (ended && (k === 'enter' || k === ' ')) { e.preventDefault(); e.stopPropagation(); card.querySelector('.mg-go')?.click(); } return; }
      if (e.target === input) { if (k === 'enter' || k === ' ') { e.preventDefault(); G.submit(g, input.value); input.value = ''; } e.stopPropagation(); return; }
      if (k === 'escape') { e.preventDefault(); e.stopPropagation(); finish(true); return; }
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      G.key?.(g, k, true);
    };
    const ku = (e) => { if (!running) return; e.stopPropagation(); G.key?.(g, e.key.toLowerCase(), false); };
    window.addEventListener('keydown', kd, true);
    window.addEventListener('keyup', ku, true);
    for (const b of root.querySelectorAll('.mg-btns button')) {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (running) G.key?.(g, b.dataset.k, true); });
      b.addEventListener('pointerup', () => { if (running) G.key?.(g, b.dataset.k, false); });
      b.addEventListener('pointerleave', () => { if (running) G.key?.(g, b.dataset.k, false); });
    }
    root.querySelector('.mg-quit').addEventListener('click', () => finish(true));
    let last = 0;
    const loop = (now) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
      if (W !== cv.clientWidth || H !== cv.clientHeight) size();
      G.update(g, dt);
      if (g.time < 900) { g.time -= dt; timeEl.textContent = `⏱ ${Math.max(0, Math.ceil(g.time))}s`; }
      c.clearRect(0, 0, W, H);
      G.draw(g, c, W, H);
      if (g.time <= 0) { finish(false); return; }
      requestAnimationFrame(loop);
    };
    const start = () => {
      if (running || ended) return;
      card.hidden = true; running = true; size();
      G.init(g, opts);
      if (input) input.focus();
      last = performance.now();
      requestAnimationFrame(loop);
    };
    card.querySelector('.mg-go').addEventListener('click', start);
    card.querySelector('.mg-go').focus();
  });
}
export const MINIGAME_NAMES = Object.fromEntries(Object.entries(GAMES).map(([k, v]) => [k, v.title]));
