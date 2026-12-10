/**
 * Impress a Girl Before College
 *
 * Seven days until college. The squad made a pact: everyone impresses a girl
 * before college, or treats everyone to bakso. Pick which friend you are,
 * walk around school, talk to your friends for advice and to four classmates
 * who might become your crush. Every talk with a crush uses up a lunch break
 * Each day is a nine-minute clock from morning to night; after school the
 * town opens up. On Sunday night, at the prom, you confess.
 *
 * Everything is drawn on a 2D canvas in a cel-shaded anime style.
 */
import { LoveSong } from './audio.js';
import { HeartFx } from './fx.js';
import { startEnding } from './ending.js';
import { battle } from './battle.js';
import { play as playMini, MINIGAME_NAMES } from './minigames.js';
import { Net } from './net.js';
import { newRecords, signUp, signIn, saveRecords, allRecords, saveGame, loadGame, clearGame, lastUser } from './store.js';
import { drawPortrait, drawCharacter } from './portrait.js';

/* real illustrated art: art/<name>.webp, a cut-out bust for every character */
const ART = {};
function artFor(name) {
  if (!name) return null;
  const key = name.toLowerCase();
  if (!(key in ART)) { const im = new Image(); im.src = `./art/${key}.webp`; ART[key] = im; }
  return ART[key];
}

const MUSIC_URL = './prettyjohn1-calm-537656.mp3';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = window.matchMedia('(hover: none)').matches;
const fx = new HeartFx(document.getElementById('fx'), reduced);
const song = new LoveSong({ music: false });
const $ = (id) => document.getElementById(id);

let W = 0, H = 0, S = 1, DPR = 1;

/* ----------------------------------------------------------------- helpers */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hexCache = new Map();
function hex(h) {
  if (!hexCache.has(h)) {
    const n = parseInt(h.slice(1), 16);
    hexCache.set(h, [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  return hexCache.get(h);
}
/** blend a midday colour toward its late-afternoon colour */
function mix(a, b, t, alpha = 1) {
  const A = hex(a), B = hex(b);
  return `rgba(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))},${alpha})`;
}
function darker(h, k = 0.78) {
  const [r, g, b] = hex(h);
  return `rgb(${(r * k) | 0},${(g * k) | 0},${(b * k) | 0})`;
}
function seeded(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FONT = '"M PLUS Rounded 1c", system-ui, sans-serif';

/* ---------------------------------------------------------------- the cast */
const SHIRT = '#ffffff', SHIRT_SH = '#dfe3ee', PANTS = '#5a5f70', SKIRT = '#5a5f78';
const look = (o) => ({ skin: '#f2c6a8', hairHi: '#5a4a6e', top: SHIRT, topSh: SHIRT_SH, bottom: PANTS, shoe: '#2a2a38', eye: '#2a1e2e', ...o });

/** the squad: whoever you pick is you, the rest are around school */
const FRIENDS = [
  { name: 'Ghanim', fates: ['built a dating app for the squad. It matched him with someone ✓', 'is still debugging his feelings. Estimated fix: college'], role: 'the coder', look: look({ hair: '#1e1a28', style: 'short', glasses: true, laptop: true, young: true, skin: '#f0c4a4' }),
    line: 'I wrote a script that tracks the pact. You are currently in last place.',
    hint: ['alya', 'Debug tip: Alya hates flattery. Be useful, not smooth.'],
    end: {
      option: 'Show her a website you coded: “Will you go out with me?” [YES] [NO]',
      reply: '…The NO button runs away every time I try to click it. …Fine. Yes. YES.',
      b: 'Did you really code a whole website just to ask me out?',
      a: 'Three nights. Zero bugs. …Okay, one bug.',
      epilogue: 'Ghanim shipped the best project of his life. Uptime: forever.',
      bakso: 'Ghanim’s confession website crashed in production. He’s fixing the bug at the bakso stall. His treat.',
    } },
  { name: 'Ghiffy', fates: ['found a Player 2 at the prom ✓', 'is speedrunning college instead. Current record: pending'], role: 'the gamer', look: look({ hair: '#5a3a2a', hairHi: '#8a5a40', style: 'spiky', headphones: '#4ad07a', top: '#e8504f', topSh: '#c03a3a', skin: '#e8b48e' }),
    line: 'Seven days left? That’s like… one boss fight per day. Easy.',
    hint: ['kirana', 'Kirana respects people who never rage-quit. Keep going, bro!'],
    end: {
      option: 'Hand her a controller: “Player 2… want to join?”',
      reply: '…Player 2 has joined the game.',
      b: 'So am I your Player 2 now?',
      a: 'Co-op mode. Permanently. No respawns needed.',
      epilogue: 'Achievement unlocked: Impress a Girl Before College (only 0.1% of players get this).',
      bakso: 'GAME OVER. Continue? Ghiffy bought a continue — in bakso, for the whole squad.',
    } },
  { name: 'Lindan', fates: ['predicted exactly when she’d be impressed. Three days early ✓', 'says the forecast for love is “cloudy, clearing by college”'], role: 'the meteorologist', look: look({ hair: '#2a2230', style: 'short', top: '#6a9a7a', topSh: '#4f7a5f', skin: '#f6cdb2' }),
    line: 'Today’s forecast: sunny, light wind, 80% chance of someone in our squad blushing.',
    hint: ['alya', 'Alya acts tough, but there’s a storm inside. She’s scared of leaving home. Just listen.'],
    end: {
      option: '“Tomorrow’s forecast: clear skies, and a 100% chance I still like you.”',
      reply: '…Did you just do a weather report at me? …Okay. That was cute.',
      b: 'So, weatherman. What’s the forecast for us?',
      a: 'Clear skies. Light winds. 100% chance of shooting stars.',
      epilogue: 'Lindan’s forecast was right again. Clear skies, all the way to college.',
      bakso: 'Lindan forecast sunshine. It poured. He’s buying the bakso, umbrellas included.',
    } },
  { name: 'Arkan', fates: ['asked someone out at the finish line. She said yes ✓', 'is training for love. Day 1 of 365'], role: 'the athlete', look: look({ hair: '#1a1424', hairHi: '#4a4060', style: 'spiky', top: '#2f7fd8', topSh: '#2160aa', skin: '#d9a07a' }),
    line: 'Want to run laps with me? …No? Your loss. Cardio is love.',
    hint: ['kirana', 'Kirana hurt her knee before the last meet. Be kind, not a coach.'],
    end: {
      option: 'Sprint across the courtyard to her: “I ran here. Mostly so I could say this.”',
      reply: 'You’re completely out of breath. …Say it, then. …Yes.',
      b: 'Do you ever stop running?',
      a: 'Only for you. This is my favourite finish line.',
      epilogue: 'Arkan crossed the finish line first. The prize was worth it.',
      bakso: 'Arkan didn’t catch this one. Cool-down lap: straight to the bakso stall. On him.',
    } },
  { name: 'Dyas', fates: ['scored the winning goal and pointed at the stands. Someone pointed back ✓', 'is saving his best goal for college'], role: 'the footballer', look: look({ hair: '#2b2236', style: 'spiky', top: '#2f9a5a', topSh: '#237a46', number: '10', skin: '#f6cdb2' }),
    line: 'Last match of senior year tomorrow. Win or lose, I’m pointing at the stands.',
    hint: ['sekar', 'Sekar likes quiet. Don’t try to fill the silence with jokes. Pass, don’t shoot.'],
    end: {
      option: 'Juggle a football twenty times, catch it, and hand it to her: “That one’s for you.”',
      reply: '…Show-off. …Do it again. …And yes.',
      b: 'You scored last match and pointed at me. Everyone saw.',
      a: 'That was the plan. Best assist of my life.',
      epilogue: 'Dyas scored the winning goal of senior year. Off the pitch.',
      bakso: 'Dyas missed the penalty this time. Extra time is in college. Bakso’s on him.',
    } },
  { name: 'Zubair', fates: ['met someone who has watched every episode he has ✓', 'is waiting for season two'], role: 'the anime fan', look: look({ hair: '#1e1a28', style: 'messy', headphones: '#ff5f96', top: '#7a7f90', topSh: '#5f6474', skin: '#e8b48e' }),
    line: 'This week is literally the last arc of a school anime. I hope we get a good ending.',
    hint: ['rania', 'Rania wants honest reviews of her food. Like rating an episode, but nicer.'],
    end: {
      option: 'Recite the confession from your favourite anime, word for word.',
      reply: '…That’s from episode 12, isn’t it? …I watched it too. …Yes.',
      b: 'This feels like the last episode of an anime.',
      a: 'Then let’s make it a season finale. Season two: college.',
      epilogue: 'Zubair got his anime ending. Season two confirmed.',
      bakso: 'No anime ending yet. Zubair says season two will be better. Bakso first, his treat.',
    } },
  { name: 'Ahza', fates: ['got a photo, and a phone number ✓', 'took 400 photos of everyone else impressing girls'], role: 'the photographer', look: look({ hair: '#3a2a2a', hairHi: '#6a4a44', style: 'curly', camera: true, skin: '#f0c4a4' }),
    line: 'Smile! …That’s the most nervous smile I’ve ever photographed.',
    hint: ['sekar', 'Sekar is drawing everyone in our class. If she asks to draw you, say yes.'],
    end: {
      option: 'Show her a photo you took weeks ago: her, laughing.',
      reply: '…You kept this? …I look happy here. Because you were there.',
      b: 'Are you taking a picture right now?',
      a: 'Of the sky. …You’re in it. Lucky shot.',
      epilogue: 'Ahza’s best photo of senior year: the two of them, on the hotel balcony at prom.',
      bakso: 'Ahza got a great photo of the squad eating bakso. He paid for every bowl in it.',
    } },
  { name: 'Aboi', fates: ['made someone laugh so hard she said yes ✓', 'confessed to the vending machine again. It said “sold out”'], role: 'the joker', look: look({ hair: '#1e1a28', style: 'cap', cap: '#ffcf3f', top: '#f08a3a', topSh: '#c86a28', skin: '#d9a07a' }),
    line: 'I confessed to three people today. One of them was the vending machine.',
    hint: ['rania', 'Whatever you do, don’t insult Rania’s bakso. She has a ladle.'],
    end: {
      option: '“Are you a vending machine? Because I’d confess to you four times.”',
      reply: '…That is the worst line I have ever heard. …Yes.',
      b: 'Tell me a joke.',
      a: 'I impressed a girl before college. …That’s not the joke. That’s the punchline.',
      epilogue: 'Aboi’s worst joke worked. Scientists are baffled.',
      bakso: 'Aboi’s joke didn’t land. The squad laughed anyway, then ordered extra bakso on him.',
    } },
  { name: 'Qai', fates: ['woke up just in time to impress her ✓', 'slept through the whole pact. Peacefully'], role: 'the sleepy one', look: look({ hair: '#2a2236', style: 'messy', sleepy: true, top: '#7a5bb5', topSh: '#5f4590', skin: '#f6cdb2' }),
    line: 'Zzz… huh? Graduation? Wake me up when it’s college.',
    hint: ['kirana', '…Kirana got some big news… mumble… scholarship… zzz…'],
    end: {
      option: '(Yawn.) “I stayed awake all week. Just so I wouldn’t miss this.”',
      reply: '…Qai, awake for a whole week? That’s the most romantic thing I’ve ever heard. Yes.',
      b: 'You’re not falling asleep on my shoulder, are you?',
      a: '…Five more minutes. Best nap spot in the world.',
      epilogue: 'Qai stayed awake for the most important moment. Then napped, very happily.',
      bakso: 'Qai slept through his own confession. Woke up at the bakso stall. Somehow, it’s his bill.',
    } },
  { name: 'Hamzah', fates: ['bonded with someone over cheese bakso ✓', 'is in a committed relationship with bakso'], role: 'the foodie', look: look({ hair: '#1e1a28', style: 'short', top: '#4f8a46', topSh: '#3a6a34', skin: '#e8b48e' }),
    line: 'Rania’s cheese bakso is a masterpiece. Tell her I said so.',
    hint: ['rania', 'If Rania makes you a bento, that means something. Trust me. I know bentos.'],
    end: {
      option: 'Give her your last meatball. (The biggest sacrifice a foodie can make.)',
      reply: '…Hamzah, giving away food? This is serious. …Okay. Yes.',
      b: 'You gave me your last meatball today.',
      a: 'I’d give you every meatball. That’s how I know.',
      epilogue: 'Hamzah found something better than bakso. (Don’t tell the bakso.)',
      bakso: 'Hamzah didn’t impress anyone, but he did get bakso. A lot of bakso. Honestly? A win.',
    } },
  { name: 'Nizam', fates: ['played his song at prom. Someone sang along ✓', 'is still writing the second verse'], role: 'the musician', look: look({ hair: '#2a2230', style: 'beanie', beanie: '#3a3050', top: '#2a2a38', topSh: '#1c1c28', skin: '#f0c4a4' }),
    line: 'I’m writing a song for graduation. It’s in D major. D for Dramatic.',
    hint: ['alya', 'Alya feeds a stray cat behind the library. If you find out, keep it secret.'],
    end: {
      option: 'Play her the graduation song you wrote. It’s about her.',
      reply: '…D major. D for… “Dramatic”? …It was beautiful. Yes.',
      b: 'Will you play that song again?',
      a: 'Every time we come back here. It’s ours now.',
      epilogue: 'Nizam’s graduation song topped the class charts. Everyone knows who it’s about.',
      bakso: 'Nizam’s song needs one more verse. He’s writing it at the bakso stall. His treat.',
    } },
  { name: 'Haidar', fates: ['asked someone to prom with a single rose. Smooth ✓', 'got 14 love letters and answered none of them'], role: 'the class prince', look: look({ hair: '#2a1e1a', hairHi: '#5a4438', style: 'parted', top: '#ffffff', topSh: '#dfe3ee', tie: '#7a2a3a', skin: '#e8b896' }),
    line: 'Relax. Confidence is 90% of romance. The other 10% is good hair.',
    hint: ['renata', 'Renata surfs at the beach after school. Don’t try to impress her — she sees right through it.'],
    end: {
      option: 'Offer her a single red rose, and a bow.',
      reply: '…Is this a romance drama? …Okay. I’ll play the heroine. Yes.',
      b: 'Do you practise being this smooth?',
      a: 'Only in the mirror. You’re the first live audience.',
      epilogue: 'Haidar, the class prince, finally found his princess.',
      bakso: 'Even the class prince pays for bakso sometimes. Tonight, it’s his turn.',
    } },
  { name: 'Athar', fates: ['gave someone a ride home on his bike. She held on tight ✓', 'is still polishing his motorbike instead of texting back'], role: 'the rider', look: look({ hair: '#141018', style: 'messy', top: '#3a3a44', topSh: '#26262e', skin: '#d9a07a' }),
    line: 'Every road in this town, I’ve ridden it. Every girl in this town? Talked to none.',
    hint: ['thisa', 'Thisa runs her family’s satay stall at the night market. Order the extra-spicy one. Trust me.'],
    end: {
      option: 'Hand her a spare helmet: “Want a ride home… every day?”',
      reply: '…You bought a pink helmet? For me? …Okay. Yes. Drive slowly.',
      b: 'You drove so slowly the bicycles passed us.',
      a: 'Precious cargo. Safety first.',
      epilogue: 'Athar found someone worth riding slowly for.',
      bakso: 'Athar’s bike ran out of fuel on the way to confess. He walked to the bakso stall instead. His treat.',
    } },
];

/** the classmates who might become your crush */
const CRUSHES = {
  ana: { id: 'ana', name: 'Ana', kana: 'アナ', role: 'transfer student from Japan', x: 600,
    look: look({ girl: true, hair: '#16121e', hairHi: '#3a3050', style: 'long', iris: '#4a3a6a', clip: '#ffffff', tie: '#3a5aa8', bottom: SKIRT, skirt: true, skin: '#f8d8c4' }),
    end: { girlHair: '#16121e', girlHairHi: '#3a3050', cardigan: '#ffffff', cardiganSh: '#dfe3ee', hairLen: 60 } },
  putri: { id: 'putri', name: 'Putri', kana: 'プトリ', role: 'drama club star', x: 1160,
    look: look({ girl: true, hair: '#c98a5a', hairHi: '#e8b88a', style: 'twintails', ribbon: '#ff5f96', iris: '#d85a8a', tie: '#ff5f96', bottom: SKIRT, skirt: true, skin: '#f6cdb2' }),
    end: { girlHair: '#c98a5a', girlHairHi: '#e8b88a', cardigan: '#ffffff', cardiganSh: '#dfe3ee', hairLen: 34 } },
  alya: { id: 'alya', name: 'Alya', kana: 'アリヤ', role: 'class president', x: 1820,
    look: look({ girl: true, hair: '#1e1a28', hairHi: '#4a4060', style: 'ponytail', ribbon: '#e8304f', glasses: true, iris: '#4a5aa8', bottom: SKIRT, skirt: true, tie: '#e8304f', skin: '#f6cdb2' }),
    end: { girlHair: '#1e1a28', girlHairHi: '#4a4060', cardigan: '#ffffff', cardiganSh: '#dfe3ee', hairLen: 40 } },
  rania: { id: 'rania', name: 'Rania', kana: 'ラニア', role: 'canteen chef', x: 2440,
    look: look({ girl: true, hair: '#2a1a1e', hairHi: '#5a3a44', style: 'bun', apron: '#ff9fc2', iris: '#7a3a3a', tie: '#ff7aa8', bottom: SKIRT, skirt: true, skin: '#e8b48e' }),
    end: { girlHair: '#2a1a1e', girlHairHi: '#5a3a44', cardigan: '#ff9fc2', cardiganSh: '#e07aa6', hairLen: 26 } },
  kirana: { id: 'kirana', name: 'Kirana', kana: 'キラナ', role: 'track team ace', x: 2990,
    look: look({ girl: true, hair: '#3a2420', hairHi: '#6a4438', style: 'bob', iris: '#8a5a2a', top: '#ff8a3a', topSh: '#d86a20', bottom: '#2a2a38', skin: '#d9a07a' }),
    end: { girlHair: '#3a2420', girlHairHi: '#6a4438', cardigan: '#ff8a3a', cardiganSh: '#d86a20', hairLen: 14 } },
  nayla: { id: 'nayla', name: 'Nayla', kana: 'ナイラ', role: 'astronomy club', x: 3560,
    look: look({ girl: true, hair: '#2a2a4a', hairHi: '#5a5a8a', style: 'pixie', clip: '#ffd23f', iris: '#3a8ad8', top: '#2a3a6a', topSh: '#1c2a50', bottom: SKIRT, skirt: true, skin: '#f0c4a4' }),
    end: { girlHair: '#2a2a4a', girlHairHi: '#5a5a8a', cardigan: '#2a3a6a', cardiganSh: '#1c2a50', hairLen: 10 } },
  sekar: { id: 'sekar', name: 'Sekar', kana: 'スカル', role: 'quiet artist', x: 3740,
    look: look({ girl: true, hair: '#5b3428', hairHi: '#8a5a44', style: 'braid', iris: '#3a7a5a', top: '#9fc4a0', topSh: '#7aa47c', collar: true, bottom: SKIRT, skirt: true, skin: '#f0c4a4' }),
    end: { girlHair: '#5b3428', girlHairHi: '#8a5a44', cardigan: '#9fc4a0', cardiganSh: '#7aa47c', hairLen: 58 } },
  nadia: { id: 'nadia', name: 'Nadia', kana: 'ナディア', role: 'the singer', x: 1350,
    look: look({ girl: true, hair: '#6a2a3a', hairHi: '#a85a6a', style: 'long', ribbon: '#ffffff', iris: '#c84a6a', tie: '#c84a6a', bottom: SKIRT, skirt: true, skin: '#f6cdb2' }),
    end: { girlHair: '#6a2a3a', girlHairHi: '#a85a6a', cardigan: '#ffffff', cardiganSh: '#dfe3ee', hairLen: 56 } },
  thisa: { id: 'thisa', name: 'Thisa', kana: 'ティサ', role: 'night-market satay queen', x: 2250,
    look: look({ girl: true, hair: '#1e1612', hairHi: '#4a3a30', style: 'ponytail', ribbon: '#ffb000', iris: '#8a4a1a', top: '#f08a3a', topSh: '#c86a28', bottom: SKIRT, skirt: true, skin: '#d9a07a' }),
    end: { girlHair: '#1e1612', girlHairHi: '#4a3a30', cardigan: '#f08a3a', cardiganSh: '#c86a28', hairLen: 40 } },
  renata: { id: 'renata', name: 'Renata', kana: 'レナタ', role: 'the surfer', x: 3260,
    look: look({ girl: true, hair: '#c8a060', hairHi: '#f0d090', style: 'bob', iris: '#2a8ab0', top: '#4ac0d8', topSh: '#2a98b0', bottom: '#2a2a38', skin: '#d9a07a' }),
    end: { girlHair: '#c8a060', girlHairHi: '#f0d090', cardigan: '#4ac0d8', cardiganSh: '#2a98b0', hairLen: 16 } },
  mira: { id: 'mira', name: 'Mira', kana: 'ミラ', role: 'new transfer student ♡', x: -9999, secret: true,
    look: look({ girl: true, hair: '#b8a0e0', hairHi: '#e0d0ff', style: 'twintails', ribbon: '#ff3f7f', iris: '#e0306a', tie: '#ff3f7f', bottom: SKIRT, skirt: true, skin: '#f8dcc8' }),
    end: { girlHair: '#b8a0e0', girlHairHi: '#e0d0ff', cardigan: '#ffffff', cardiganSh: '#dfe3ee', hairLen: 40 } },
};
const CRUSH_IDS = Object.keys(CRUSHES);
const perCrush = (v) => Object.fromEntries(CRUSH_IDS.map((id) => [id, v]));

/** a little extra for each friend: their name in katakana, eye colour, and a second tip */
const EXTRA = {
  Ghanim: ['ガニム', '#3a3050'], Ghiffy: ['ギフィ', '#7a4a2a'], Lindan: ['リンダン', '#3a6a7a', ['nayla', 'Nayla’s tracking a meteor shower on the last night. Clear skies, by my forecast.']],
  Arkan: ['アルカン', '#3a2a20'], Dyas: ['ディアス', '#3a3a6a'], Zubair: ['ズバイル', '#5a3a6a', ['ana', 'Ana’s from Japan. Don’t be weird about anime with her. …I learned that the hard way.']],
  Ahza: ['アフザ', '#4a3020', ['putri', 'I photographed Putri’s rehearsal. She acts confident, but her hands were shaking.']],
  Aboi: ['アボイ', '#3a2a20'], Qai: ['カイ', '#5a4a7a'], Hamzah: ['ハムザ', '#3a4a2a'],
  Haidar: ['ハイダル', '#5a3a2a', ['nadia', 'Nadia sings in the music room when she thinks nobody’s listening. Be the somebody.']],
  Athar: ['アタル', '#2a2a3a'],
  Nizam: ['ニザム', '#3a3a4a', ['putri', 'Putri’s play opens on graduation eve. If she asks for help, help. I’m doing the music.']],
};
for (const f of FRIENDS) {
  const [kana, iris, hint2] = EXTRA[f.name];
  f.kana = kana;
  f.look.iris = iris;
  if (hint2) f.hint2 = hint2;
}

/* ----------------------------------------------------------------- state */
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LAST_DAY = DAYS.length - 1;
const DAY_START = 7, DAY_END = 21; // 07:00 to 21:00
const SECONDS_PER_DAY = 9 * 60; // one day lasts nine real minutes
const SECONDS_PER_HOUR = SECONDS_PER_DAY / (DAY_END - DAY_START);
const SCHOOL_OUT = 15, PROM = 18;
const clockText = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const state = {
  me: null, // the friend you play
  x: 260, y: 580, face: 1, phase: 0, moving: false,
  day: 0, clock: DAY_START,
  aff: perCrush(0),
  scene: perCrush(0), // scenes seen
  seenDay: perCrush(-1),
  visits: {},
  met: new Set(),
  talkedFriend: new Set(),
  busy: true, started: false, ended: false,
  last: null, // crush talked to most recently
  room: null, // which building you are inside, if any
  gift: null, giftDay: -1,
  soul: {}, asked: new Set(), bullyDone: false,
  missing: null, // the girl a bully took somewhere
  fight: null, fightsDone: new Set(), wins: 0,
  mgDay: {}, petDay: {}, giftTo: {}, // mini games shown off, pets shown, gifts given today
};
/** a girl says yes at the confession with at least WIN points (two full hearts) */
const WIN = 4, MAX_AFF = 6;
const isFinal = () => state.day === LAST_DAY && state.clock >= PROM;
const afterSchool = () => state.clock >= SCHOOL_OUT;

/* ================================================ the world, seen from above */
// One big town map (like a farm-life RPG): the school campus in the north-west,
// the main road across the middle, shops and the hotel north of it, the park,
// football field and night market south of it, then the river and the beach.
// Buildings can be entered: each inside is its own small map.
const MAP_W = 7600, MAP_H = 3200;
const ROAD_Y0 = 920, ROAD_Y1 = 1040, WALK_Y = 905; // the pavement in front of the shops
const RIVER_Y0 = 1720, RIVER_Y1 = 1840, SEA_Y = 2450;
const BRIDGES = [[1990, 2130], [3590, 3730], [4980, 5120]];
const RIVER_END = 5950; // the river runs into the lake
const LAKE = { x: 5950, y: 1230, w: 1400, h: 610 };
const DOCK = { x: 6300, y: 1230, w: 70, h: 230 };
const PIER = { x: 6500, y: 2380, w: 80, h: 600 };
const RAIL_X1 = 5800, CROSSING = [3745, 3800];
const LAMPS = [1450, 1880, 2540, 3300, 3780, 4300, 4900, 5300, 5700, 6150, 6700, 7250];
const FERRIS = { x: 5150, y: 1360, r: 170 };

let camX = 0, camY = 0;
/** before the game starts the camera rests on the cherry tree at sunset */
let showcase = { x: 560, y: 720, q: 0.9 };
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // zoom: about 1250 world pixels across on a laptop, a little closer on phones
  S = W < H ? H / 1000 : Math.max(W / 1250, H / 820);
  fx.resize();
}
const viewW = () => W / S, viewH = () => H / S;
const sx = (x) => (x - camX) * S;
const sy = (y) => (y - camY) * S;
/** how late in the day it looks: 0 midday, 1 sunset */
const smoothstep = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const lateness = () => smoothstep(14, 18.2, state.clock);
const nightness = () => smoothstep(18.2, 20.5, state.clock);

/* ---- drawing helpers, all in world coordinates ---- */
function R(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(sx(x), sy(y), w * S, h * S); }
function RR(x, y, w, h, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(sx(x), sy(y), w * S, h * S, r * S); ctx.fill(); }
function C(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx(x), sy(y), r * S, 0, Math.PI * 2); ctx.fill(); }
function text(str, x, y, size, col, weight = 800) {
  ctx.fillStyle = col;
  ctx.font = `${weight} ${size * S}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, sx(x), sy(y));
}
function glow(x, y, r, a, col = '255,214,150') {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(sx(x), sy(y), 0, sx(x), sy(y), r * S);
  g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = g; ctx.fillRect(sx(x - r), sy(y - r), r * 2 * S, r * 2 * S);
  ctx.restore();
}
const onScreen = (x, y, w, h) => x + w > camX - 50 && x < camX + viewW() + 50 && y + h > camY - 120 && y < camY + viewH() + 50;

/* ---- the buildings in town ---- */
/** the squad's houses in the neighbourhood: who lives there, and the one thing in their room that is very them */
const HOUSES = [
  ['Hamzah', '#fff2d8', '#c8584a', '🍜', 'Fridge', 'The fridge is 90% bakso. The other 10% is also bakso.', 'a box of Hamzah’s mum’s bakso'],
  ['Qai', '#e8f0ff', '#3a6ab0', '😴', 'Pillow mountain', 'Qai owns eleven pillows. You lie down for one second and almost fall asleep forever.', 'a warm cup of teh manis'],
  ['Aboi', '#ffe0e8', '#e07aa6', '🤡', 'Joke book', 'Aboi’s joke book. Page one: “Why did the bakso cross the road?” The rest of the page is empty.', 'a bag of kerupuk'],
  ['Lindan', '#e8ffe8', '#4f8a46', '🌦️', 'Weather station', 'Lindan’s home weather station predicts “sunny” for Sunday. It also predicted sunny yesterday. It rained.', 'a slice of bolu pandan'],
  ['Nizam', '#f0e8ff', '#7a5bb5', '🎸', 'Guitar', 'You strum Nizam’s guitar. It sounds terrible. His cat leaves the room.', 'a jar of kue nastar'],
  ['Zubair', '#fff8d0', '#d8a020', '🎌', 'Anime shelf', 'Two hundred anime figures stare at you. One of them looks a lot like Ana.', 'a pack of Japanese candy'],
  ['Dyas', '#e8f0ff', '#4f8a46', '🏆', 'Trophy shelf', 'Fourteen football trophies. One of them says “Best Hair 2025”.', 'a bottle of sports drink'],
  ['Arkan', '#fff2d8', '#c8584a', '🏃', 'Treadmill', 'You try Arkan’s treadmill. It is set to “Olympic”. You fly off the back.', 'a banana protein shake'],
  ['Ahza', '#ffe0e8', '#3a6ab0', '📷', 'Photo wall', 'Ahza’s wall of photos: the whole squad, three years of school. You’re in most of them, mid-blink.', 'a printed photo of the squad'],
  ['Ghanim', '#e8eef7', '#2a3a5a', '💻', 'Three monitors', 'Ghanim’s PC has three monitors and one of them says “love_confession_v7_FINAL.exe”.', 'a can of cold coffee'],
  ['Ghiffy', '#ffe8e0', '#e8504f', '🎮', 'Game console', 'You play one round of a racing game on Ghiffy’s console. You come last. The AI laughs at you.', 'a bag of chips'],
  ['Haidar', '#fffaf0', '#7a2a3a', '🌹', 'Big mirror', 'Haidar’s mirror has sticky notes on it: “Smile.” “Be smooth.” “Don’t trip on the stairs again.”', 'a single red rose'],
  ['Athar', '#e8e8ee', '#2a2a3a', '🏍️', 'Motorbike', 'Athar parks his motorbike in the living room. His mum has given up.', 'a spare pink helmet'],
].map(([who, wall, roof, icon, item, line, snack], i) => ({ who, wall, roof, icon, item, line, snack, x: i < 6 ? 1960 + i * 200 : 4000 + (i - 6) * 200 }));
const BUILDINGS = [
  { id: 'school', room: 'school', x: 220, y: 300, w: 1080, h: 260, face: 120, wall: '#f2ead8', roof: '#c8584a', sign: 'SMA BINTANG', signCol: '#3a5aa8', door: 760 },
  { id: 'cafe', room: 'cafe', x: 1560, y: 640, w: 300, h: 250, face: 112, wall: '#f2e2c8', roof: '#8a5a3a', sign: 'Kopi Senja ☕', signCol: '#6a4228', door: 1710, awning: '#b8704a' },
  { id: 'games', room: 'games', x: 1900, y: 620, w: 280, h: 270, face: 120, wall: '#4a3a7a', roof: '#2a2050', sign: 'GAME CENTER', signCol: '#ff5f96', door: 2040, neon: true },
  { id: 'books', room: 'books', x: 2220, y: 660, w: 240, h: 230, face: 110, wall: '#e8eef7', roof: '#3a6ab0', sign: 'Toko Buku', signCol: '#3a6ab0', door: 2340, awning: '#6a9ae6' },
  { id: 'hotel', room: 'hotel', x: 2560, y: 380, w: 520, h: 510, face: 210, wall: '#efe4d0', roof: '#8a6a4a', sign: 'GRAND BINTANG HOTEL', signCol: '#c9a24a', door: 2820, tall: true },
  { id: 'station', x: 3320, y: 600, w: 420, h: 290, face: 120, wall: '#d8d0c8', roof: '#4a6a8a', sign: 'STASIUN BINTANG', signCol: '#2a4a7a', door: 3530, open: true },
  { id: 'mall', room: 'mall', x: 3800, y: 560, w: 500, h: 330, face: 150, wall: '#e8e0f0', roof: '#8a6aa0', sign: 'BINTANG MALL', signCol: '#ff5f96', door: 4050 },
  { id: 'cinema', room: 'cinema', x: 4460, y: 560, w: 420, h: 330, face: 150, wall: '#2a2a3a', roof: '#a8303a', sign: 'BIOSKOP BINTANG', signCol: '#d8a020', door: 4670, neon: true },
  { id: 'karaoke', room: 'karaoke', x: 4960, y: 620, w: 300, h: 270, face: 120, wall: '#5a2a6a', roof: '#2a1030', sign: 'KARAOKE NADA ♪', signCol: '#e03ab8', door: 5110, neon: true },
  { id: 'petshop', room: 'pets', x: 5640, y: 660, w: 230, h: 230, face: 110, wall: '#fff0f8', roof: '#ff9fc2', sign: 'PET SHOP 🐾', signCol: '#e8417a', door: 5755, awning: '#ff9fc2' },
  { id: 'mini', room: 'mini', x: 5340, y: 660, w: 260, h: 230, face: 110, wall: '#ffffff', roof: '#3a8a5a', sign: 'TOKO 24 JAM', signCol: '#e8504f', door: 5470, awning: '#3a8a5a' },
  { id: 'mosque', x: 1580, y: 70, w: 300, h: 250, face: 110, wall: '#f4f0e6', roof: '#3a8a6a', sign: 'MASJID AL-BINTANG', signCol: '#3a8a6a', door: 1730, dome: true, small: true },
  ...HOUSES.map((h, i) => ({ id: `house-${h.who}`, room: `house-${h.who}`, owner: h.who, x: h.x, y: 120, w: 160, h: 200, face: 95, wall: h.wall, roof: h.roof, sign: `${h.who}’s house`, signCol: '#6a4a3a', door: h.x + 80, small: true })),
];
const HOTEL_BALCONY = { x: 3185, y: 790 }; // the terrace beside the hotel, with fairy lights
const ROOF_STAIRS = { x: 1352, y: 470 };
const TREES = [
  [120, 650], [1380, 640], [470, 720, true], [140, 1000 - 900 + 160], [1620, 1230, true], [2300, 1300, true], [1900, 1560, true], [2560, 1150],
  [1460, 1120], [2620, 1640], [40, 1300], [60, 1600],
  // the hill
  [6000, 240], [6120, 120], [7300, 200], [7450, 520], [6050, 700], [7200, 820], [6450, 150], [7000, 120], [6300, 760, true], [7350, 380, true],
  // round the lake and the fun fair
  [5900, 1120], [7450, 1150], [7480, 1500], [4450, 1690], [5850, 1650],
  // the neighbourhood
  [1500, 360], [3180, 300], [3960, 80],
];
const PALMS = [[300, 1980], [900, 2060], [1500, 1960], [2300, 2080], [2800, 1990], [3400, 2100], [4000, 1980], [4700, 2060], [5400, 1990], [6100, 2080], [7400, 2060]];
const STALLS = [];
for (let i = 0; i < 5; i++) { STALLS.push({ x: 2700 + i * 150, y: 1170, name: ['SATE THISA', 'Martabak', 'Es Doger', 'Jagung Bakar', 'Takoyaki'][i], col: ['#f08a3a', '#e8504f', '#5fc8d8', '#ffcf3f', '#8a5ab0'][i] }); }
for (let i = 0; i < 5; i++) { STALLS.push({ x: 2700 + i * 150, y: 1420, name: ['Bakso', 'Cilok', 'Kerak Telor', 'Es Teh', 'Haunted House'][i], col: ['#c4814e', '#ff9fc2', '#4f8a46', '#3a5aa8', '#3a2050'][i] }); }
// the fun fair's stands
STALLS.push({ x: 4500, y: 1150, name: 'Cotton Candy', col: '#ff9fc2' }, { x: 4660, y: 1150, name: 'Tickets', col: '#3a5aa8' }, { x: 5500, y: 1150, name: 'Balloons', col: '#ffcf3f' }, { x: 5650, y: 1520, name: 'Ring Toss', col: '#4f8a46' });

/** solid rectangles outdoors: buildings, fences, water, stalls, tree trunks */
const SOLIDS_OUT = [
  ...BUILDINGS.map((b) => [b.x, b.y, b.w, b.h]),
  [40, 30, 1420, 12], [40, 30, 12, 860], [1448, 30, 12, 860], // campus fence
  [40, 878, 1140, 12], [1380, 878, 80, 12],
  [1300, 380, 36, 150], // the stairs up to the roof
  ...STALLS.map((s) => [s.x, s.y, 110, 60]),
  ...TREES.map(([x, y]) => [x - 12, y - 10, 24, 14]),
  [3200, 400, CROSSING[0] - 3200, 120], [CROSSING[1], 400, RAIL_X1 - CROSSING[1], 120], // railway, with a level crossing
  [FERRIS.x - 70, FERRIS.y + 120, 140, 60], [4620, 1400, 160, 100], // Ferris wheel base, carousel
  [6880, 1100, 130, 80], // the tent
  [6960, 1960, 90, 70], // the lighthouse
  [3080, 680, 10, 210], [3080, 680, 210, 10], [3280, 680, 10, 210], // the balcony railing (open to the street)
  ...[[0, BRIDGES[0][0]], [BRIDGES[0][1], BRIDGES[1][0]], [BRIDGES[1][1], BRIDGES[2][0]], [BRIDGES[2][1], RIVER_END]].map(([a, b]) => [a, RIVER_Y0, b - a, RIVER_Y1 - RIVER_Y0]),
  [LAKE.x, LAKE.y, DOCK.x - LAKE.x, LAKE.h], [DOCK.x + DOCK.w, LAKE.y, LAKE.x + LAKE.w - DOCK.x - DOCK.w, LAKE.h], [DOCK.x, DOCK.y + DOCK.h, DOCK.w, LAKE.h - DOCK.h],
  [0, SEA_Y, PIER.x, MAP_H - SEA_Y], [PIER.x + PIER.w, SEA_Y, MAP_W - PIER.x - PIER.w, MAP_H - SEA_Y], [PIER.x, PIER.y + PIER.h, PIER.w, MAP_H],
];

/* ---- inside the buildings: each is its own little map ---- */
const ROOMS = {
  school: { name: 'SMA Bintang · inside', label: 'the school', w: 1900, h: 640, door: 950, out: { x: 760, y: 595 } },
  roof: { name: 'Rooftop', label: 'the roof', enter: 'Stairs to the roof', w: 900, h: 620, door: 120, out: { x: 1365, y: 500 } },
  cafe: { name: 'Kopi Senja · inside', label: 'Kopi Senja', w: 820, h: 540, door: 410, out: { x: 1710, y: 925 } },
  games: { name: 'Game Center · inside', label: 'Game Center', w: 780, h: 540, door: 390, out: { x: 2040, y: 925 } },
  books: { name: 'Toko Buku · inside', label: 'Toko Buku', w: 720, h: 540, door: 360, out: { x: 2340, y: 925 } },
  hotel: { name: 'Grand Bintang · ballroom', label: 'the hotel', w: 1100, h: 640, door: 550, out: { x: 2820, y: 925 } },
  mall: { name: 'Bintang Mall · inside', label: 'Bintang Mall', w: 960, h: 560, door: 480, out: { x: 4050, y: 925 } },
  cinema: { name: 'Bioskop Bintang · inside', label: 'the cinema', w: 900, h: 600, door: 450, out: { x: 4670, y: 925 } },
  karaoke: { name: 'Karaoke Nada · room 3', label: 'Karaoke Nada', w: 760, h: 520, door: 380, out: { x: 5110, y: 925 } },
  mini: { name: 'Toko 24 Jam · inside', label: 'Toko 24 Jam', w: 680, h: 500, door: 340, out: { x: 5470, y: 925 } },
  pets: { name: 'Pet shop · inside', label: 'the pet shop', w: 720, h: 500, door: 360, out: { x: 5755, y: 925 } },
};
// furniture you can't walk through, per room (the top wall is solid everywhere)
ROOMS.school.solids = [
  [500, 130, 30, 260], [890, 130, 30, 260], [1390, 130, 30, 260], // partition walls
  [210, 160, 140, 40], // teacher's desk
  ...[80, 200, 320].flatMap((x) => [260, 360, 460].map((y) => [x, y, 76, 34])), // desks
  [940, 170, 190, 40], [1170, 170, 190, 40], [940, 300, 190, 40], [1170, 300, 190, 40], [1030, 450, 230, 56], // library
  [1440, 140, 420, 56], [1470, 320, 150, 56], [1680, 320, 150, 56], [1470, 470, 150, 56], [1680, 470, 150, 56], // canteen
];
ROOMS.roof.solids = [[640, 120, 170, 120], [480, 420, 140, 30]];
ROOMS.cafe.solids = [[140, 170, 380, 56], [560, 270, 80, 70], [700, 380, 80, 70], [560, 420, 80, 70]];
ROOMS.games.solids = [[60, 140, 140, 120], ...[0, 1, 2, 3, 4].map((k) => [300 + k * 92, 120, 72, 90])];
ROOMS.books.solids = [[60, 150, 260, 40], [400, 150, 260, 40], [60, 320, 260, 40], [400, 320, 260, 40], [560, 440, 110, 60]];
ROOMS.hotel.solids = [[330, 120, 520, 120], [90, 210, 170, 90], [180, 440, 90, 70], [480, 470, 90, 70], [800, 440, 90, 70], [950, 280, 90, 70]];
ROOMS.mall.solids = [[640, 300, 80, 170], [60, 120, 840, 70]];
ROOMS.cinema.solids = [...[250, 340, 430].flatMap((y) => [[90, y, 320, 40], [490, y, 320, 40]]), [60, 470, 150, 60]];
ROOMS.karaoke.solids = [[100, 330, 320, 60], [180, 410, 160, 40], [600, 140, 100, 80]];
ROOMS.pets.solids = [70, 200, 330, 460, 590].map((x) => [x - 10, 130, 80, 80]);
ROOMS.mini.solids = [[60, 170, 240, 40], [380, 170, 240, 40], [60, 300, 240, 40], [380, 300, 240, 40], [470, 400, 160, 50]];
for (const h of HOUSES) {
  ROOMS[`house-${h.who}`] = { name: `${h.who}’s house`, label: `${h.who}’s house`, w: 760, h: 520, door: 380, out: { x: h.x + 80, y: 340 }, house: h,
    // bed, sofa, TV, kitchen counter, dining table, their special thing
    solids: [[560, 130, 150, 100], [70, 310, 200, 50], [100, 130, 150, 30], [290, 130, 200, 44], [360, 320, 150, 64], [610, 340, 90, 70]] };
}
const WALL_H = 120; // the back wall of every room

/** who is inside after school: [room, x, y] */
const INSIDE_SPOT = { rania: ['cafe', 330, 150], ana: ['cafe', 660, 520 - 140], alya: ['books', 530, 250], putri: ['hotel', 600, 270], nadia: ['mall', 860, 330] };
/** where each girl is in the morning: [room or null, x, y] */
const SCHOOL_SPOT = {
  ana: ['school', 440, 230], putri: ['school', 700, 250], alya: ['school', 1100, 250], rania: ['school', 1600, 240], kirana: [null, 1050, 760],
  nayla: ['roof', 330, 260], sekar: [null, 560, 800], nadia: ['school', 800, 420], thisa: ['school', 1760, 420], renata: [null, 1250, 700],
};
/** and after school, outdoors */
const TOWN_SPOT = { kirana: [null, 2050, 1420], sekar: [null, 6460, 1190], nayla: [null, 6850, 390], thisa: [null, 2755, 1265], renata: [null, 3120, 2300] };
/** things to do inside: a gift (one a day) to give a girl for +1, or just a moment */
const THINGS = [
  { room: 'cafe', x: 250, y: 250, name: 'Counter', gift: 'an iced Milo', line: 'The barista slides a tall iced Milo across the counter. You know exactly who it’s for.' },
  { room: 'games', x: 130, y: 290, name: 'Claw machine', gift: 'a pink teddy bear', line: 'The claw wobbles… slips… and drops a pink teddy bear into the chute. FIRST TRY.' },
  { room: 'games', x: 520, y: 240, name: 'Arcade', line: 'You play “Bakso Fighter II” and set a new high score. You enter your initials. Then you add a heart.' },
  { room: 'books', x: 190, y: 215, name: 'Poetry shelf', gift: 'a little poetry book', line: 'You find a tiny book of love poems. One page is folded down already. Fate?' },
  { room: 'hotel', x: 175, y: 320, name: 'Grand piano', line: 'You play the only song you know: Twinkle Twinkle Little Star. A waiter claps, slowly. Respect.' },
  { room: 'mall', x: 180, y: 215, name: 'Crepe stand', gift: 'a strawberry crepe', line: 'One strawberry crepe, extra cream, wrapped with a little heart sticker.' },
  { room: 'mall', x: 450, y: 215, name: 'Photo booth', line: 'Click! A sticker photo of you doing a peace sign, alone. Next time, with someone.' },
  { room: null, x: 2755, y: 1250, name: 'Haunted house', line: 'You step into the night-market haunted house. Something touches your shoulder. It’s Aboi. You both scream.' },
  { room: null, x: 3530, y: 920, name: 'Timetable', line: 'Next train: 18:42 to the city. Next year, you’ll be on it — going to college.' },
  { room: 'roof', x: 330, y: 300, name: 'Telescope', line: 'Through the telescope you can see the whole town. And the hotel balcony. Sunday, 18:00…' },
  { room: 'cinema', x: 450, y: 210, name: 'Movie screen', line: 'Now showing: “Your Name Is Bakso”, an anime about a boy who confesses at a bakso stall. Zubair has seen it nine times.' },
  { room: 'cinema', x: 260, y: 545, name: 'Popcorn stand', gift: 'a bucket of caramel popcorn', line: 'One bucket of caramel popcorn, still warm. Perfect for sharing.' },
  { room: 'karaoke', x: 400, y: 230, name: 'Microphone', line: 'You sing a love song so loud the walls shake. Somewhere in town, Nadia feels proud.' },
  { room: 'mini', x: 180, y: 250, name: 'Ice-cream freezer', gift: 'a mango ice cream', line: 'A mango ice cream, the good kind. It’s already melting. Hurry.' },
  { room: 'mini', x: 520, y: 470, name: 'Cashier', line: 'The cashier yawns. “Open 24 hours, kid. Even on prom night.”' },
  { room: null, x: 4555, y: 1240, name: 'Cotton candy', gift: 'a cloud of cotton candy', line: 'A pink cloud of cotton candy, bigger than your head.' },
  { room: null, x: FERRIS.x, y: FERRIS.y + 200, name: 'Ferris wheel', line: 'You ride the Ferris wheel alone. At the very top the whole town glows orange. It would be better with someone.' },
  { room: null, x: 4700, y: 1530, name: 'Carousel', line: 'You ride a pink carousel horse. A little kid on the next horse gives you a thumbs up.' },
  { room: null, x: 6760, y: 330, name: 'Lookout', line: 'Bukit Senja. From up here you can see the school, the beach and the hotel balcony glowing. People say if you confess here at sunset, it always works.' },
  { room: null, x: 6820, y: 1210, name: 'Campfire', line: 'You warm your hands by the campfire. Someone left marshmallows. You eat one. Okay, three.' },
  { room: null, x: DOCK.x + 35, y: DOCK.y + 210, name: 'Fishing spot 🎣', game: 'fishing' },
  { room: null, x: 7005, y: 2060, name: 'Lighthouse', line: 'The old lighthouse. Its light sweeps over the sea at night, like it’s looking for someone.' },
  { room: null, x: PIER.x + 40, y: PIER.y + 560, name: 'End of the pier', line: 'At the end of the pier there is only the sea and the wind. You shout her name. Only a seagull answers.' },
  { room: null, x: 3560, y: 330, name: 'Three-point challenge 🏀', game: 'basketball' },
  { room: null, x: 620, y: 712, name: 'Saman stage 💃', game: 'saman', intro: 'The school’s Tari Saman club is one dancer short — and they pulled YOU into the row.' },
  { room: 'mall', x: 800, y: 470, name: 'Open mic: Tari Saman 💃', game: 'saman', tips: true, intro: 'Open mic night! You and five strangers try Tari Saman on the mall stage.' },
  { room: 'cafe', x: 100, y: 250, name: 'Work a shift ☕', game: 'barista' },
  ...Object.keys({ pipo: 1, pipi: 1, mochi: 1, kentang: 1, boba: 1 }).map((id, i) => ({ room: 'pets', x: 100 + i * 130, y: 255, name: `${id[0].toUpperCase()}${id.slice(1)}`, pet: id })),
  ...HOUSES.flatMap((h) => [
    { room: `house-${h.who}`, x: 655, y: 440, name: h.item, line: h.line },
    { room: `house-${h.who}`, x: 390, y: 205, name: 'Kitchen', gift: h.snack, mum: h.who, line: `${h.who}’s mum is cooking. She hands you ${h.snack}. “For a special someone? Hehe. Go get her, nak.”` },
    { room: `house-${h.who}`, x: 635, y: 260, name: 'Bed', bed: h.who, line: '' },
    { room: `house-${h.who}`, x: 435, y: 410, name: 'Laptop 💻', laptop: h.who },
    { room: `house-${h.who}`, x: 175, y: 205, name: 'TV', line: 'The TV is showing a sinetron. A man is confessing to a girl in the rain. She says yes. Everyone cries, including you.' },
  ]),
  { room: null, x: 1730, y: 345, name: 'Mosque steps', line: 'The call to prayer drifts over the neighbourhood. Hamzah waves from the steps and tells you to come by for iftar some time.' },
];

/* ---- zones, for the place name in the corner ---- */
const ZONES = [
  ['Behind the school', 40, 30, 1460, 300],
  ['SMA Bintang', 40, 300, 1460, 590],
  ['Courtyard', 40, 590, 1460, 890],
  ['Masjid Al-Bintang', 1540, 40, 1920, 380],
  ['The neighbourhood', 1460, 0, 3200, 380],
  ['Basketball court', 3200, 0, 3980, 400],
  ['The neighbourhood', 3980, 0, 5900, 400],
  ['Railway', 3200, 400, RAIL_X1, 520],
  ['Bus stop', 1460, 380, 1560, 920],
  ['Kopi Senja café', 1560, 380, 1880, 920],
  ['Game Center', 1880, 380, 2200, 920],
  ['Toko Buku', 2200, 380, 2540, 920],
  ['Grand Bintang Hotel', 2540, 360, 3080, 920],
  ['Hotel balcony', 3080, 520, 3300, 920],
  ['Train station', 3300, 520, 3780, 920],
  ['Bintang Mall', 3780, 520, 4420, 920],
  ['Bioskop Bintang', 4420, 520, 4920, 920],
  ['Karaoke Nada', 4920, 520, 5300, 920],
  ['Pet shop', 5620, 520, 5900, 920],
  ['Toko 24 Jam', 5300, 520, 5620, 920],
  ['Bukit Senja (the hill)', 5900, 0, MAP_W, 900],
  ['Main street', 0, 890, MAP_W, 1070],
  ['Football field', 0, 1070, 1480, 1720],
  ['Riverside park', 1480, 1070, 2640, 1720],
  ['Night market', 2640, 1070, 3500, 1720],
  ['East street', 3500, 1070, 4400, 1720],
  ['Taman Bintang fun fair', 4400, 1070, 5900, 1720],
  ['The lake', 5900, 1070, MAP_W, 1840],
  ['The river', 0, 1720, 5900, 1840],
  ['The pier', PIER.x - 30, SEA_Y - 60, PIER.x + PIER.w + 30, MAP_H],
  ['The lighthouse', 6700, 1840, MAP_W, SEA_Y],
  ['The beach', 0, 1840, MAP_W, MAP_H],
];
const zoneAt = (x, y, room = state.room) => {
  if (room === 'school') return x < 520 ? 'Classroom 12-A' : x < 910 ? 'Hallway' : x < 1410 ? 'Library' : 'Canteen';
  if (room) return ROOMS[room].name;
  return ZONES.find(([, a, b, c, d]) => x >= a && x < c && y >= b && y < d)?.[0] || 'Town';
};

/* ---- moving around ---- */
function blocked(x, y) {
  // the player's feet: a small box around (x, y)
  const fx0 = x - 12, fy0 = y - 6, fw = 24, fh = 8;
  if (state.room) {
    const r = ROOMS[state.room];
    if (fx0 < 24 || fx0 + fw > r.w - 24 || fy0 < WALL_H || fy0 + fh > r.h - 8) return true;
    return r.solids.some(([a, b, w, h]) => fx0 < a + w && fx0 + fw > a && fy0 < b + h && fy0 + fh > b);
  }
  if (fx0 < 0 || fx0 + fw > MAP_W || fy0 < 0 || fy0 + fh > MAP_H) return true;
  return SOLIDS_OUT.some(([a, b, w, h]) => fx0 < a + w && fx0 + fw > a && fy0 < b + h && fy0 + fh > b);
}
function camTarget() {
  const vw = viewW(), vh = viewH();
  const w = state.room ? ROOMS[state.room].w : MAP_W, h = state.room ? ROOMS[state.room].h : MAP_H;
  const cx = w <= vw ? (w - vw) / 2 : clamp(state.x - vw / 2, 0, w - vw);
  const cy = h <= vh ? (h - vh) / 2 - 30 : clamp(state.y - vh * 0.55, 0, h - vh);
  return [cx, cy];
}
function snapCamera() { [camX, camY] = camTarget(); }

/** where a person is right now: { room, x, y } */
const spot = (a) => ({ room: a[0], x: a[1], y: a[2] });
function crushPos(c) {
  if (state.missing === c.id) { const P = placeNow(); return { room: P.room, x: P.x, y: P.y }; }
  if (isFinal() && c.id === topCrush()?.id) return { room: null, ...HOTEL_BALCONY };
  if (c.id === 'mira') return mira.on ? { room: mira.room, x: mira.x, y: mira.y } : { room: '-', x: -9999, y: -9999 };
  if (afterSchool()) return INSIDE_SPOT[c.id] ? spot(INSIDE_SPOT[c.id]) : spot(TOWN_SPOT[c.id]);
  return spot(SCHOOL_SPOT[c.id]);
}
const here = (p) => (p.room || null) === (state.room || null);
const dist = (p) => Math.hypot(p.x - state.x, p.y - state.y);

/* ---- the people ---- */
let friendsHere = []; // { f, room, x, y, face } for this part of the day
const FRIEND_SPOTS_SCHOOL = [
  ['school', 120, 420], ['school', 260, 560], ['school', 420, 560], ['school', 640, 420], ['school', 780, 560], ['school', 1000, 560],
  ['school', 1300, 520], ['school', 1560, 560], ['school', 1820, 300], [null, 300, 820], [null, 800, 700], [null, 1150, 820], ['roof', 600, 480], [null, 700, 180], [null, 1300, 760],
];
const FRIEND_SPOTS_TOWN = [
  [null, 1500, 860], [null, 600, 1300], [null, 400, 1520], [null, 1000, 1400], [null, 1960, 1180], [null, 2250, 1560], [null, 2950, 1330],
  [null, 3250, 1560], [null, 3420, 912], [null, 3700, 912], [null, 2700, 2120], [null, 3550, 2200], [null, 1800, 2120], [null, 2420, 912],
  ['cafe', 200, 430], ['games', 300, 330], ['games', 560, 380], ['hotel', 800, 560], ['mall', 300, 430], ['books', 220, 470], [null, 4100, 1300],
  [null, 3500, 250], [null, 3700, 300], [null, 4800, 1300], [null, 5400, 1600], [null, 6650, 400], [null, 6900, 1230], [null, PIER.x + 40, 2700],
  ['cinema', 300, 300], ['karaoke', 500, 300], ['mini', 330, 260], [null, 1760, 400], [null, 7100, 2150],
];
function placeFriends() {
  const r = seeded(state.day * 7 + (afterSchool() ? 3 : 0) + 1);
  const spots = (afterSchool() ? FRIEND_SPOTS_TOWN : FRIEND_SPOTS_SCHOOL).map(spot);
  const taken = Object.values(CRUSHES).map(crushPos);
  const free = spots.filter((s) => taken.every((b) => (b.room || null) !== (s.room || null) || Math.hypot(b.x - s.x, b.y - s.y) > 110));
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
  friendsHere = FRIENDS.filter((f) => f !== state.me).map((f, i) => {
    const s = free[i % free.length];
    if (afterSchool() && ROOMS[`house-${f.name}`] && r() < 0.3) return { f, room: `house-${f.name}`, x: 200 + r() * 120, y: 420, face: 1 };
    return { f, room: s.room, x: s.x + (i >= free.length ? 60 : 0), y: s.y, face: r() < 0.5 ? 1 : -1 };
  });
}
async function addAff(c, n) {
  const before = state.aff[c.id];
  state.aff[c.id] = Math.min(MAX_AFF, before + n);
  updateHud();
  if (before < WIN && state.aff[c.id] >= WIN && !c.secret) {
    await wait(900);
    await say('', `✨ ${c.name} is impressed by you! On Sunday at 18:00 she’ll be waiting on the hotel balcony (next to the Grand Bintang Hotel) — go and show her the real you. Don’t be late.`);
    closeDialog();
  }
}
function topCrush() {
  let best = null;
  for (const c of Object.values(CRUSHES)) {
    if (!state.met.has(c.id)) continue;
    if (!best || state.aff[c.id] > state.aff[best.id] || (state.aff[c.id] === state.aff[best.id] && c.id === state.last)) best = c;
  }
  return best;
}

/* ---- going in and out ---- */
async function goThrough(n) {
  state.busy = true;
  fade.classList.add('on');
  await wait(380);
  if (n.room) { const r = ROOMS[n.room]; state.room = n.room; state.x = r.door; state.y = r.h - 46; }
  else { const r = ROOMS[state.room]; state.x = r.out.x; state.y = r.out.y; state.room = null; }
  snapCamera();
  fade.classList.remove('on');
  await wait(200);
  if (state.missing && placeNow().room && n.room === placeNow().room) {
    await wait(700);
    await bullyEvent(CRUSHES[state.missing]);
    closeDialog();
    updateHud();
  }
  state.busy = false;
}
const GIFT_PRICE = { 'an iced Milo': 15000, 'a pink teddy bear': 20000, 'a little poetry book': 22000, 'a strawberry crepe': 18000, 'a bucket of caramel popcorn': 22000, 'a mango ice cream': 8000, 'a cloud of cotton candy': 10000 };
async function useThing(th) {
  const me = state.me.name;
  if (th.game) { await playThing(th); return; }
  if (th.laptop) { await useLaptop(th.laptop); return; }
  if (th.pet) { await petShop(th.pet); return; }
  if (th.bed) {
    if (th.bed !== me) { await say('', `That’s ${th.bed}’s bed. You are not sleeping in ${th.bed}’s bed.`); return; }
    if (state.clock >= DAY_END - 1.1) { await say('', 'You flop onto your own bed… but it’s nearly night. Better not miss anything.'); return; }
    await say('', 'Home sweet home. You flop onto your bed and close your eyes for a bit…');
    state.clock = Math.min(DAY_END - 1, state.clock + 1);
    addSoul('patience');
    toast('😴 You napped for an hour');
    updateHud();
    return;
  }
  if (!th.gift) { await say('', th.line); return; }
  if (state.gift) { await say('', `You’re already carrying ${state.gift}. Give it to someone first!`); return; }
  const price = GIFT_PRICE[th.gift] || 0;
  if (price && profile.money < price) { await say('', `${th.name}: ${rp(price)}. You only have ${rp(profile.money)}. Work a shift at Kopi Senja, go fishing at the lake, or freelance on your laptop at home.`); return; }
  await say('', price ? `${th.line} (${rp(price)})` : th.line);
  if (price) addMoney(-price);
  state.gift = th.gift;
  state.giftDay = state.day;
  toast(`🎁 Got ${th.gift}! Give it to a girl for ♥ +1`);
  updateHud();
  await say(me, 'Now… who should I give this to?', 'blush', 'sweat');
}


/* ================================================ profile, money and records */
let profile = { ...newRecords('Guest'), guest: true };
const rp = (n) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;
const fmt = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : `${n}`);
let persistTimer = 0;
function persist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => { if (!profile.guest) saveRecords(profile).catch(() => {}); }, 400);
}
function addMoney(n) {
  profile.money = Math.max(0, profile.money + n);
  if (n > 0) profile.earned += n;
  persist();
  updateWallet();
  if (n) toast(`${n > 0 ? '+' : '−'}${rp(Math.abs(n))} 💰`);
}
function updateWallet() {
  const el = $('wallet');
  if (!el) return;
  const P = profile.pet && PETS[profile.pet];
  el.textContent = `💰 ${rp(profile.money)} · 👥 ${fmt(profile.followers)}${P ? ` · ${P.icon} ${P.name}` : ''}`;
}
/** mini games and jobs cost time; never past prom or the end of the day */
function spendTime(h) {
  const before = state.clock;
  const cap = state.day === LAST_DAY && before < PROM ? PROM - 0.02 : DAY_END - 0.05;
  state.clock = Math.max(before, Math.min(cap, before + h));
  lastHour = Math.floor(state.clock);
  if (before < SCHOOL_OUT && state.clock >= SCHOOL_OUT) { placeFriends(); toast('🔔 School’s out! Everyone heads into town.'); }
  updateHud();
}
function recordEnd(kind, c) {
  profile.games++;
  profile.bullyWins += state.wins;
  if (kind === 'happy' && c && !profile.impressed.includes(c.name)) profile.impressed.push(c.name);
  if (kind === 'bakso') profile.bakso++;
  if (kind === 'yandere') profile.yandere++;
  persist();
  if (!profile.guest) clearGame(profile.name).catch(() => {});
}
function snapshot() {
  return {
    me: state.me.name, day: state.day, clock: state.clock, x: state.x, y: state.y, room: state.room, face: state.face,
    aff: state.aff, scene: state.scene, seenDay: state.seenDay, visits: state.visits, met: [...state.met], talkedFriend: [...state.talkedFriend],
    last: state.last, gift: state.gift, giftDay: state.giftDay, soul: state.soul, asked: [...state.asked], fightsDone: [...state.fightsDone],
    wins: state.wins, mgDay: state.mgDay, petDay: state.petDay, giftTo: state.giftTo, roadDay,
  };
}
function autosave() { if (!profile.guest && state.me && !state.ended) saveGame(profile.name, snapshot()).catch(() => {}); }
async function resumeGame(d) {
  const f = FRIENDS.find((x) => x.name === d.me);
  if (!f) return;
  $('acct').hidden = true;
  $('intro').classList.add('gone');
  startMusic();
  showcase = null;
  Object.assign(state, {
    me: f, day: d.day, clock: d.clock, x: d.x, y: d.y, room: d.room, face: d.face || 1,
    aff: { ...perCrush(0), ...d.aff }, scene: { ...perCrush(0), ...d.scene }, seenDay: { ...perCrush(-1), ...d.seenDay }, visits: d.visits || {},
    met: new Set(d.met), talkedFriend: new Set(d.talkedFriend), last: d.last, gift: d.gift, giftDay: d.giftDay ?? -1,
    soul: d.soul || {}, asked: new Set(d.asked), fightsDone: new Set(d.fightsDone), wins: d.wins || 0,
    mgDay: d.mgDay || {}, petDay: d.petDay || {}, giftTo: d.giftTo || {}, missing: null, fight: null,
  });
  roadDay = d.roadDay ?? -1;
  lastHour = Math.floor(state.clock);
  $('hud').hidden = false; $('skip').hidden = false; $('phone-btn').hidden = false;
  if (touch) $('pad').hidden = false;
  state.started = true;
  snapCamera();
  placeFriends();
  updateHud();
  await eyecatch();
  toast(`Welcome back, ${profile.name}! Saved on ${DAYS[state.day]} morning.`);
  updateNetLine();
  state.busy = false;
}

/* ================================================ mini games in the world */
const MG_REACT = {
  saman: (me) => `That was Tari Saman?! Everyone moved like one person… and you were in the middle of it, ${me}. Wow.`,
  stunt: (me) => `I saw your TokTok! That stunt was actually SO cool, ${me}. Do it again!`,
  basketball: (me) => `Three-pointers?! Since when can you do that, ${me}?`,
};
async function miniGame(kind, opts = {}) {
  closeDialog();
  stage.right = null;
  const musicOn = soundBtn.getAttribute('aria-pressed') === 'true';
  window.__muted = !musicOn;
  if (musicOn) fadeTrack(0.12, 400);
  const r = await playMini(kind, opts);
  if (musicOn) fadeTrack(0.65, 900);
  if (!r.quit) {
    spendTime(opts.hours ?? 0.5);
    if (r.score > (profile.best[kind] || 0)) { profile.best[kind] = r.score; persist(); }
  }
  return r;
}
/** show off a good result to one girl for ♥ (once a day per mini game) */
async function dedicate(kind, r, what) {
  const me = state.me.name;
  if (r.quit) return;
  if (r.ratio < 0.5) { await say('', `Grade ${r.grade}. …Maybe nobody needs to see that ${what}.`); return; }
  const girls = Object.values(CRUSHES).filter((c) => state.met.has(c.id) && !c.secret).sort((a, b) => state.aff[b.id] - state.aff[a.id]).slice(0, 4);
  if (!girls.length) { await say('', `Grade ${r.grade}! …But you haven’t met any girls yet to show it to. Go say hi to someone!`); return; }
  if (state.mgDay[kind] === state.day) { await say('', `Grade ${r.grade}! You already showed off a ${what} today. Don’t overdo it — try again tomorrow.`); return; }
  await say('', `Grade ${r.grade}! Who do you want to show your ${what} to?`);
  const i = await choose([...girls.map((c) => `Show ${c.name}`), 'Keep it to myself'], true);
  if (i >= girls.length) return;
  const c = girls[i];
  state.mgDay[kind] = state.day;
  state.last = c.id;
  const gain = r.grade === 'S' ? 2 : 1;
  await say(c.name, MG_REACT[kind](me), 'blush', gain > 1 ? 'heart' : 'sparkle');
  toast(`${c.name} ♥ +${gain}`);
  addSoul(kind === 'saman' ? 'perseverance' : 'bravery');
  closeDialog();
  await addAff(c, gain);
}
async function playThing(th) {
  const me = state.me.name;
  if (isFinal()) { await say('', 'Not now — she’s waiting on the hotel balcony!'); return; }
  if (th.game === 'barista') {
    await say('Rania', `${me}! We’re SO busy. Grab an apron — I’ll pay you Rp 4.000 for every drink you serve.`, 'happy');
    const r = await miniGame('barista', { hours: 1 });
    if (r.quit) return;
    profile.shifts++;
    await say('', `Shift done! You served ${r.score} customers.`);
    addMoney(r.money);
    if (r.grade === 'S' || r.grade === 'A') { await say('Rania', 'Not bad at all. …Come back tomorrow?', 'blush'); }
  } else if (th.game === 'saman') {
    const r = await miniGame('saman', { hours: 0.5, intro: th.intro });
    if (r.quit) return;
    const fans = Math.round(r.ratio * 150 + 20), tips = th.tips ? Math.round(r.ratio * 30) * 500 : 0;
    profile.followers += fans; persist();
    await say('', `The crowd goes wild! ${fans} people followed your TokTok.${tips ? ` They threw ${rp(tips)} in tips!` : ''}`);
    if (tips) addMoney(tips);
    await dedicate('saman', r, 'Tari Saman');
  } else if (th.game === 'fishing') {
    const r = await miniGame('fishing', { hours: 0.5 });
    if (r.quit) return;
    if (!r.fish) { await say('', 'It got away… The fish is laughing at you somewhere.'); return; }
    if (r.fish === 'a shiny golden fish' && !state.gift) {
      await say('', 'A SHINY GOLDEN FISH! People say it brings luck in love.');
      const i = await choose([`Sell it (${rp(r.money)})`, 'Keep it as a gift for her'], true);
      if (i === 1) { state.gift = 'a shiny golden fish'; updateHud(); toast('🎁 Give it to a girl for ♥ +1'); return; }
    } else await say('', `You caught ${r.fish}! You sell it at the night market.`);
    addMoney(r.money);
  } else if (th.game === 'basketball') {
    const r = await miniGame('basketball', { hours: 0.5 });
    if (r.quit) return;
    profile.followers += r.score * 10; persist();
    await dedicate('basketball', r, 'three-pointer streak');
  }
}

/* ---- the phone: TokTok ---- */
async function filmStunt() {
  const r = await miniGame('stunt', { hours: 0.5, intro: `@${profile.name.toLowerCase().replace(/\s+/g, '')} is about to go viral. Maybe.` });
  if (r.quit) return;
  const views = Math.round((300 + profile.followers * 0.6) * (0.25 + r.ratio * 2) * (0.7 + Math.random() * 0.6));
  const gain = Math.round(views * (0.04 + r.ratio * 0.14));
  profile.followers += gain; profile.videos++; persist();
  updateWallet();
  await say('', `Posted on TokTok! ${fmt(views)} views and ${fmt(gain)} new followers.`);
  if (gain >= 20) { await say('', `TokTok sends you a creator bonus.`); addMoney(gain * 25); }
  await dedicate('stunt', r, 'stunt video');
}
async function openPhone() {
  if (!state.started || state.ended || state.busy) return;
  state.busy = true;
  stage.right = null;
  await say('', `📱 TokTok · @${profile.name.toLowerCase().replace(/\s+/g, '')} · ${fmt(profile.followers)} followers · ${profile.videos} videos · ${rp(profile.money)} in your wallet`);
  const i = await choose(['🎬 Film a stunt (30 min)', '📊 My records', '❌ Close'], true);
  closeDialog();
  if (i === 0) { if (isFinal()) await say('', 'Not now — she’s waiting on the hotel balcony!'); else await filmStunt(); }
  if (i === 1) openAccount();
  closeDialog();
  updateWallet();
  if (!state.ended) state.busy = false;
}
/* ---- laptops in the houses ---- */
async function useLaptop(owner) {
  const me = state.me.name;
  if (owner !== me) {
    await say('', `${owner}’s laptop. The password hint says: “${{ Hamzah: 'bakso', Qai: 'zzz', Aboi: 'haha', Ghanim: 'it is NOT password123' }[owner] || 'my favourite food'}”. Better not.`);
    return;
  }
  await say('', `💻 Your laptop. The wallpaper is the squad at the beach. ${rp(profile.money)} in your account.`);
  const i = await choose(['💼 Freelance work (1 hour)', '🎬 Film a stunt for TokTok', '📊 My records', '❌ Close'], true);
  closeDialog();
  if (i === 0) {
    if (isFinal()) { await say('', 'Not tonight. She’s waiting!'); return; }
    const r = await miniGame('typing', { hours: 1 });
    if (r.quit) return;
    profile.shifts++;
    await say('', `The client is happy! ${r.score} captions done.`);
    addMoney(r.money);
  } else if (i === 1) {
    if (isFinal()) { await say('', 'Not tonight. She’s waiting!'); return; }
    await filmStunt();
  } else if (i === 2) openAccount();
}

/* ================================================ pets */
const PETS = {
  pipo: { name: 'Pipo', kind: 'spider', icon: '🕷️', price: 25000, col: '#3a5aa8', desc: 'a fluffy blue jumping spider with huge shiny eyes', hello: 'Pipo waves one tiny leg at you.' },
  pipi: { name: 'Pipi', kind: 'spider', icon: '🕷️', price: 25000, col: '#ff7aa8', desc: 'a tiny pink jumping spider, Pipo’s little sister', hello: 'Pipi does a little jump of joy.' },
  mochi: { name: 'Mochi', kind: 'cat', icon: '🐱', price: 60000, col: '#f4e2c8', desc: 'a round, fluffy cream cat who loves naps', hello: 'Mochi purrs and headbutts your leg.' },
  kentang: { name: 'Kentang', kind: 'chicken', icon: '🐔', price: 20000, col: '#ffffff', desc: 'a very brave chicken. Probably the bravest in Bintang', hello: 'Kentang clucks like a war cry.' },
  boba: { name: 'Boba', kind: 'turtle', icon: '🐢', price: 35000, col: '#4f8a46', desc: 'a slow, wise little turtle', hello: 'Boba blinks. Very slowly.' },
};
const PET_LOVE = { spider: ['sekar', 'nayla', 'renata', 'kirana'], cat: ['ana', 'alya', 'putri', 'nadia', 'rania', 'thisa'], chicken: ['thisa', 'rania', 'kirana', 'renata'], turtle: ['alya', 'nayla', 'sekar', 'renata', 'ana'] };
const PET_LINE = {
  spider: (n) => `Is that a jumping spider?! Look at its little eyes! Hi, ${n}! …Okay, you have good taste in pets.`,
  cat: (n) => `A CAT! Can I hold ${n}? …I’m never giving ${n} back. Just so you know.`,
  chicken: (n) => `You walk around town with a chicken? …${n} is honestly the coolest one in the squad.`,
  turtle: (n) => `A little turtle! ${n} is so calm. You must be a patient person, huh?`,
};
async function petShop(id) {
  const P = PETS[id];
  if (profile.pets.includes(id)) {
    if (profile.pet === id) { profile.pet = null; await say('', `${P.name} curls up for a rest here at the pet shop. Pick ${P.name} up any time.`); }
    else { profile.pet = id; await say('', `${P.name} jumps onto your shoulder! ${P.hello}`); }
    persist(); updateWallet();
    return;
  }
  await say('', `${P.icon} ${P.name}: ${P.desc}. ${rp(P.price)}.`);
  const i = await choose([`Adopt ${P.name} (${rp(P.price)})`, 'Not now'], true);
  if (i !== 0) return;
  if (profile.money < P.price) { await say('', `You only have ${rp(profile.money)}. Work a shift at Kopi Senja, go fishing at the lake, or freelance on your laptop at home.`); return; }
  addMoney(-P.price);
  profile.pets.push(id); profile.pet = id; persist(); updateWallet();
  await say('', `${P.name} is yours! ${P.hello} ${P.name} will follow you everywhere now.`);
  addSoul('kindness');
}
async function petReaction(c) {
  const P = PETS[profile.pet];
  const loves = PET_LOVE[P.kind].includes(c.id) || c.id === 'mira';
  if (c.id === 'mira') { await say(c.name, `${P.name}! I already know ${P.name}’s name. And birthday. Hehe. ♡`, 'happy', 'heart'); return; }
  if (loves) {
    await say(c.name, PET_LINE[P.kind](P.name), 'happy', 'heart');
    toast(`${P.icon} ${c.name} loves ${P.name}! ♥ +1`);
    closeDialog();
    await addAff(c, 1);
  } else if (P.kind === 'spider') await say(c.name, `AAAH! Is that a SPIDER on your shoulder?! …It has a NAME? ${P.name}?! Keep it away from me!`, 'surprised', 'shock');
  else await say(c.name, `Oh, a ${P.kind}! Hi, ${P.name}.`, 'happy');
}
function petActs() {
  const P = profile.pet && PETS[profile.pet];
  if (!P) return [];
  return [{
    spider: { label: `Send ${P.name} in 🕷️`, conf: 9, mercy: 8, trait: 'bravery', text: `* ${P.name} hops onto his shoulder. He SCREAMS. He is very, very scared of spiders.`, reply: 'GET IT OFF! GET IT OFF!' },
    cat: { label: `${P.name}: purr 🐱`, mercy: 26, trait: 'kindness', text: `* ${P.name} rubs against his leg and purrs. His bully face is melting.`, reply: '…okay that’s actually cute.' },
    chicken: { label: `${P.name}: charge! 🐔`, conf: 7, mercy: 6, trait: 'bravery', text: `* ${P.name} chases him in circles, flapping and clucking.`, reply: 'WHY IS THERE A CHICKEN?!' },
    turtle: { label: `${P.name}: stare 🐢`, mercy: 18, trait: 'patience', text: `* ${P.name} looks up at him very, very slowly. He feels judged.`, reply: '…stop looking at me like that.' },
  }[P.kind]];
}
/** a pet drawn on the screen at X, Y (its feet), k = scale */
function drawPetAt(kind, col, X, Y, k, t, moving, face = 1) {
  ctx.save();
  ctx.translate(X, Y);
  ctx.scale(k * face, k);
  ctx.fillStyle = 'rgba(30,20,40,0.2)'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  const step = moving ? Math.sin(t * 16) : 0, bob = moving ? Math.abs(Math.sin(t * 10)) * 2 : Math.sin(t * 2) * 0.6;
  if (kind === 'spider') {
    ctx.strokeStyle = '#2a2030'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const a = (i - 1.5) * 0.45, w = (i % 2 ? step : -step) * 3;
      ctx.beginPath(); ctx.moveTo(s * 4, -12 - bob); ctx.quadraticCurveTo(s * 14, -22 - bob + i * 3 + w, s * (16 + i * 2), -2 + i * 0.5);
      ctx.stroke(); void a;
    }
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-7, -12 - bob, 10, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = darker(col, 0.75); ctx.beginPath(); ctx.arc(5, -14 - bob, 7.5, 0, Math.PI * 2); ctx.fill();
    for (const ex of [3, 9]) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex, -15 - bob, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 1, -16 - bob, 1, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ff9fc2'; ctx.beginPath(); ctx.arc(-7, -15 - bob, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'cat') {
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -10); ctx.quadraticCurveTo(-22, -16 + step * 3, -18, -26); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-2, -9 - bob, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -18 - bob, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -23 - bob); ctx.lineTo(6, -31 - bob); ctx.lineTo(10, -25 - bob); ctx.moveTo(11, -25 - bob); ctx.lineTo(16, -31 - bob); ctx.lineTo(17, -22 - bob); ctx.fill();
    ctx.fillStyle = '#2a2030'; ctx.beginPath(); ctx.arc(8, -19 - bob, 1.4, 0, Math.PI * 2); ctx.arc(13, -19 - bob, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9fc2'; ctx.beginPath(); ctx.arc(11, -16 - bob, 1.2, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'chicken') {
    ctx.strokeStyle = '#ff9a2a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-3 + step * 2, 0); ctx.moveTo(3, -4); ctx.lineTo(4 - step * 2, 0); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -13 - bob, 10, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -24 - bob, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8304f'; ctx.beginPath(); ctx.arc(6, -31 - bob, 3, 0, Math.PI * 2); ctx.arc(9, -30 - bob, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb02a'; ctx.beginPath(); ctx.moveTo(12, -25 - bob); ctx.lineTo(17, -23 - bob); ctx.lineTo(12, -21 - bob); ctx.fill();
    ctx.fillStyle = '#2a2030'; ctx.beginPath(); ctx.arc(9, -25 - bob, 1.3, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'turtle') {
    ctx.fillStyle = '#a8c870'; for (const [lx, ly] of [[-9, -2], [7, -2]]) { ctx.beginPath(); ctx.arc(lx + step, ly, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.arc(15, -7 - bob, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -8 - bob, 13, 9, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = darker(col, 0.7); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -8 - bob); ctx.lineTo(-3, -15 - bob); ctx.lineTo(3, -15 - bob); ctx.lineTo(6, -8 - bob); ctx.stroke();
    ctx.fillStyle = '#2a2030'; ctx.beginPath(); ctx.arc(17, -8 - bob, 1.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
/** your pet follows a few steps behind you */
const petFollow = { on: false, x: 0, y: 0, room: null, face: 1, moving: false, trail: [] };
function updatePet(dt) {
  if (!profile.pet || !state.me || !state.started) { petFollow.on = false; petFollow.trail.length = 0; return; }
  petFollow.trail.push({ x: state.x - 30 * state.face, y: state.y + 8, room: state.room || null });
  if (petFollow.trail.length > 16) petFollow.trail.shift();
  const p = petFollow.trail[0];
  if (!petFollow.on || petFollow.room !== p.room) { Object.assign(petFollow, { x: p.x, y: p.y, room: p.room }); petFollow.on = true; }
  petFollow.moving = Math.hypot(p.x - petFollow.x, p.y - petFollow.y) > 0.8;
  if (Math.abs(p.x - petFollow.x) > 0.6) petFollow.face = p.x > petFollow.x ? 1 : -1;
  petFollow.x += (p.x - petFollow.x) * Math.min(1, dt * 8);
  petFollow.y += (p.y - petFollow.y) * Math.min(1, dt * 8);
}

/* ================================================ multiplayer (peer to peer) */
const others = new Map(); // peer id -> { name, who, x, y, tx, ty, room, face, moving, running, phase, chat, chatT }
let myChat = null;
const net = new Net(onNet, (s) => { $('mp-status').textContent = s; if (state.started) toast(`🌐 ${s}`); updateNetLine(); });
function onNet(msg, from) {
  if (msg.t === 'bye') { const o = others.get(from); others.delete(from); if (o?.name) toast(`🌐 ${o.name} left`); updateNetLine(); return; }
  let o = others.get(from);
  if (!o) { o = { x: 0, y: 0, tx: 0, ty: 0, phase: 0, fresh: true }; others.set(from, o); }
  if (msg.t === 'hello' || msg.t === 'pos') {
    if (msg.name) { if (!o.name) toast(`🌐 ${String(msg.name).slice(0, 16)} is here!`); o.name = String(msg.name).slice(0, 16); }
    if (FRIENDS.some((f) => f.name === msg.who)) o.who = msg.who;
  }
  if (msg.t === 'pos') {
    Object.assign(o, { tx: +msg.x || 0, ty: +msg.y || 0, room: msg.room || null, face: msg.face === -1 ? -1 : 1, moving: !!msg.moving, running: !!msg.running });
    if (o.fresh) { o.x = o.tx; o.y = o.ty; o.fresh = false; }
  }
  if (msg.t === 'chat') { o.chat = String(msg.text || '').slice(0, 80); o.chatT = 6; }
  if (msg.t === 'hello' && net.host) net.send({ t: 'hello', name: profile.name, who: state.me?.name });
  updateNetLine();
}
function updateNetLine() {
  const el = $('netline');
  if (!el) return;
  el.hidden = !net.online;
  el.textContent = net.online ? `🌐 Room ${net.code} · ${others.size + 1} online · T to chat` : '';
  $('chat-btn').hidden = !net.online || !state.started;
}
let netTimer = 0;
function netTick(dt) {
  for (const o of others.values()) {
    o.x += (o.tx - o.x) * Math.min(1, dt * 10); o.y += (o.ty - o.y) * Math.min(1, dt * 10);
    if (o.moving) o.phase += dt * (o.running ? 15 : 11);
    if (o.chatT > 0) o.chatT -= dt;
  }
  if (myChat && (myChat.t -= dt) <= 0) myChat = null;
  if (!net.online || !state.me || !state.started) return;
  netTimer -= dt;
  if (netTimer > 0) return;
  netTimer = 0.1;
  net.send({ t: 'pos', name: profile.name, who: state.me.name, x: Math.round(state.x), y: Math.round(state.y), room: state.room || null, face: state.face, moving: state.moving, running: !!(keys.has('shift') || hold.run) });
}
function openChat() {
  if (!net.online || !state.started) return;
  const box = $('chatbox');
  box.hidden = false;
  $('chat-in').value = '';
  $('chat-in').focus();
  keys.clear();
}
$('chatbox').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('chat-in').value.trim().slice(0, 80);
  $('chatbox').hidden = true;
  $('chat-in').blur();
  if (!text) return;
  net.send({ t: 'chat', text });
  myChat = { text, t: 6 };
});
$('chat-in').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { $('chatbox').hidden = true; $('chat-in').blur(); } });
$('chat-btn').addEventListener('click', openChat);
$('phone-btn').addEventListener('click', openPhone);
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || !state.started || state.ended) return;
  const k = e.key.toLowerCase();
  if (k === 't' && net.online && !state.busy) { e.preventDefault(); openChat(); }
  if (k === 'p' && !state.busy) { e.preventDefault(); openPhone(); }
});
/** a little speech bubble over someone, in world coordinates */
function chatBubble(x, y, text) {
  const k = Math.max(S, 0.8);
  ctx.font = `700 ${12 * k}px ${FONT}`;
  const w = Math.min(ctx.measureText(text).width, 260 * k) + 18 * k, bx = sx(x), by = sy(y - 112);
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.roundRect(bx - w / 2, by - 24 * k, w, 24 * k, 10 * k); ctx.fill();
  ctx.fillStyle = '#2a2050'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, bx, by - 12 * k, 260 * k);
}

/* ================================================ the title-screen panels */
function recordsHtml(r) {
  const best = Object.entries(r.best || {}).map(([k, v]) => `${MINIGAME_NAMES[k] || k}: ${v}`).join(' · ') || '—';
  return `<ul class="rec">
    <li><b>${r.games}</b> games played</li>
    <li><b>${r.impressed.length}</b> girls impressed ${r.impressed.length ? `(${r.impressed.join(', ')})` : ''}</li>
    <li><b>${r.bakso}</b> bakso endings · <b>${r.yandere}</b> yandere endings</li>
    <li><b>${r.bullyWins}</b> bullies beaten</li>
    <li>💰 <b>${rp(r.money)}</b> · earned ${rp(r.earned)} in ${r.shifts} shifts</li>
    <li>👥 <b>${fmt(r.followers)}</b> TokTok followers · ${r.videos} videos</li>
    <li>🐾 ${r.pets.length ? r.pets.map((p) => `${PETS[p].icon} ${PETS[p].name}`).join(' ') : 'no pets yet'}</li>
    <li>🏆 best: ${best}</li></ul>`;
}
async function refreshAccount() {
  const inside = !profile.guest;
  $('acct-out').hidden = inside;
  $('acct-in').hidden = !inside;
  $('who-line').textContent = inside ? `👤 Signed in as ${profile.name}` : '👤 Playing as a guest (progress is not saved)';
  if (inside) {
    $('acct-who').textContent = profile.name;
    $('acct-records').innerHTML = recordsHtml(profile);
    const save = await loadGame(profile.name).catch(() => null);
    $('acct-continue').hidden = !save || state.started;
    $('acct-continue').textContent = save ? `▶ Continue: ${save.me}, ${DAYS[save.day]}` : '';
    const all = (await allRecords().catch(() => [])).sort((a, b) => b.impressed.length - a.impressed.length || b.followers - a.followers).slice(0, 10);
    $('acct-board').innerHTML = all.map((r) => `<li${r.name === profile.name ? ' class="me"' : ''}><b>${r.name.replace(/[<>&]/g, '')}</b> · ${r.impressed.length} impressed · ${fmt(r.followers)} followers · ${rp(r.money)}</li>`).join('');
  }
  updateWallet();
}
function openAccount() { $('acct').hidden = false; refreshAccount(); }
$('acct-open').addEventListener('click', openAccount);
$('acct-close').addEventListener('click', () => { $('acct').hidden = true; });
async function doSign(create) {
  const name = $('acct-name').value, pass = $('acct-pass').value;
  $('acct-msg').textContent = '';
  try {
    profile = create ? await signUp(name, pass) : await signIn(name, pass);
    lastUser(profile.name);
    $('acct-pass').value = '';
    refreshAccount();
  } catch (e) { $('acct-msg').textContent = e.message; }
}
$('acct-signin').addEventListener('click', () => doSign(false));
$('acct-create').addEventListener('click', () => doSign(true));
$('acct-pass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doSign(false); });
$('acct-signout').addEventListener('click', () => { profile = { ...newRecords('Guest'), guest: true }; lastUser(null); refreshAccount(); });
$('acct-continue').addEventListener('click', async () => { const d = await loadGame(profile.name).catch(() => null); if (d) resumeGame(d); });
$('acct-name').value = lastUser() || '';

$('mp-open').addEventListener('click', () => { $('mp').hidden = false; });
$('mp-close').addEventListener('click', () => { $('mp').hidden = true; });
$('mp-host').addEventListener('click', async () => {
  $('mp-status').textContent = 'Opening a room…';
  try { const code = await net.hostRoom(); $('mp-code').value = code; $('mp-leave').hidden = false; updateNetLine(); }
  catch (e) { $('mp-status').textContent = `Could not host: ${e.message}`; }
});
$('mp-join').addEventListener('click', async () => {
  $('mp-status').textContent = 'Connecting…';
  try { await net.joinRoom($('mp-code').value); net.send({ t: 'hello', name: profile.name, who: state.me?.name }); $('mp-leave').hidden = false; updateNetLine(); }
  catch (e) { $('mp-status').textContent = `Could not join: ${e.message}`; }
});
$('mp-leave').addEventListener('click', () => { net.leave(); others.clear(); $('mp-leave').hidden = true; $('mp-status').textContent = 'You left the room.'; updateNetLine(); });

/* ================================================ place names on the big map */
const MAP_LABELS = [
  ['SMA Bintang', 760, 430], ['Courtyard', 760, 740], ['Behind the school', 760, 160], ['Masjid', 1730, 190], ['Squad houses', 2560, 220], ['Basketball', 3580, 160],
  ['Kopi Senja', 1710, 760], ['Game Center', 2040, 740], ['Toko Buku', 2340, 780], ['Grand Bintang Hotel', 2820, 600], ['Balcony ♥', 3185, 790],
  ['Train station', 3530, 760], ['Bintang Mall', 4050, 720], ['Cinema', 4670, 720], ['Karaoke', 5110, 760], ['Toko 24 Jam', 5470, 790], ['Pet shop', 5755, 790],
  ['More houses', 4600, 200], ['Bukit Senja', 6760, 300], ['Football field', 750, 1400], ['Riverside park', 2060, 1330], ['Night market', 3070, 1290],
  ['Fun fair', 5100, 1160], ['Lake & camp', 6650, 1520], ['River', 1000, 1780], ['Beach', 2000, 2200], ['Pier', 6540, 2650], ['Lighthouse', 7005, 2120], ['The sea', 3800, 2850],
];
function drawMapLabels(x0, y0, k) {
  ctx.font = `800 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [name, x, y] of MAP_LABELS) {
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,10,40,0.85)'; ctx.strokeText(name, x0 + x * k, y0 + y * k);
    ctx.fillStyle = '#ffffff'; ctx.fillText(name, x0 + x * k, y0 + y * k);
  }
}
/** the place you need to go, for the goal arrow */
function goalName() {
  if (state.missing) return placeNow().where;
  if (isFinal() && topCrush()) return 'the hotel balcony';
  return '';
}

/* ================================================== drawing the town */
function grassTufts(x0, y0, x1, y1, col) {
  ctx.fillStyle = col;
  const a = Math.max(x0, Math.floor(camX / 48) * 48), b = Math.min(x1, camX + viewW() + 48);
  const c0 = Math.max(y0, Math.floor(camY / 48) * 48), d = Math.min(y1, camY + viewH() + 48);
  for (let x = a; x < b; x += 48) for (let y = c0; y < d; y += 48) {
    const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    if (h % 3) continue;
    const ox = (h >> 4) % 40, oy = (h >> 10) % 40;
    ctx.fillRect(sx(x + ox), sy(y + oy), 3 * S, 7 * S); ctx.fillRect(sx(x + ox + 5), sy(y + oy + 2), 3 * S, 5 * S);
  }
}
function drawGround(q, t) {
  const grass = mix('#8fd06e', '#7aa860', q);
  ctx.fillStyle = grass; ctx.fillRect(0, 0, W, H);
  grassTufts(0, 0, MAP_W, SEA_Y, mix('#76b85a', '#668f50', q));
  // campus paths
  R(52, 42, 1396, 258, mix('#d8d0c0', '#c8b8a8', q)); // behind the school: concrete
  R(700, 560, 120, 330, mix('#e8dcc8', '#d8c0a8', q)); // front path
  R(1180, 600, 200, 290, mix('#e8dcc8', '#d8c0a8', q)); // path to the gate
  R(52, 300, 168, 300, mix('#e0d6c4', '#d0bea8', q)); R(1300, 300, 148, 300, mix('#e0d6c4', '#d0bea8', q)); // round the sides
  // flower beds in the courtyard
  for (const [fx2, fy] of [[260, 640], [900, 640], [260, 820], [900, 820]]) {
    RR(fx2, fy, 160, 40, 10, mix('#7a5a3a', '#6a4a3a', q));
    for (let k = 0; k < 7; k++) C(fx2 + 14 + k * 22, fy + 20, 7, ['#ff7aa8', '#ffd95f', '#ffffff', '#c8a0ff'][k % 4]);
  }
  // football field
  R(80, 1110, 1340, 570, mix('#6cbf5a', '#5a9a50', q));
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4 * S;
  ctx.strokeRect(sx(110), sy(1140), 1280 * S, 510 * S);
  ctx.beginPath(); ctx.moveTo(sx(750), sy(1140)); ctx.lineTo(sx(750), sy(1650)); ctx.stroke();
  ctx.beginPath(); ctx.arc(sx(750), sy(1395), 70 * S, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(sx(110), sy(1300), 120 * S, 190 * S); ctx.strokeRect(sx(1270), sy(1300), 120 * S, 190 * S);
  // park paths
  ctx.strokeStyle = mix('#e8dcc8', '#d8c0a8', q); ctx.lineWidth = 34 * S; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx(1520), sy(1080)); ctx.quadraticCurveTo(sx(2050), sy(1350), sx(2060), sy(1720)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx(2050), sy(1400)); ctx.quadraticCurveTo(sx(2350), sy(1450), sx(2600), sy(1300)); ctx.stroke();
  // night market square
  R(2650, 1080, 850, 640, mix('#d6c8b4', '#c4ae9c', q));
  R(3500, 1080, 900, 640, mix('#cfc8c0', '#bfb0a8', q));
  ctx.strokeStyle = mix('#e8dcc8', '#d8c0a8', q); ctx.beginPath(); ctx.moveTo(sx(3660), sy(1080)); ctx.lineTo(sx(3660), sy(1720)); ctx.stroke();
  // the main road and pavements
  R(0, 890, MAP_W, 30, mix('#e9ddd2', '#e2c3b0', q));
  R(0, ROAD_Y1, MAP_W, 30, mix('#e9ddd2', '#e2c3b0', q));
  R(0, ROAD_Y0, MAP_W, ROAD_Y1 - ROAD_Y0, mix('#5c5d6e', '#4a3f5a', q));
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let x = Math.floor(camX / 120) * 120; x < camX + viewW() + 120; x += 120) ctx.fillRect(sx(x), sy(978), 60 * S, 5 * S);
  for (const cx of [1280, 2620, 3660]) for (let k = 0; k < 6; k++) R(cx - 50, ROAD_Y0 + 6 + k * 19, 100, 10, 'rgba(255,255,255,0.85)');
  // the neighbourhood: a quiet street behind the shops, and paths up to it
  const pave = mix('#e0d6c4', '#d0bea8', q);
  R(1460, 330, 1760, 50, pave); R(1470, 380, 90, 520, pave); R(2462, 380, 96, 520, pave);
  R(3740, 330, 2160, 50, pave); R(CROSSING[0], 520, CROSSING[1] - CROSSING[0], 380, pave);
  // the basketball court
  R(3240, 60, 680, 250, mix('#e07a4a', '#b8604a', q));
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3 * S;
  ctx.strokeRect(sx(3260), sy(80), 640 * S, 210 * S); ctx.beginPath(); ctx.moveTo(sx(3580), sy(80)); ctx.lineTo(sx(3580), sy(290)); ctx.stroke();
  ctx.beginPath(); ctx.arc(sx(3580), sy(185), 40 * S, 0, Math.PI * 2); ctx.stroke();
  // Bukit Senja, the hill: rings of grass getting lighter towards the top
  for (const [k, col] of [mix('#7ac05a', '#6a9a50', q), mix('#88cc66', '#76a85a', q), mix('#98d872', '#80b060', q), mix('#aae280', '#8ab868', q)].entries()) RR(5960 + k * 120, 60 + k * 70, 1560 - k * 240, 820 - k * 150, 200 - k * 30, col);
  ctx.strokeStyle = mix('#e8dcc8', '#d8c0a8', q); ctx.lineWidth = 30 * S; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx(6150), sy(900)); ctx.quadraticCurveTo(sx(6100), sy(640), sx(6500), sy(620)); ctx.quadraticCurveTo(sx(7100), sy(600), sx(6900), sy(450)); ctx.quadraticCurveTo(sx(6760), sy(400), sx(6760), sy(340)); ctx.stroke();
  RR(6680, 250, 160, 90, 20, mix('#d8c8a8', '#c8b098', q));
  // the fun fair: colourful paving
  R(4420, 1080, 1470, 630, mix('#f0d8e8', '#d8b8c8', q));
  for (let x = 4420; x < 5890; x += 60) for (let y = 1080; y < 1710; y += 60) if (((x + y) / 60) % 2) R(x, y, 60, 60, mix('#e8c8e0', '#cca8bc', q));
  // the railway behind the station, with a level crossing
  R(3200, 400, RAIL_X1 - 3200, 120, mix('#a8a098', '#8a7a78', q));
  for (let x = 3200; x < RAIL_X1; x += 26) R(x, 420, 10, 80, '#6a4a3a');
  R(3200, 432, RAIL_X1 - 3200, 6, '#8a90a0'); R(3200, 482, RAIL_X1 - 3200, 6, '#8a90a0');
  R(RAIL_X1 - 10, 410, 20, 100, '#e8504f');
  R(CROSSING[0], 400, CROSSING[1] - CROSSING[0], 120, '#3a3a48');
  for (let y = 404; y < 520; y += 20) R(CROSSING[0], y, CROSSING[1] - CROSSING[0], 8, '#ffd21a');
  // the river and its bridges
  const wave = Math.sin(t * 1.5) * 3;
  R(0, RIVER_Y0, RIVER_END, RIVER_Y1 - RIVER_Y0, mix('#5fb0e0', '#8a70b8', q));
  RR(LAKE.x - 20, LAKE.y - 20, LAKE.w + 40, LAKE.h + 40, 140, mix('#d8c89a', '#c8b08a', q));
  RR(LAKE.x, LAKE.y, LAKE.w, LAKE.h, 120, mix('#4fa8d8', '#7a68b0', q));
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  for (let k = 0; k < 18; k++) ctx.fillRect(sx(LAKE.x + 80 + ((k * 263) % (LAKE.w - 160)) + Math.sin(t + k) * 8), sy(LAKE.y + 60 + ((k * 97) % (LAKE.h - 80))), 30 * S, 3 * S);
  R(DOCK.x, DOCK.y - 20, DOCK.w, DOCK.h + 20, '#a8784a'); for (let y = DOCK.y - 20; y < DOCK.y + DOCK.h; y += 18) R(DOCK.x, y, DOCK.w, 3, '#8a5a3a');
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = Math.floor(camX / 90) * 90; x < camX + viewW() + 90; x += 90) ctx.fillRect(sx(x + wave * 4), sy(RIVER_Y0 + 30 + ((x / 90) % 3) * 25), 36 * S, 4 * S);
  for (const [a, b] of BRIDGES) { R(a, RIVER_Y0 - 10, b - a, RIVER_Y1 - RIVER_Y0 + 20, '#a8784a'); for (let x = a; x < b; x += 20) R(x, RIVER_Y0 - 10, 3, RIVER_Y1 - RIVER_Y0 + 20, '#8a5a3a'); R(a, RIVER_Y0 - 10, 8, RIVER_Y1 - RIVER_Y0 + 20, '#6a4228'); R(b - 8, RIVER_Y0 - 10, 8, RIVER_Y1 - RIVER_Y0 + 20, '#6a4228'); }
  // the beach and the sea
  R(0, RIVER_Y1, MAP_W, SEA_Y - RIVER_Y1, mix('#f4e2b0', '#e8c49a', q));
  R(0, SEA_Y - 40, MAP_W, 40, mix('#e8cf96', '#d8b088', q));
  const sea = ctx.createLinearGradient(0, sy(SEA_Y), 0, sy(MAP_H));
  sea.addColorStop(0, mix('#5fc8e0', '#c87aa0', q)); sea.addColorStop(1, mix('#2a78c0', '#5a3a8a', q));
  ctx.fillStyle = sea; ctx.fillRect(sx(0), sy(SEA_Y), MAP_W * S, (MAP_H - SEA_Y) * S);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4 * S;
  ctx.beginPath();
  for (let x = Math.floor(camX / 40) * 40 - 40; x < camX + viewW() + 40; x += 40) ctx.lineTo(sx(x), sy(SEA_Y + 6 + Math.sin(t * 2 + x * 0.05) * 5));
  ctx.stroke();
  // the pier, out over the sea
  R(PIER.x, PIER.y, PIER.w, PIER.h, '#a8784a'); for (let y = PIER.y; y < PIER.y + PIER.h; y += 18) R(PIER.x, y, PIER.w, 3, '#8a5a3a');
  R(PIER.x - 6, PIER.y, 6, PIER.h, '#6a4228'); R(PIER.x + PIER.w, PIER.y, 6, PIER.h, '#6a4228');
  // the balcony terrace
  R(3090, 690, 190, 200, '#b8885a');
  for (let y = 690; y < 890; y += 22) R(3090, y, 190, 2, '#9a6a44');
}

/** a building from the front, Stardew-style: roof on top, front wall below */
function drawBuilding(b, q, n, t) {
  if (!onScreen(b.x, b.y, b.w, b.h)) return;
  const roofH = b.h - b.face;
  // shadow
  ctx.fillStyle = 'rgba(30,20,40,0.18)'; ctx.fillRect(sx(b.x + 10), sy(b.y + 14), b.w * S, b.h * S);
  // roof
  R(b.x - 8, b.y - 8, b.w + 16, roofH + 16, darker(b.roof, 0.85));
  R(b.x, b.y, b.w, roofH, b.roof);
  for (let y = b.y + 18; y < b.y + roofH; y += 22) R(b.x, y, b.w, 3, darker(b.roof, 0.8));
  R(b.x, b.y + roofH - 10, b.w, 10, darker(b.roof, 0.7));
  if (b.id === 'school') { R(b.x + b.w / 2 - 40, b.y + 30, 80, 70, '#e8eef7'); C(b.x + b.w / 2, b.y + 64, 26, '#ffffff'); ctx.strokeStyle = '#2a2a38'; ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.moveTo(sx(b.x + b.w / 2), sy(b.y + 64)); ctx.lineTo(sx(b.x + b.w / 2), sy(b.y + 46)); ctx.moveTo(sx(b.x + b.w / 2), sy(b.y + 64)); ctx.lineTo(sx(b.x + b.w / 2 + 12), sy(b.y + 64)); ctx.stroke(); }
  // front wall
  const fy = b.y + roofH;
  R(b.x, fy, b.w, b.face, b.wall);
  R(b.x, fy + b.face - 10, b.w, 10, darker(b.wall, 0.82));
  // windows
  const lit = n > 0 || b.neon;
  const winCol = lit ? `rgba(255,${b.neon ? 160 : 214},${b.neon ? 210 : 140},${0.65 + 0.35 * Math.max(n, b.neon ? 0.6 : 0)})` : mix('#9fd0ff', '#ffc89a', q);
  const rows = b.tall ? 2 : 1;
  for (let rI = 0; rI < rows; rI++) for (let x = b.x + 24; x < b.x + b.w - 50; x += 70) {
    if (Math.abs(x + 20 - b.door) < 60) continue;
    R(x, fy + 16 + rI * 60, 42, 40, '#ffffff'); R(x + 3, fy + 19 + rI * 60, 36, 34, winCol);
  }
  // door and sign
  if (!b.open) { R(b.door - 26, fy + b.face - 74, 52, 64, '#5a3a2a'); R(b.door - 21, fy + b.face - 69, 42, 59, n > 0 ? 'rgba(255,214,140,0.95)' : mix('#c8a878', '#b8906a', q)); }
  else { R(b.door - 60, fy + b.face - 80, 120, 70, '#2a2a38'); }
  if (b.awning) for (let k = 0; k < 6; k++) R(b.door - 60 + k * 20, fy + b.face - 92, 20, 14, k % 2 ? '#ffffff' : b.awning);
  RR(b.x + b.w / 2 - Math.min(b.w * 0.4, 130), fy - 2 - (b.tall ? 0 : 0), Math.min(b.w * 0.8, 260), 28, 8, b.signCol);
  text(b.sign, b.x + b.w / 2, fy + 12, b.tall ? 15 : b.small ? 10 : 13, '#ffffff');
  if (b.dome) {
    C(b.x + b.w / 2, b.y + 60, 62, mix('#3a9a7a', '#2a7060', q)); C(b.x + b.w / 2 - 14, b.y + 44, 18, 'rgba(255,255,255,0.25)');
    R(b.x + b.w / 2 - 3, b.y - 20, 6, 22, '#d8a020'); C(b.x + b.w / 2, b.y - 24, 6, '#d8a020');
    R(b.x + b.w - 30, b.y - 60, 24, b.h - b.face + 60, '#f4f0e6'); C(b.x + b.w - 18, b.y - 62, 14, mix('#3a9a7a', '#2a7060', q));
  }
  if (n > 0.15) glow(b.door, fy + b.face, 110, 0.3 * n);
  if (b.neon) glow(b.x + b.w / 2, fy + 12, 160, 0.18 + 0.08 * Math.sin(t * 3), '255,95,150');
}
function drawTree(x, y, q, t, sakura) {
  if (!onScreen(x - 80, y - 170, 160, 190)) return;
  ctx.fillStyle = 'rgba(30,20,40,0.18)'; ctx.beginPath(); ctx.ellipse(sx(x), sy(y), 52 * S, 16 * S, 0, 0, Math.PI * 2); ctx.fill();
  R(x - 9, y - 70, 18, 72, '#6a4a3a');
  const sway = Math.sin(t * 0.8 + x) * 2;
  // see-through leaves when someone is standing behind the tree
  const behind = !state.room && state.y < y && state.y > y - 190 && Math.abs(state.x - x) < 80;
  ctx.globalAlpha = behind ? 0.45 : 1;
  const cols = sakura ? [mix('#ea8ab2', '#e07aa6', q), mix('#ffc6db', '#ffb8d2', q), mix('#fff0f5', '#ffe4ef', q)] : [mix('#4f9a46', '#3f7040', q), mix('#68b85a', '#4f8a4a', q), mix('#8fd06e', '#6aa060', q)];
  for (const [k, col] of cols.entries()) for (const [dx, dy, r] of [[-34, -96, 40], [30, -100, 40], [0, -128, 46], [-6, -80, 38]]) C(x + dx * (1 - k * 0.18) + sway, y + dy - k * 6, r * (1 - k * 0.28), col);
  ctx.globalAlpha = 1;
}
function drawPalm(x, y, q, t) {
  if (!onScreen(x - 80, y - 170, 160, 190)) return;
  ctx.fillStyle = 'rgba(30,20,40,0.15)'; ctx.beginPath(); ctx.ellipse(sx(x), sy(y), 40 * S, 12 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 12 * S; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx(x), sy(y)); ctx.quadraticCurveTo(sx(x + 20), sy(y - 70), sx(x + 8), sy(y - 140)); ctx.stroke();
  const s = Math.sin(t + x) * 0.08;
  ctx.fillStyle = mix('#3f9a46', '#3a6a40', q);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + s; ctx.beginPath(); ctx.ellipse(sx(x + 8 + Math.cos(a) * 34), sy(y - 140 + Math.sin(a) * 16), 38 * S, 10 * S, a, 0, Math.PI * 2); ctx.fill(); }
}
function drawStall(s, q, n, t) {
  if (!onScreen(s.x - 20, s.y - 60, 160, 140)) return;
  R(s.x + 6, s.y + 20, 98, 40, '#8a5a3a');
  R(s.x, s.y - 30, 110, 50, s.col);
  for (let k = 0; k < 5; k++) R(s.x + k * 22, s.y + 14, 22, 10, k % 2 ? '#ffffff' : s.col);
  text(s.name, s.x + 55, s.y - 6, 10, '#ffffff');
  if (afterSchool() && n + lateness() > 0.3) glow(s.x + 55, s.y + 30, 90, 0.25);
}
function drawBits(q, n, t) {
  // things on the ground that are not sorted by depth: benches, bus stop, telescope, goals
  R(1475, 860, 70, 10, '#3a5aa8'); R(1478, 870, 6, 40, '#5a6070'); R(1536, 870, 6, 40, '#5a6070'); text('BUS', 1510, 850, 10, '#3a5aa8');
  R(560, 790, 90, 14, '#a86a44'); // courtyard bench
  RR(560, 640, 120, 56, 8, '#a8304f'); for (let k2 = 0; k2 < 6; k2++) R(566 + k2 * 19, 644, 12, 6, ['#e8504f', '#ffd21a', '#4f8a46'][k2 % 3]); text('SAMAN', 620, 672, 11, '#ffd98a');
  R(1780, 1400, 90, 14, '#a86a44'); // park bench
  R(6830, 290, 6, 40, '#4a4458'); R(6818, 290, 30, 10, '#e8eef7'); // Nayla's telescope, up on the hill
  R(6700, 300, 100, 14, '#a86a44'); // the lookout bench
  RR(6620, 230, 70, 26, 6, '#6a4228'); text('BUKIT SENJA', 6655, 243, 8, '#ffffff');
  // basketball hoops
  for (const hx of [3270, 3890]) { R(hx - 3, 160, 6, 50, '#5a6070'); R(hx - 20, 150, 40, 16, '#ffffff'); C(hx, 172, 10, 'rgba(255,90,40,0.8)'); }
  // the campfire by the lake
  C(6820, 1180, 22, '#6a4a3a'); for (let k = 0; k < 3; k++) C(6820 + Math.sin(t * 9 + k) * 4, 1172 - k * 6, 11 - k * 3, ['#ff6a2a', '#ffb02a', '#ffe08a'][k]);
  // fun fair flags
  for (let x = 4440; x < 5880; x += 30) C(x, 1095, 6, ['#ff5f96', '#ffcf3f', '#5fc8d8', '#4f8a46'][(x / 30) % 4 | 0]);
  RR(4420, 1060, 260, 34, 10, '#ff5f96'); text('TAMAN BINTANG ★ FUN FAIR', 4550, 1077, 11, '#ffffff');
  R(80, 1340, 20, 110, '#ffffff'); R(1400, 1340, 20, 110, '#ffffff'); // goals
  // the lifeguard tower and a surfboard on the beach
  R(2980, 2140, 80, 60, '#e8504f'); R(2985, 2200, 6, 60, '#8a6a4a'); R(3049, 2200, 6, 60, '#8a6a4a');
  RR(3170, 2210, 22, 90, 11, '#f0d090');
  // string lights over the night market
  for (const y of [1145, 1395]) for (let x = 2690; x < 3450; x += 26) {
    const on = n + lateness() * 0.6;
    C(x, y + Math.sin(x * 0.07) * 4, 4, `rgba(255,${200 + ((x / 26) % 3) * 20},150,${0.5 + on * 0.5})`);
  }
  // fairy lights on the balcony
  for (let x = 3095; x < 3280; x += 16) C(x, 700 + Math.sin(x) * 3, 3.5, `rgba(255,220,160,${0.5 + n * 0.5 * (0.6 + 0.4 * Math.sin(t * 3 + x))})`);
  text('♥ BALCONY ♥', 3185, 720, 10, '#ffffff');
  // street lamps
  for (const x of LAMPS) { R(x - 3, 850, 6, 50, '#3a3448'); C(x, 846, 8, n > 0.1 ? `rgba(255,230,160,${0.6 + n * 0.4})` : '#d8d0c8'); if (n > 0.1) glow(x, 870, 160, 0.4 * n); }
  // the roof stairs
  R(1300, 380, 36, 150, '#9aa0b0'); for (let y = 390; y < 530; y += 14) R(1300, y, 36, 4, '#7a8090');
  text('ROOF', 1318, 372, 10, '#5a6a7a');
}

/* ---- the big things at the fun fair, the lake and the beach ---- */
function drawFerris(q, n, t) {
  const { x, y, r } = FERRIS;
  if (!onScreen(x - r - 40, y - r - 40, r * 2 + 80, r * 2 + 260)) return;
  ctx.fillStyle = 'rgba(30,20,40,0.18)'; ctx.beginPath(); ctx.ellipse(sx(x), sy(y + 180), 110 * S, 22 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8eef7'; ctx.lineWidth = 8 * S;
  ctx.beginPath(); ctx.moveTo(sx(x - 80), sy(y + 180)); ctx.lineTo(sx(x), sy(y)); ctx.lineTo(sx(x + 80), sy(y + 180)); ctx.stroke();
  ctx.lineWidth = 5 * S; ctx.strokeStyle = mix('#ff7aa8', '#ff9fc2', n);
  ctx.beginPath(); ctx.arc(sx(x), sy(y), r * S, 0, Math.PI * 2); ctx.stroke();
  const a0 = t * 0.25;
  ctx.lineWidth = 2 * S; ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  for (let k = 0; k < 10; k++) { const a = a0 + (k / 10) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(sx(x), sy(y)); ctx.lineTo(sx(x + Math.cos(a) * r), sy(y + Math.sin(a) * r)); ctx.stroke(); }
  for (let k = 0; k < 10; k++) {
    const a = a0 + (k / 10) * Math.PI * 2, cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r;
    RR(cx - 16, cy, 32, 26, 6, ['#ff5f96', '#ffcf3f', '#5fc8d8', '#4f8a46', '#8a5ab0'][k % 5]);
    R(cx - 10, cy + 4, 20, 9, n > 0.2 ? 'rgba(255,230,170,0.95)' : 'rgba(220,240,255,0.9)');
    if (n > 0.2) C(cx, cy - 2, 3, '#ffe9a8');
  }
  C(x, y, 16, '#ffffff'); C(x, y, 8, '#ff5f96');
}
function drawCarousel(q, n, t) {
  if (!onScreen(4560, 1300, 290, 230)) return;
  ctx.fillStyle = 'rgba(30,20,40,0.18)'; ctx.beginPath(); ctx.ellipse(sx(4700), sy(1490), 110 * S, 24 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9e8'; ctx.beginPath(); ctx.ellipse(sx(4700), sy(1470), 100 * S, 32 * S, 0, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 6; k++) { const a = t * 0.8 + k; const hx = 4700 + Math.cos(a) * 75, hy = 1460 + Math.sin(a) * 20; R(hx - 2, hy - 60, 4, 60, '#d8a020'); RR(hx - 14, hy - 36, 28, 16, 6, ['#ffffff', '#ff9fc2', '#9fe0ff'][k % 3]); }
  ctx.fillStyle = '#ff5f96'; ctx.beginPath(); ctx.moveTo(sx(4590), sy(1400)); ctx.lineTo(sx(4700), sy(1330)); ctx.lineTo(sx(4810), sy(1400)); ctx.fill();
  for (let k = 0; k < 8; k++) R(4590 + k * 28, 1398, 14, 10, k % 2 ? '#ffffff' : '#ffcf3f');
}
function drawLighthouse(q, n, t) {
  if (!onScreen(6940, 1700, 140, 340)) return;
  ctx.fillStyle = 'rgba(30,20,40,0.18)'; ctx.beginPath(); ctx.ellipse(sx(7005), sy(2030), 60 * S, 16 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(sx(6965), sy(2030)); ctx.lineTo(sx(6985), sy(1820)); ctx.lineTo(sx(7025), sy(1820)); ctx.lineTo(sx(7045), sy(2030)); ctx.fill();
  for (const y of [1870, 1950]) { ctx.fillStyle = '#e8504f'; ctx.fillRect(sx(6975), sy(y), 60 * S, 26 * S); }
  R(6980, 1790, 50, 32, n > 0.1 ? '#fff3b0' : '#c8e0f0'); R(6975, 1786, 60, 6, '#3a3448'); R(6985, 1770, 40, 18, '#e8504f');
}
function drawTent(q) {
  if (!onScreen(6860, 1060, 170, 140)) return;
  ctx.fillStyle = 'rgba(30,20,40,0.18)'; ctx.fillRect(sx(6880), sy(1170), 130 * S, 14 * S);
  ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.moveTo(sx(6880), sy(1180)); ctx.lineTo(sx(6945), sy(1080)); ctx.lineTo(sx(7010), sy(1180)); ctx.fill();
  ctx.fillStyle = '#3a2a20'; ctx.beginPath(); ctx.moveTo(sx(6930), sy(1180)); ctx.lineTo(sx(6945), sy(1130)); ctx.lineTo(sx(6960), sy(1180)); ctx.fill();
}

/* ---- the minimap (press M to make it big) ---- */
let bigMap = false;
let mapCache = null;
function miniMapImage() {
  if (mapCache) return mapCache;
  const k = 0.05, c = document.createElement('canvas');
  c.width = MAP_W * k; c.height = MAP_H * k;
  const m = c.getContext('2d');
  const box = (x, y, w, h, col) => { m.fillStyle = col; m.fillRect(x * k, y * k, w * k, h * k); };
  box(0, 0, MAP_W, MAP_H, '#8fd06e');
  box(40, 30, 1420, 860, '#a8dc88');
  box(5960, 60, 1560, 820, '#aae280');
  box(4420, 1080, 1470, 630, '#f0d8e8'); box(2650, 1080, 850, 640, '#d6c8b4'); box(80, 1110, 1340, 570, '#6cbf5a');
  box(0, ROAD_Y0, MAP_W, ROAD_Y1 - ROAD_Y0, '#5c5d6e');
  box(3200, 400, RAIL_X1 - 3200, 120, '#8a7a78');
  box(0, RIVER_Y0, RIVER_END, RIVER_Y1 - RIVER_Y0, '#5fb0e0'); box(LAKE.x, LAKE.y, LAKE.w, LAKE.h, '#4fa8d8');
  box(0, RIVER_Y1, MAP_W, SEA_Y - RIVER_Y1, '#f4e2b0'); box(0, SEA_Y, MAP_W, MAP_H - SEA_Y, '#3a90d0');
  box(PIER.x, PIER.y, PIER.w, PIER.h, '#a8784a');
  for (const [a, b] of BRIDGES) box(a, RIVER_Y0, b - a, RIVER_Y1 - RIVER_Y0, '#a8784a');
  for (const b of BUILDINGS) box(b.x, b.y, b.w, b.h, b.roof);
  m.strokeStyle = '#ff7aa8'; m.lineWidth = 2; m.beginPath(); m.arc(FERRIS.x * k, FERRIS.y * k, FERRIS.r * k, 0, Math.PI * 2); m.stroke();
  return (mapCache = c);
}
function drawMinimap() {
  if (state.room || !state.started) return;
  const img = miniMapImage();
  const w = bigMap ? Math.min(W - 32, 760) : Math.min(220, W * 0.34), h = (w * MAP_H) / MAP_W;
  const x0 = bigMap ? (W - w) / 2 : W - w - 16, y0 = bigMap ? Math.max(90, (H - h) / 2 - 40) : 112;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(20,10,40,0.6)'; ctx.beginPath(); ctx.roundRect(x0 - 5, y0 - 5, w + 10, h + 10, 10); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.drawImage(img, x0, y0, w, h);
  const k = w / MAP_W;
  // the girls who have time for you
  for (const c of Object.values(CRUSHES)) { const p = crushPos(c); if (p.room !== '-' && state.met.has(c.id) && (state.missing === c.id || sceneReady(c)) && c.id !== 'mira') { const b = p.room ? BUILDINGS.find((x) => x.room === p.room) : null; const px = b ? b.door : p.room === 'roof' ? ROOF_STAIRS.x : p.x, py = b ? b.y + b.h : p.room === 'roof' ? ROOF_STAIRS.y : p.y; ctx.fillStyle = '#ff5f96'; ctx.beginPath(); ctx.arc(x0 + px * k, y0 + py * k, bigMap ? 5 : 3, 0, Math.PI * 2); ctx.fill(); } }
  const g = goalPoint();
  if (g) { ctx.fillStyle = '#ff2a3a'; ctx.beginPath(); ctx.arc(x0 + g.x * k, y0 + g.y * k, 5 + Math.sin(performance.now() / 150) * 1.5, 0, Math.PI * 2); ctx.fill(); }
  if (bigMap) drawMapLabels(x0, y0, k);
  for (const o of others.values()) if (!o.room) { ctx.fillStyle = '#5fd8ff'; ctx.beginPath(); ctx.arc(x0 + o.x * k, y0 + o.y * k, bigMap ? 5 : 3, 0, Math.PI * 2); ctx.fill(); }
  // you
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#3a5aa8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x0 + state.x * k, y0 + state.y * k, bigMap ? 6 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // the view
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
  ctx.strokeRect(x0 + camX * k, y0 + camY * k, viewW() * k, viewH() * k);
  ctx.font = `800 ${bigMap ? 13 : 10}px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  ctx.fillText(bigMap ? 'tap a place to take an ojek there (+30 min) · M to close' : 'M · map', x0 + w, y0 + h + 6);
  ctx.restore();
}
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm' && state.started && !state.ended && e.target.tagName !== 'INPUT') bigMap = !bigMap; });
canvas.addEventListener('pointerdown', (e) => {
  // tap the minimap to make it big (and again to close it)
  if (!state.started || state.room) return;
  const w = bigMap ? Math.min(W - 32, 760) : Math.min(220, W * 0.34), h = (w * MAP_H) / MAP_W;
  const x0 = bigMap ? (W - w) / 2 : W - w - 16, y0 = bigMap ? Math.max(90, (H - h) / 2 - 40) : 112;
  if (!(e.clientX > x0 && e.clientX < x0 + w && e.clientY > y0 && e.clientY < y0 + h)) return;
  e.stopImmediatePropagation();
  if (!bigMap) { bigMap = true; return; }
  // on the big map: take an ojek (a motorbike taxi) to where you tapped
  if (state.busy || state.ended) return;
  const tx = ((e.clientX - x0) / w) * MAP_W, ty = ((e.clientY - y0) / h) * MAP_H;
  let best = null;
  for (let r = 0; r < 600 && !best; r += 20) for (let a = 0; a < Math.PI * 2 && !best; a += 0.5) { const px = tx + Math.cos(a) * r, py = ty + Math.sin(a) * r; if (!blocked(px, py)) best = [px, py]; }
  bigMap = false;
  if (!best || Math.hypot(best[0] - state.x, best[1] - state.y) < 200) return;
  [state.x, state.y] = best;
  state.clock = Math.min(DAY_END - 0.05, state.clock + 0.5);
  snapCamera();
  toast(`🛵 You took an ojek to ${zoneAt(state.x, state.y)} (+30 min)`);
  updateHud();
}, true);

/* ---- the train, now and then ---- */
let trainX = -2000;
function drawTrain(dt) {
  trainX += dt * 520;
  if (trainX > MAP_W + 2400) trainX = -2600 - Math.random() * 3000;
  if (!onScreen(trainX, 410, 1300, 100)) return;
  for (let k = 0; k < 4; k++) { const x = trainX + k * 330; RR(x, 418, 310, 70, 12, k ? '#e8eef7' : '#e8504f'); R(x, 438, 310, 8, '#3a5aa8'); for (let w = 0; w < 6; w++) R(x + 20 + w * 48, 454, 30, 20, 'rgba(120,160,220,0.9)'); }
}

/* ---- cars ---- */
const cars = [];
let nextCar = 2;
function drawCar(x, y, col, dir) {
  ctx.save();
  ctx.translate(sx(x), sy(y));
  ctx.scale(S * dir, S);
  ctx.fillStyle = 'rgba(30,20,40,0.25)'; ctx.fillRect(-46, -12, 96, 40);
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-50, -22, 100, 44, 10); ctx.fill();
  ctx.fillStyle = darker(col, 0.8); ctx.beginPath(); ctx.roundRect(-22, -18, 44, 36, 6); ctx.fill();
  ctx.fillStyle = 'rgba(200,230,255,0.95)'; ctx.fillRect(18, -16, 10, 32); ctx.fillRect(-28, -14, 6, 28);
  ctx.fillStyle = '#ffeaa0'; ctx.fillRect(46, -18, 5, 8); ctx.fillRect(46, 10, 5, 8);
  ctx.restore();
}
function updateCars(dt, draw) {
  nextCar -= dt;
  if (nextCar <= 0 && !road) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    cars.push({ x: dir > 0 ? camX - 300 : camX + viewW() + 300, y: dir > 0 ? 1010 : 950, dir, speed: 260 + Math.random() * 180, col: ['#e8504f', '#3a5aa8', '#ffcf3f', '#e8eef7', '#4f8a46'][Math.floor(Math.random() * 5)] });
    nextCar = 1.5 + Math.random() * 3;
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    c.x += c.dir * c.speed * dt;
    if (c.x < camX - 700 || c.x > camX + viewW() + 700) { cars.splice(i, 1); continue; }
    if (draw) drawCar(c.x, c.y, c.col, c.dir);
  }
}

/* ---- inside the rooms ---- */
function roomWall(r, col, trim) {
  R(0, 0, r.w, WALL_H, col);
  R(0, WALL_H - 14, r.w, 14, trim);
  R(-24, -40, 24, r.h + 80, '#2a2030'); R(r.w, -40, 24, r.h + 80, '#2a2030'); R(-24, -40, r.w + 48, 40, '#2a2030'); R(-24, r.h, r.w + 48, 40, '#2a2030');
}
function floor(r, col, line, step = 60) {
  R(0, WALL_H, r.w, r.h - WALL_H, col);
  ctx.fillStyle = line;
  for (let x = 0; x < r.w; x += step) ctx.fillRect(sx(x), sy(WALL_H), 2 * S, (r.h - WALL_H) * S);
}
function exitMat(r) {
  R(r.door - 50, r.h - 16, 100, 16, '#8a3a3a');
  text('EXIT ▼', r.door, r.h - 8, 9, '#ffffff');
}
function furniture(list, col, top) { for (const [x, y, w, h] of list) { R(x, y + 8, w, h, 'rgba(30,20,40,0.18)'); R(x, y, w, h, col); if (top) R(x, y, w, 8, top); } }
function drawRoom(r, q, n, t) {
  ctx.fillStyle = '#140f1e'; ctx.fillRect(0, 0, W, H);
  const id = state.room;
  if (id === 'school') {
    floor(r, '#c99a6a', '#b8895a');
    roomWall(r, '#f5ecd8', '#d8ccb8');
    // classroom
    R(40, 18, 340, 84, '#2f5a46'); R(36, 98, 348, 6, '#a8865a');
    const left = DAYS.length - state.day;
    text(left > 1 ? `${left} days until college!` : 'PROM TONIGHT!', 210, 48, 17, '#f4f1e6');
    text('PACT: impress a girl before college', 210, 76, 11, '#ffd98a', 700);
    R(400, 22, 90, 70, '#ffffff'); R(404, 26, 82, 62, mix('#9fd0ff', '#ffc89a', q));
    furniture([[210, 160, 140, 40]], '#8a6a4a', '#a8865a');
    furniture(ROOMS.school.solids.slice(4, 13), '#c99a6a', '#e0b880');
    text('12-A', 470, 140, 12, '#8a7a6a');
    // hallway
    for (let k = 0; k < 9; k++) R(540 + k * 38, 22, 34, 90, k % 2 ? '#5a8ad8' : '#6a9ae6');
    R(560, 140, 140, 70, '#c99a6a'); R(566, 146, 128, 58, '#f6e6c6'); text('PROM', 630, 166, 14, '#e8417a'); text('Sun · Grand Bintang', 630, 188, 9, '#3a2a50', 700);
    // library
    furniture(ROOMS.school.solids.slice(13, 17), '#8a5a3a', null);
    for (const [x, y] of [[940, 170], [1170, 170], [940, 300], [1170, 300]]) for (let k = 0; k < 15; k++) R(x + 6 + k * 12, y + 6, 9, 26, ['#e8504f', '#3a5aa8', '#ffcf3f', '#4f8a46', '#7a5bb5'][k % 5]);
    furniture([ROOMS.school.solids[17]], '#a8784a', '#c99a6a');
    text('Quiet please', 1150, 60, 14, '#8a6a4a', 700);
    // canteen
    furniture([ROOMS.school.solids[18]], '#c4814e', '#e9b88a');
    for (const px of [1520, 1620, 1720, 1820]) C(px, 160, 16, '#9aa0b0');
    R(1500, 16, 300, 92, '#3a3040'); text('MENU · Bakso 10k · Mie ayam 12k · Es teh 3k', 1650, 50, 10, '#ffffff', 700); text('Cheese bakso NEW!', 1650, 80, 11, '#ff9fc2', 700);
    furniture(ROOMS.school.solids.slice(19), '#e8dcc8', '#ffffff');
    furniture(ROOMS.school.solids.slice(0, 3), '#e6eef7', '#d8ccb8');
  } else if (id === 'roof') {
    R(0, WALL_H, r.w, r.h - WALL_H, '#c9c2bc');
    for (let x = 0; x < r.w; x += 80) R(x, WALL_H, 2, r.h, '#b8b0aa');
    R(0, 0, r.w, WALL_H, mix('#8fc8ff', '#ff9a8a', q)); // sky beyond the fence
    for (let x = 0; x < r.w; x += 16) R(x, WALL_H - 60, 3, 60, '#7a8a9a');
    R(0, WALL_H - 62, r.w, 5, '#5a6a7a');
    R(-24, 0, 24, r.h, '#2a2030'); R(r.w, 0, 24, r.h, '#2a2030'); R(-24, r.h, r.w + 48, 40, '#2a2030');
    furniture([ROOMS.roof.solids[0]], '#a8b8c8', '#c8d8e8'); text('WATER', 725, 175, 12, '#5a6a7a');
    furniture([ROOMS.roof.solids[1]], '#a86a44', '#c48a5a');
    R(326, 250, 6, 40, '#4a4458'); R(310, 246, 40, 10, '#e8eef7');
    R(r.door - 50, r.h - 16, 100, 16, '#6a6a7a'); text('STAIRS ▼', r.door, r.h - 8, 9, '#ffffff');
    return;
  } else if (id === 'cafe') {
    floor(r, '#a8754a', '#94653e');
    roomWall(r, '#f2e2c8', '#8a5a3a');
    R(160, 16, 300, 90, '#2e3a32'); text('MENU', 310, 36, 15, '#ffd98a'); text('Kopi susu 18k · Iced Milo 15k', 310, 64, 10, '#ffffff', 700); text('Matcha latte 20k', 310, 86, 10, '#ffffff', 700);
    for (const wx of [540, 680]) { R(wx, 20, 110, 80, '#ffffff'); R(wx + 4, 24, 102, 72, mix('#9fd0ff', '#ffc89a', q)); }
    furniture([ROOMS.cafe.solids[0]], '#6a4228', '#c99a6a');
    R(180, 150, 60, 36, '#9aa0b0');
    for (const [k, col] of ['#ff9fc2', '#ffd98a', '#9fe0ff'].entries()) C(330 + k * 40, 186, 10, col);
    for (const s of ROOMS.cafe.solids.slice(1)) { C(s[0] + 40, s[1] + 35, 40, 'rgba(30,20,40,0.15)'); C(s[0] + 40, s[1] + 30, 38, '#c99a6a'); C(s[0] + 40, s[1] + 30, 10, '#ffffff'); }
    for (const px of [140, 380, 620]) glow(px, 200, 160, 0.25);
    text('Kopi Senja ☕', 410, 134, 12, '#6a4228');
  } else if (id === 'games') {
    floor(r, '#3a2e5a', '#33284f', 90);
    roomWall(r, '#2a1e4a', '#ff5f96');
    text('★ GAME CENTER ★', r.w / 2, 40, 18, '#ff9fc2');
    furniture([ROOMS.games.solids[0]], '#ff9fc2', '#ffc0d8');
    R(70, 150, 120, 70, 'rgba(220,240,255,0.55)'); for (let k = 0; k < 6; k++) C(85 + k * 18, 205, 8, ['#ffd95f', '#9fe0ff', '#ffffff'][k % 3]);
    text('CLAW', 130, 248, 11, '#ffffff');
    for (const [k, s] of ROOMS.games.solids.slice(1).entries()) { furniture([s], ['#3a5aa8', '#e8504f', '#4f8a46', '#7a5bb5', '#ff8a3a'][k], null); ctx.fillStyle = `hsl(${(t * 60 + k * 70) % 360},80%,62%)`; ctx.fillRect(sx(s[0] + 10), sy(s[1] + 10), 52 * S, 34 * S); }
    glow(r.w / 2, 300, 380, 0.12, '255,95,150');
  } else if (id === 'books') {
    floor(r, '#c99a6a', '#b8895a');
    roomWall(r, '#e8eef7', '#3a6ab0');
    text('Toko Buku', r.w / 2, 40, 18, '#3a6ab0');
    furniture(ROOMS.books.solids.slice(0, 4), '#8a5a3a', null);
    for (const [x, y] of ROOMS.books.solids.slice(0, 4)) for (let k = 0; k < 21; k++) R(x + 6 + k * 12, y + 6, 9, 26, ['#e8504f', '#3a5aa8', '#ffcf3f', '#4f8a46', '#7a5bb5'][(k + y) % 5]);
    text('POETRY ♥', 190, 140, 11, '#3a6ab0'); text('MANGA', 530, 140, 11, '#3a6ab0');
    furniture([ROOMS.books.solids[4]], '#c4814e', '#e09a64');
    R(560, 20, 120, 80, '#ffffff'); R(564, 24, 112, 72, mix('#9fd0ff', '#ffc89a', q));
  } else if (id === 'hotel') {
    floor(r, '#7a2a3a', '#6a2232', 100);
    roomWall(r, '#f3e6cf', '#c9a24a');
    furniture([ROOMS.hotel.solids[0]], '#5a2a3a', '#c9a24a');
    R(330, 16, 60, 230, '#b8304f'); R(790, 16, 60, 230, '#b8304f');
    RR(420, 24, 340, 50, 8, '#ff5f96'); text(state.day === LAST_DAY ? 'PROM NIGHT ♥ TONIGHT' : 'PROM NIGHT ♥ SUNDAY', 590, 50, 15, '#ffffff');
    furniture([ROOMS.hotel.solids[1]], '#141018', null); for (let k = 0; k < 12; k++) R(100 + k * 13, 284, 11, 14, '#ffffff');
    for (const s of ROOMS.hotel.solids.slice(2)) { C(s[0] + 45, s[1] + 40, 46, 'rgba(30,20,40,0.2)'); C(s[0] + 45, s[1] + 34, 44, '#ffffff'); C(s[0] + 45, s[1] + 34, 10, '#ff7aa8'); }
    for (const cx of [300, 880]) { glow(cx, 330, 260, 0.35); C(cx, 330, 16, '#fff3c8'); }
  } else if (id === 'mall') {
    floor(r, '#ddd5e6', '#cbc2d6', 90);
    roomWall(r, '#f0eaf6', '#ff5f96');
    for (const [nm, col, x0, w] of [['Crepes', '#ff9fc2', 60, 240], ['Photo Booth', '#5fd8ff', 340, 220], ['Fashion', '#c8a0ff', 600, 300]]) { R(x0, 20, w, 170, '#ffffff'); R(x0, 20, w, 30, col); text(nm, x0 + w / 2, 35, 12, '#3a2a50'); R(x0 + 20, 70, w - 40, 110, darker(col, 0.95)); }
    furniture([ROOMS.mall.solids[0]], '#b8b0c8', '#d8d0e8'); text('▲', 680, 330, 16, '#ffffff');
    RR(780, 260, 160, 140, 10, '#3a2050'); text('OPEN MIC ♪', 860, 280, 11, '#ffd98a');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,180,0.12)'; ctx.beginPath(); ctx.moveTo(sx(840), sy(WALL_H)); ctx.lineTo(sx(880), sy(WALL_H)); ctx.lineTo(sx(940), sy(400)); ctx.lineTo(sx(780), sy(400)); ctx.fill(); ctx.restore();
    text('BINTANG MALL', 330, 210, 13, '#ff5f96');
  } else if (id && id.startsWith('house-')) {
    const h = r.house, mine = h.who === state.me?.name;
    floor(r, '#c99a6a', '#b8895a', 50);
    roomWall(r, h.wall, h.roof);
    R(40, 30, 120, 70, '#ffffff'); R(44, 34, 112, 62, mix('#9fd0ff', '#ffc89a', q)); // window
    R(600, 30, 120, 70, '#ffffff'); R(604, 34, 112, 62, mix('#9fd0ff', '#ffc89a', q));
    RR(200, 26, 340, 44, 10, h.roof); text(mine ? 'HOME SWEET HOME ♥' : `${h.who}’s house`, 370, 48, 14, '#ffffff');
    // the rug
    RR(160, 380, 440, 110, 30, 'rgba(255,122,168,0.35)');
    const [bed, sofa, tv, kitchen, table, thing] = r.solids;
    furniture([bed], '#ffffff', h.roof); R(bed[0] + 10, bed[1] + 10, 50, 30, '#ffe8f0'); R(bed[0], bed[1] + 50, bed[2], bed[3] - 50, h.roof);
    furniture([sofa], h.roof, darker(h.roof, 0.8)); R(sofa[0] + 10, sofa[1] + 10, 50, 26, darker(h.roof, 1.15));
    furniture([tv], '#2a2a38', null); ctx.fillStyle = `hsl(${(t * 40) % 360},55%,62%)`; ctx.fillRect(sx(tv[0] + 8), sy(tv[1] + 4), (tv[2] - 16) * S, (tv[3] - 10) * S);
    furniture([kitchen], '#e8e0d0', '#ffffff'); C(kitchen[0] + 40, kitchen[1] + 20, 14, '#3a3a48'); C(kitchen[0] + 90, kitchen[1] + 20, 14, '#3a3a48');
    if (Math.floor(t * 2) % 2) C(kitchen[0] + 40, kitchen[1] + 6, 6, 'rgba(255,255,255,0.6)');
    furniture([table], '#a8784a', '#c99a6a'); C(table[0] + 30, table[1] + 30, 10, '#ffffff');
    R(table[0] + 70, table[1] + 6, 56, 34, '#3a3a48'); R(table[0] + 74, table[1] + 10, 48, 26, `hsl(${200 + Math.sin(t) * 20},70%,62%)`); R(table[0] + 64, table[1] + 40, 68, 8, '#5a5a6a'); // the laptop
    furniture([thing], darker(h.wall, 0.85), null);
    ctx.font = `${44 * S}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(h.icon, sx(thing[0] + thing[2] / 2), sy(thing[1] + thing[3] / 2));
    // a photo of the squad on the wall
    R(470, 74, 60, 36, '#ffffff'); R(474, 78, 52, 28, '#ffc6db');
    if (n > 0) glow(380, 300, 340, 0.25 * n);
  } else if (id === 'pets') {
    floor(r, '#f6e6d8', '#ead6c4', 60);
    roomWall(r, '#fff0f8', '#ff9fc2');
    text('PET SHOP 🐾 · adopt a friend', r.w / 2, 40, 16, '#e8417a');
    for (const [k, [x, y, w, h]] of ROOMS.pets.solids.entries()) {
      const id = Object.keys(PETS)[k], P = PETS[id];
      R(x, y + 8, w, h, 'rgba(30,20,40,0.15)'); R(x, y, w, h, '#ffffff'); R(x + 4, y + 4, w - 8, h - 8, '#e8f6ff');
      if (profile.pet !== id) drawPetAt(P.kind, P.col, sx(x + w / 2), sy(y + h - 12), S * 1.3, t + k, false, 1);
      ctx.strokeStyle = '#c8c8d8'; ctx.lineWidth = 1.5 * S; for (let gx = x + 10; gx < x + w; gx += 12) { ctx.beginPath(); ctx.moveTo(sx(gx), sy(y)); ctx.lineTo(sx(gx), sy(y + h)); ctx.stroke(); }
      if (profile.pets.includes(id)) text('♥ yours', x + w / 2, y - 8, 10, '#e8417a');
    }
  } else if (id === 'cinema') {
    floor(r, '#3a1a2a', '#321624', 90);
    roomWall(r, '#1a1420', '#a8303a');
    const sg = ctx.createLinearGradient(0, sy(10), 0, sy(110));
    sg.addColorStop(0, '#ffb8d2'); sg.addColorStop(1, '#ffd59a');
    ctx.fillStyle = sg; ctx.fillRect(sx(120), sy(10), 660 * S, 100 * S);
    C(450 + Math.sin(t * 0.7) * 120, 60, 14, '#ffffff'); text('♥', 450 + Math.cos(t) * 60, 50, 22, '#ff5f96');
    text('NOW SHOWING · “Your Name Is Bakso”', 450, 98, 10, '#6a2a3a');
    for (const s2 of ROOMS.cinema.solids.slice(0, 6)) { R(s2[0], s2[1] + 6, s2[2], s2[3], 'rgba(0,0,0,0.3)'); for (let x = s2[0]; x < s2[0] + s2[2]; x += 32) RR(x + 2, s2[1], 28, s2[3], 6, '#b8304f'); }
    furniture([ROOMS.cinema.solids[6]], '#ffcf3f', '#ffffff'); text('POPCORN', 135, 500, 11, '#a8303a');
    glow(450, 60, 380, 0.18, '255,200,220');
  } else if (id === 'karaoke') {
    floor(r, '#2a1440', '#24103a', 80);
    roomWall(r, '#3a1a5a', '#ff5fd8');
    R(200, 16, 360, 92, '#101020'); text('♪ Kau adalah bintangku… ♪', 380, 50, 13, ['#ffffff', '#ff9fc2', '#9fe0ff'][Math.floor(t * 1.5) % 3]); text('score: 98 ★', 380, 86, 10, '#ffcf3f');
    furniture([ROOMS.karaoke.solids[0]], '#e03ab8', '#ff8ad8'); furniture([ROOMS.karaoke.solids[1]], '#6a4228', '#8a5a3a');
    furniture([ROOMS.karaoke.solids[2]], '#3a3a48', '#5a5a6a'); C(650, 170, 18, '#2a2a38'); C(650, 170, 8, '#ff5fd8');
    R(398, 200, 4, 40, '#c8c8d8'); C(400, 196, 7, '#2a2a38');
    for (let k = 0; k < 6; k++) glow(100 + k * 120, 200 + Math.sin(t * 2 + k) * 80, 110, 0.18, ['255,95,216', '95,216,255', '255,216,95'][k % 3]);
  } else if (id === 'mini') {
    floor(r, '#f0f0f0', '#e0e0e0', 50);
    roomWall(r, '#ffffff', '#3a8a5a');
    text('TOKO 24 JAM · open all night', r.w / 2, 40, 15, '#3a8a5a');
    furniture(ROOMS.mini.solids.slice(0, 4), '#c8d0d8', null);
    for (const [x, y] of ROOMS.mini.solids.slice(0, 4)) for (let k = 0; k < 19; k++) R(x + 6 + k * 12, y + 6, 9, 26, ['#e8504f', '#ffcf3f', '#4f8a46', '#3a5aa8', '#ff9fc2'][(k + y) % 5]);
    furniture([ROOMS.mini.solids[4]], '#3a8a5a', '#5aaa7a'); R(540, 405, 50, 24, '#2a2a38');
    R(60, 128, 120, 30, '#cfeaff'); text('ICE CREAM', 120, 143, 9, '#3a5aa8');
  }
  exitMat(r);
}

/* ------------------------------------------ event: a girl steps into the road */
let road = null; // { c, x, y, carX, t, done }
let roadDay = -1;
function maybeStartRoadEvent(dt) {
  if (road || state.room || roadDay === state.day || !afterSchool() || state.day === LAST_DAY || state.busy || state.ended) return;
  if (state.x < 1500 || Math.abs(state.y - 980) > 260) return; // only on the main street in town
  // usually within ten seconds of reaching the street, and for sure by 17:30
  if (Math.random() > dt / 10 && state.clock < 17.5) return;
  const pool = Object.values(CRUSHES).filter((c) => !c.secret && !(here(crushPos(c)) && dist(crushPos(c)) < 400));
  startRoadEvent(pool[Math.floor(Math.random() * pool.length)]);
}
function startRoadEvent(c) {
  roadDay = state.day;
  const x = clamp(state.x + 160 * state.face, 200, MAP_W - 200);
  road = { c, x, y: 955, carX: x + 1100, t: 0, done: false };
  state.busy = true;
  stage.right = null;
  $('save-btn').hidden = false;
  $('save-btn').focus({ preventScroll: true });
  song.chime();
}
function drawRoadEvent(dt, t) {
  if (!road || state.room) return;
  road.t += dt;
  const slow = road.saved ? 0.2 : 1;
  if (!road.done) road.carX -= 380 * dt * slow;
  walker(road.c.name, { x: sx(road.saved ? road.x : road.x), y: sy(road.saved ? WALK_Y : road.y), k: S * CHAR_K, face: 1, look: road.c.look, t, phase: 0, moving: false, seed: 9 });
  drawCar(road.carX, 950, '#e8304f', -1);
  if (!road.saved && !road.done) {
    text('!!', road.x, road.y - 90, 30, '#ff3f5f');
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3 * S;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(sx(road.carX + 60 + k * 20), sy(935 + k * 10)); ctx.lineTo(sx(road.carX + 130 + k * 30), sy(935 + k * 10)); ctx.stroke(); }
  }
  if (!road.done && road.carX - road.x < 70) finishRoad(false);
}
async function finishRoad(saved) {
  if (!road || road.done) return;
  road.done = true;
  road.saved = saved;
  $('save-btn').hidden = true;
  const c = road.c;
  const me = state.me.name;
  if (saved) {
    shock();
    state.x = road.x - 50; state.y = WALK_Y;
    state.face = 1;
    await wait(900);
    if (!state.met.has(c.id)) await introCard(c);
    state.met.add(c.id);
    await say('', `${me} dives into the road and pulls ${c.name} back onto the pavement. The car roars past, inches away.`);
    await say(c.name, `W-what… ${me}? You… you just saved my life?!`, 'surprised', 'shock');
    await say(c.name, '…My heart is beating so fast. I don’t think it’s only because of the car.', 'blush', 'heart');
    state.last = c.id;
    toast(`HERO! ${c.name} ♥ +3`);
    addSoul('bravery', 2);
    song.pickup();
    fx.burst(sx(state.x), sy(state.y - 60), reduced ? 8 : 20);
    closeDialog();
    await addAff(c, 3);
  } else {
    await say('', `SCREEEECH! The car brakes hard and stops just in front of ${c.name}. The driver honks. She jumps back to the pavement, shaking.`);
    await say(c.name, '…That was way too close. I need to stop texting while walking.', 'sad', 'sweat');
    toast('Too slow… she’s okay, but no hero points.');
  }
  closeDialog();
  road = null;
  state.busy = false;
  updateHud();
}
$('save-btn').addEventListener('click', () => finishRoad(true));
window.addEventListener('keydown', (e) => { if (road && !road.done && e.key.toLowerCase() === 'f') { e.preventDefault(); finishRoad(true); } });

/* ------------------------------------------------------ the crazy crush */
// Mira walks in your footsteps, a second behind you. Always.
const mira = { on: false, x: 0, y: 0, room: null, face: 1, trail: [] };
function updateMira(dt) {
  if (state.day < 2 || !state.me || (isFinal() && topCrush()?.id !== 'mira') || state.missing) { mira.on = false; mira.trail.length = 0; return; }
  mira.trail.push({ x: state.x, y: state.y, room: state.room || null });
  if (mira.trail.length > 70) mira.trail.shift();
  const p = mira.trail[0];
  if (mira.trail.length < 70) { if (!mira.on) { mira.on = true; mira.x = p.x; mira.y = p.y + 140; mira.room = p.room; } }
  mira.room = p.room;
  if (mira.room === (state.room || null) && Math.hypot(state.x - mira.x, state.y - mira.y) < 75) { mira.moving = false; return; } // close enough. too close.
  mira.moving = Math.hypot(p.x - mira.x, p.y - mira.y) > 1;
  if (p.x !== mira.x) mira.face = p.x > mira.x ? 1 : -1;
  mira.x += (p.x - mira.x) * Math.min(1, dt * 6);
  mira.y += (p.y - mira.y) * Math.min(1, dt * 6);
  mira.phase = (mira.phase || 0) + dt * 11;
}

async function crazyEnd(c) {
  const me = state.me.name;
  await say('', 'The lights on the balcony flicker. When they come back on, Mira is standing right in front of you.');
  await say(c.name, `I knew you’d choose me, ${me}. I’ve known since… well, since I chose you. ♡`, 'happy', 'heart');
  await say(c.name, 'Look! My phone wallpaper is you. And my lock screen. And my notebook. And my pillowcase.', 'happy', 'sparkle');
  await say(c.name, 'I already enrolled in your college. Same major. Same dorm floor. I bought us matching bags! ♡', 'smug', 'heart');
  await choose(['…Run.', 'Mira, this is a lot.', '(Smile nervously.)']);
  await say(c.name, 'Hehe, you’re so funny! Let’s run together! Forever and ever and ever. ♡', 'happy', 'shock');
  closeDialog();
  recordEnd('yandere', c);
  state.ended = true;
  state.busy = true;
  fade.classList.add('on');
  await wait(1400);
  ['hud', 'skip', 'pad', 'save-btn', 'phone-btn', 'chat-btn'].forEach((id) => { $(id).hidden = true; });
  document.body.classList.remove('talking');
  $('res-kana').textContent = 'ヤンデレ・エンド';
  $('res-title').innerHTML = `${me} <span class="heart">♥</span> Mira…?`;
  $('res-sub').textContent = `${me} impressed a girl before college. Technically, she was impressed before ${me} did anything at all. She’ll be there on the first day of college. And the second. And every day after that. ♡`;
  results(c);
  $('res-list').firstChild.innerHTML = `<b>${me} (you)</b> — Mira was impressed before you even tried`;
  const cg = document.createElement('img');
  cg.src = './art/ending/mira.webp';
  cg.className = 'crazy-cg';
  cg.alt = '';
  $('results').prepend(cg);
  document.body.classList.add('show-results', 'crazy');
  $('results').hidden = false;
  fade.classList.remove('on');
}

/* ------------------------------------------------------- draw: characters */
/**
 * A chibi character seen from the side, facing right (mirrored for left).
 * Origin is between the feet on the ground; o.k is the pixel scale.
 */
function chibi(c, o) {
  const L = o.look;
  c.save();
  c.translate(o.x, o.y);
  c.scale(o.k * o.face, o.k);

  if (!o.portrait) {
    c.fillStyle = 'rgba(40,20,50,0.18)';
    c.beginPath(); c.ellipse(0, 0, 22, 5, 0, 0, Math.PI * 2); c.fill();
  }
  const swing = o.moving ? Math.sin(o.phase) : 0;
  const bob = o.moving ? Math.abs(Math.cos(o.phase)) * 2.5 : Math.sin(o.t * 2 + o.seed) * 0.6;
  const hipY = -30 - bob;

  const leg = (a, col) => {
    const fx2 = Math.sin(a) * 28, fy = hipY + Math.cos(a) * 28;
    c.strokeStyle = L.skirt ? L.skin : col;
    c.lineWidth = L.skirt ? 7 : 10;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, hipY); c.lineTo(fx2, fy); c.stroke();
    c.fillStyle = L.shoe;
    c.beginPath(); c.ellipse(fx2 + 4, fy + 1, 8, 4.5, 0, 0, Math.PI * 2); c.fill();
  };
  const arm = (a, col) => {
    const hx = Math.sin(a) * 22 + 2, hy = -56 - bob + Math.cos(a) * 22;
    c.strokeStyle = col;
    c.lineWidth = 8;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -56 - bob); c.lineTo(hx, hy); c.stroke();
    c.fillStyle = L.skin;
    c.beginPath(); c.arc(hx, hy, 4.5, 0, Math.PI * 2); c.fill();
  };

  leg(-swing * 0.45, darker(L.bottom));
  arm(swing * 0.6, L.topSh);

  const hx = 2, hy = -86 - bob;
  const wind = Math.sin(o.t * 2 + o.seed) * 2 - (o.moving ? 5 : 0);
  // hair that hangs behind the head
  c.fillStyle = L.hair;
  if (L.style === 'bob') {
    c.beginPath(); c.moveTo(hx - 24, hy - 4); c.quadraticCurveTo(hx - 28 + wind, hy + 14, hx - 20 + wind, hy + 20); c.lineTo(hx + 6, hy + 18); c.lineTo(hx + 10, hy + 6); c.fill();
  }
  if (L.style === 'ponytail') {
    c.beginPath(); c.ellipse(hx - 30 + wind, hy + 2, 9, 22, 0.35 + wind * 0.03, 0, Math.PI * 2); c.fill();
  }
  if (L.style === 'long') {
    c.beginPath(); c.moveTo(hx - 24, hy - 4); c.quadraticCurveTo(hx - 30 + wind, hy + 30, hx - 22 + wind * 1.5, hy + 52); c.lineTo(hx + 4, hy + 50); c.lineTo(hx + 10, hy + 6); c.fill();
  }
  if (L.style === 'twintails') {
    for (const dx of [-26, -18]) { c.beginPath(); c.ellipse(hx + dx + wind, hy + 18, 8, 26, 0.2 + wind * 0.02, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = L.ribbon || '#ff5f96';
    c.beginPath(); c.arc(hx - 22, hy - 8, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = L.hair;
  }
  if (L.style === 'braid') {
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(hx - 20 + wind * (i / 6), hy + 4 + i * 9, 7 - i * 0.4, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#ffcf3f';
    c.beginPath(); c.arc(hx - 20 + wind, hy + 54, 3.5, 0, Math.PI * 2); c.fill();
  }

  // body
  c.fillStyle = L.bottom;
  if (L.skirt) {
    c.beginPath(); c.moveTo(-11, -46 - bob); c.lineTo(11, -46 - bob); c.lineTo(17 + swing * 2, hipY + 6); c.lineTo(-17 + swing * 2, hipY + 6); c.fill();
  } else {
    c.fillRect(-10, hipY - 8, 20, 10);
  }
  c.fillStyle = L.top;
  c.beginPath(); c.roundRect(-12, -64 - bob, 24, 26, 7); c.fill();
  c.fillStyle = L.topSh;
  c.beginPath(); c.roundRect(-12, -64 - bob, 9, 26, [7, 0, 0, 7]); c.fill();
  if (L.tie) { c.fillStyle = L.tie; c.beginPath(); c.moveTo(6, -62 - bob); c.lineTo(10, -62 - bob); c.lineTo(9, -50 - bob); c.lineTo(7, -50 - bob); c.fill(); }
  if (L.apron) { c.fillStyle = L.apron; c.beginPath(); c.roundRect(-2, -58 - bob, 13, 30, 3); c.fill(); }
  if (L.camera) {
    c.strokeStyle = '#2a2a38'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-8, -62 - bob); c.lineTo(8, -44 - bob); c.stroke();
    c.fillStyle = '#2a2a38'; c.fillRect(3, -48 - bob, 12, 8);
    c.fillStyle = '#9fd0ff'; c.beginPath(); c.arc(12, -44 - bob, 2.5, 0, Math.PI * 2); c.fill();
  }
  if (L.number) {
    c.fillStyle = '#ffffff';
    c.font = '800 11px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.save(); c.scale(o.face, 1); c.fillText(L.number, 2 * o.face, -50 - bob); c.restore();
  }
  if (L.laptop) {
    c.fillStyle = '#9aa0b0'; c.beginPath(); c.roundRect(-16, -50 - bob, 22, 15, 2); c.fill();
    c.fillStyle = '#7fd8ff'; c.beginPath(); c.arc(-5, -43 - bob, 2, 0, Math.PI * 2); c.fill();
  }
  leg(swing * 0.45, L.bottom);

  // neck + head
  c.fillStyle = L.skin;
  c.fillRect(-3, -68 - bob, 7, 6);
  c.beginPath(); c.arc(hx, hy, 24, 0, Math.PI * 2); c.fill();

  // face
  c.fillStyle = `rgba(255,120,150,${o.blush ? 0.75 : 0.45})`;
  c.beginPath(); c.ellipse(hx + 12, hy + 9, o.blush ? 6 : 4.5, 2.8, 0, 0, Math.PI * 2); c.fill();
  const blink = Math.sin(o.t * 1.3 + o.seed) > 0.985;
  if (blink || L.sleepy) {
    c.strokeStyle = L.eye; c.lineWidth = 2;
    c.beginPath();
    if (L.sleepy && !blink) { c.moveTo(hx + 7, hy + 1); c.lineTo(hx + 15, hy + 1); }
    else c.arc(hx + 11, hy + 1, 3.5, 0.2, Math.PI - 0.2);
    c.stroke();
  } else {
    c.fillStyle = L.eye;
    c.beginPath(); c.ellipse(hx + 11, hy + 1, 3.6, 5.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(hx + 10, hy - 1.5, 1.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(hx + 12.4, hy + 3, 0.8, 0, Math.PI * 2); c.fill();
  }
  c.strokeStyle = L.eye;
  c.lineWidth = 1.6;
  c.beginPath();
  if (o.talking && Math.sin(o.t * 18) > 0) {
    c.fillStyle = '#9a3a4a';
    c.ellipse(hx + 18, hy + 12, 2.2, 2.6, 0, 0, Math.PI * 2);
    c.fill();
  } else {
    c.arc(hx + 17, hy + 10, 2.4, 0.3, Math.PI - 0.6);
    c.stroke();
  }
  if (L.glasses) {
    c.strokeStyle = '#3a3050'; c.lineWidth = 1.6;
    c.beginPath(); c.roundRect(hx + 5, hy - 5, 13, 11, 4); c.moveTo(hx + 5, hy - 1); c.lineTo(hx - 8, hy - 2); c.stroke();
  }

  // hair on top
  c.fillStyle = L.hair;
  c.beginPath();
  if (L.style === 'buzz') {
    c.arc(hx, hy - 2, 25.5, Math.PI * 0.98, Math.PI * 1.98);
    c.lineTo(hx + 22, hy - 8);
    c.lineTo(hx - 24, hy + 2);
    c.fill();
  } else {
    c.moveTo(hx - 25, hy + 8);
    c.arc(hx, hy - 1, 26, Math.PI * 0.96, Math.PI * 1.98);
    const bangs = L.style === 'parted'
      ? [[24, -2], [20, -8], [12, 2], [4, -10], [-6, -12], [-14, 0], [-23, 12]]
      : [[24, 2], [19, -6], [15, 5], [9, -8], [3, 2], [-4, -9], [-12, 3], [-19, -2], [-23, 12]];
    for (const [bx, by] of bangs) c.lineTo(hx + bx, hy + by);
    c.closePath();
    c.fill();
    const w = Math.sin(o.t * 3 + o.seed) * 1.5;
    if (L.style === 'spiky') {
      c.beginPath();
      c.moveTo(hx - 24, hy - 6); c.lineTo(hx - 38 + w, hy - 4); c.lineTo(hx - 25, hy + 8);
      c.moveTo(hx - 20, hy - 16); c.lineTo(hx - 33 + w, hy - 27); c.lineTo(hx - 10, hy - 24);
      c.moveTo(hx - 6, hy - 24); c.lineTo(hx - 6 + w, hy - 40); c.lineTo(hx + 8, hy - 26);
      c.moveTo(hx + 8, hy - 24); c.lineTo(hx + 22 + w, hy - 33); c.lineTo(hx + 20, hy - 16);
      c.fill();
    }
    if (L.style === 'messy') {
      c.beginPath();
      c.moveTo(hx - 14, hy - 22); c.lineTo(hx - 20 + w, hy - 34); c.lineTo(hx - 4, hy - 26);
      c.moveTo(hx + 2, hy - 26); c.lineTo(hx + 12 + w, hy - 36); c.lineTo(hx + 14, hy - 22);
      c.moveTo(hx - 24, hy - 2); c.lineTo(hx - 33 + w, hy + 6); c.lineTo(hx - 22, hy + 10);
      c.fill();
    }
    if (L.style === 'curly') {
      for (const [cx, cy] of [[-20, -14], [-10, -24], [2, -27], [14, -22], [-24, -2], [-22, 10]]) { c.beginPath(); c.arc(hx + cx, hy + cy, 9, 0, Math.PI * 2); c.fill(); }
    }
    if (L.style === 'parted') {
      c.beginPath(); c.moveTo(hx + 4, hy - 24); c.quadraticCurveTo(hx + 20 + w, hy - 34, hx + 26, hy - 16); c.lineTo(hx + 10, hy - 18); c.fill();
    }
    if (L.style === 'bun') { c.beginPath(); c.arc(hx - 18, hy - 22, 11, 0, Math.PI * 2); c.fill(); }
    if (L.style === 'ponytail') {
      c.fillStyle = '#e8304f';
      c.beginPath(); c.arc(hx - 23, hy - 4, 3.5, 0, Math.PI * 2); c.fill();
    }
    if (L.style === 'cap') {
      c.fillStyle = L.cap; // worn backwards
      c.beginPath(); c.arc(hx, hy - 4, 25, Math.PI * 1.05, Math.PI * 1.95); c.lineTo(hx - 22, hy - 6); c.lineTo(hx - 38, hy - 2); c.lineTo(hx - 24, hy - 12); c.fill();
    }
    if (L.style === 'beanie') {
      c.fillStyle = L.beanie;
      c.beginPath(); c.arc(hx, hy - 6, 26, Math.PI, Math.PI * 2); c.lineTo(hx + 26, hy - 2); c.lineTo(hx - 26, hy - 2); c.fill();
      c.fillStyle = darker(L.beanie, 0.7);
      c.fillRect(hx - 26, hy - 8, 52, 7);
      c.beginPath(); c.arc(hx - 4, hy - 34, 6, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = L.hairHi;
    c.lineWidth = 2;
    c.beginPath(); c.arc(hx - 2, hy - 4, 16, Math.PI * 1.15, Math.PI * 1.5); c.stroke();
  }
  if (!['bob', 'braid', 'long', 'twintails'].includes(L.style)) {
    c.fillStyle = L.skin;
    c.beginPath(); c.ellipse(hx - 5, hy + 4, 4, 5.5, 0, 0, Math.PI * 2); c.fill();
  }
  if (L.headphones) {
    c.strokeStyle = '#2a2a38'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(hx - 4, hy - 2, 26, Math.PI * 1.1, Math.PI * 1.85); c.stroke();
    c.fillStyle = L.headphones;
    c.beginPath(); c.roundRect(hx - 15, hy - 3, 10, 15, 4); c.fill();
    c.strokeStyle = '#2a2a38'; c.lineWidth = 1.5; c.stroke();
  }
  if (!o.portrait) arm(-swing * 0.6, L.top);
  c.restore();
}

/** the illustrated walking sprites in art/sprite/, with the code-drawn chibi as a fallback */
const SPRITE = {};
function spriteFor(name) {
  const key = name.toLowerCase();
  if (!(key in SPRITE)) { const im = new Image(); im.src = `./art/sprite/${key}.webp`; SPRITE[key] = im; }
  return SPRITE[key];
}
function frameFor(name, kind) {
  const key = `${name.toLowerCase()}-${kind}`;
  if (!(key in SPRITE)) { const im = new Image(); im.src = `./art/sprite/${key}.webp`; SPRITE[key] = im; }
  const im = SPRITE[key];
  return im.complete && im.naturalWidth ? im : null;
}
function walker(name, o) {
  let im = spriteFor(name);
  if (o.moving) {
    // a two-frame cycle: stride and stand for walking, run and stride for running
    const step = Math.floor(o.phase / Math.PI) % 2;
    const walk = frameFor(name, 'walk'), run = frameFor(name, 'run');
    if (o.running && run) im = step ? run : (walk || im);
    else if (walk) im = step ? walk : im;
  }
  if (!im.complete || !im.naturalWidth) return chibi(ctx, o);
  const h = 128 * o.k, w = (im.naturalWidth * h) / im.naturalHeight;
  const bob = o.moving ? Math.abs(Math.sin(o.phase)) * 5 * o.k : Math.sin(o.t * 2 + o.seed) * 1.2 * o.k;
  const hop = o.talking ? Math.abs(Math.sin(o.t * 9)) * 3 * o.k : 0;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.fillStyle = 'rgba(40,20,50,0.2)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.32, 5 * o.k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(o.moving ? Math.sin(o.phase) * 0.05 : 0);
  ctx.scale(o.face, 1);
  ctx.drawImage(im, -w / 2, -h - bob - hop, w, h);
  ctx.restore();
}

/* ------------------------------------------------------------- prompts */
const CHAR_K = 0.56; // characters are about 72 world pixels tall
let near = null;
function interactables() {
  const list = friendsHere.filter(here).map((p) => ({ kind: 'friend', id: p.f.name, x: p.x, y: p.y, who: p.f }));
  for (const c of Object.values(CRUSHES)) { const p = crushPos(c); if (here(p)) list.push({ kind: 'crush', id: c.id, x: p.x, y: p.y, who: c }); }
  for (const th of THINGS) if ((th.room || null) === (state.room || null)) list.push({ kind: 'thing', id: th.name, x: th.x, y: th.y, who: { name: th.pet ? `${PETS[th.pet].icon} ${PETS[th.pet].name}${profile.pets.includes(th.pet) ? (profile.pet === th.pet ? ' (with you)' : ' (yours)') : ` · ${rp(PETS[th.pet].price)}`}` : th.gift ? `${th.name} 🎁${GIFT_PRICE[th.gift] ? ` ${rp(GIFT_PRICE[th.gift])}` : ''}` : th.name }, th });
  if (state.room) {
    const r = ROOMS[state.room];
    list.push({ kind: 'door', id: 'out', x: r.door, y: r.h - 20, who: { name: state.room === 'roof' ? 'Go downstairs' : 'Go outside' }, room: null });
  } else {
    for (const b of BUILDINGS) if (b.room) list.push({ kind: 'door', id: `in-${b.room}`, x: b.door, y: b.y + b.h + 14, who: { name: b.owner && b.owner === state.me?.name ? 'Go home' : `Enter ${ROOMS[b.room].label}` }, room: b.room });
    list.push({ kind: 'door', id: 'in-roof', x: ROOF_STAIRS.x, y: ROOF_STAIRS.y, who: { name: ROOMS.roof.enter }, room: 'roof' });
  }
  return list;
}
function findNear() {
  let best = null, bd = 85;
  const top = isFinal() ? topCrush()?.id : null;
  for (const n of interactables()) {
    let d = Math.hypot(n.x - state.x, n.y - state.y);
    // the girl you came to see wins over whoever is standing next to her
    if (n.kind === 'crush' && n.id === top) d = d < 120 ? 0 : d;
    else if (n.kind === 'crush' && sceneReady(n.who)) d -= 20;
    else if (n.kind === 'door' || n.kind === 'thing') d += 12; // people first
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
function bubble(x, y, label, t, color) {
  const bx = sx(x), by = sy(y - 96) + Math.sin(t * 4) * 3;
  ctx.font = `800 ${13 * Math.max(S, 0.8)}px ${FONT}`;
  const k = Math.max(S, 0.8);
  const w = ctx.measureText(label).width + 22 * k;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(bx - w / 2, by - 26 * k, w, 26 * k, 13 * k);
  ctx.moveTo(bx - 6 * k, by); ctx.lineTo(bx + 6 * k, by); ctx.lineTo(bx, by + 7 * k);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx, by - 13 * k);
}
function heartMark(x, y, t) {
  const k = S * (1 + Math.sin(t * 6) * 0.08);
  ctx.save();
  ctx.translate(sx(x), sy(y - 92) + Math.sin(t * 5) * 3);
  ctx.scale(k, k);
  ctx.fillStyle = '#ff5f96';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-14, -2, -11, -14, 0, -7); ctx.bezierCurveTo(11, -14, 14, -2, 0, 8);
  ctx.stroke(); ctx.fill();
  ctx.restore();
}
const sceneReady = (c) => state.seenDay[c.id] !== state.day;
/** where the story wants you to go right now, as a point in the area you are in */
function goalPoint() {
  let target = null;
  if (state.missing) target = placeNow();
  else if (isFinal() && topCrush()) target = { room: null, ...HOTEL_BALCONY };
  if (!target) return null;
  if ((target.room || null) === (state.room || null)) return target;
  if (state.room) { const r = ROOMS[state.room]; return { x: r.door, y: r.h - 20, door: true }; }
  if (target.room === 'roof') return { ...ROOF_STAIRS, door: true };
  const b = BUILDINGS.find((x) => x.room === target.room);
  return b ? { x: b.door, y: b.y + b.h + 14, door: true } : null;
}
/** an arrow at the edge of the screen pointing where you need to go */
function goalArrow(t) {
  const g = goalPoint();
  if (!g) return;
  const px = sx(g.x), py = sy(g.y - 40);
  const m = 46;
  if (px > m && px < W - m && py > m && py < H - m) {
    ctx.save(); ctx.translate(px, py - 70 * S + Math.sin(t * 5) * 6); ctx.fillStyle = '#ff3f5f';
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(12, -14); ctx.lineTo(0, 6); ctx.fill(); ctx.restore();
    return;
  }
  {
    // off screen: name the place next to the arrow
    const cx0 = W / 2, cy0 = H / 2, a0 = Math.atan2(py - cy0, px - cx0);
    const r0 = Math.min((W / 2 - m) / Math.abs(Math.cos(a0) || 1e-6), (H / 2 - m) / Math.abs(Math.sin(a0) || 1e-6)) - 46;
    ctx.save(); ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = `→ ${goalName()}`, lw = ctx.measureText(label).width + 16, lx = cx0 + Math.cos(a0) * r0, ly = cy0 + Math.sin(a0) * r0;
    ctx.fillStyle = 'rgba(255,63,95,0.92)'; ctx.beginPath(); ctx.roundRect(lx - lw / 2, ly - 12, lw, 24, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, lx, ly); ctx.restore();
  }
  const cx = W / 2, cy = H / 2, a = Math.atan2(py - cy, px - cx);
  const r = Math.min((W / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
  ctx.save(); ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.rotate(a);
  ctx.fillStyle = 'rgba(255,63,95,0.95)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -16); ctx.lineTo(-6, 0); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------- dialogue */
const dlg = $('dialog');
const dlgName = dlg.querySelector('.dialog-name');
const dlgText = dlg.querySelector('.dialog-text');
const dlgChoices = dlg.querySelector('.dialog-choices');
let advance = null;
let speaking = null;

function whoClass(who) {
  if (who === state.me?.name) return 'dyas'; // blue name tag for you
  if (Object.values(CRUSHES).some((c) => c.name === who)) return 'naswa'; // pink for crushes
  return 'other';
}
const stageEl = $('stage');
const porL = $('por-left'), porR = $('por-right');
const stage = { right: null, speaker: null, ex: {}, fx: null };
function lookOf(name) {
  if (name === state.me?.name) return state.me.look;
  if (name === 'Bagas') return BAGAS_LOOK;
  if (name === 'Kevin') return KEVIN_LOOK;
  return (FRIENDS.find((f) => f.name === name) || Object.values(CRUSHES).find((c) => c.name === name))?.look;
}
function paintPortrait(cv, name, t) {
  const L = name && lookOf(name);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  if (!L) return;
  const talkingNow = speaking === name;
  drawCharacter(c, w, h, L, artFor(name), { expr: stage.ex[name], talking: talkingNow, t, seed: name.length * 3, fx: stage.speaker === name ? stage.fx : null });
}
function drawStage(t) {
  if (stageEl.hidden) return;
  paintPortrait(porL, state.me?.name, t);
  paintPortrait(porR, stage.right, t);
  porL.classList.toggle('dim', stage.speaker !== state.me?.name);
  porR.classList.toggle('dim', !stage.right || stage.speaker !== stage.right);
  porR.classList.toggle('gone', !stage.right);
}
/** speed lines and a screen shake, for big reactions */
function shock() {
  const cv = $('lines');
  const w = cv.width = innerWidth, h = cv.height = innerHeight;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + Math.random() * 0.05;
    const r0 = Math.min(w, h) * (0.32 + Math.random() * 0.15), r1 = Math.max(w, h);
    const da = 0.004 + Math.random() * 0.01;
    c.beginPath();
    c.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
    c.lineTo(w / 2 + Math.cos(a - da) * r1, h / 2 + Math.sin(a - da) * r1);
    c.lineTo(w / 2 + Math.cos(a + da) * r1, h / 2 + Math.sin(a + da) * r1);
    c.fill();
  }
  cv.classList.remove('show'); void cv.offsetWidth; cv.classList.add('show');
  document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake');
}

function say(who, line, ex = null, effect = null) {
  // who is on stage: you on the left, whoever you're talking to on the right
  if (who && who !== state.me?.name) stage.right = who;
  stage.speaker = who || null;
  if (who) stage.ex[who] = ex || (lookOf(who)?.sleepy ? 'sleepy' : 'normal');
  stage.fx = effect;
  if (state.me && !state.ended) stageEl.hidden = false;
  if (effect === 'shock' && !reduced) shock();
  return new Promise((resolve) => {
    dlg.hidden = false;
    dlg.classList.remove('done');
    dlg.classList.toggle('narr', !who);
    dlgName.textContent = who || '';
    dlgName.dataset.who = whoClass(who);
    dlgChoices.innerHTML = '';
    speaking = who;
    let i = 0;
    dlgText.textContent = '';
    const pitch = whoClass(who) === 'naswa' ? 1.4 : who === state.me?.name ? 0 : 0.7;
    const timer = setInterval(() => {
      i++;
      dlgText.textContent = line.slice(0, i);
      if (i % 2 === 0 && who) song.blip(pitch);
      if (i >= line.length) finish();
    }, reduced ? 5 : 24);
    function finish() {
      clearInterval(timer);
      dlgText.textContent = line;
      dlg.classList.add('done');
      speaking = null;
      advance = () => { advance = null; resolve(); };
    }
    advance = () => finish();
  });
}
/** answers come in a random order, so the best one isn't always on top; resolves the original index */
function choose(options, fixed = false) {
  return new Promise((resolve) => {
    dlg.classList.remove('done');
    advance = null;
    dlgChoices.innerHTML = '';
    const order = options.map((_, i) => i);
    if (!fixed) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    order.forEach((orig, pos) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<span>${pos + 1}</span>`;
      b.append(options[orig]);
      b.addEventListener('click', (e) => { e.stopPropagation(); pick(orig); });
      dlgChoices.append(b);
    });
    function pick(i) {
      window.removeEventListener('keydown', onKey, true);
      dlgChoices.innerHTML = '';
      resolve(i);
    }
    function onKey(e) {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= options.length) { e.preventDefault(); e.stopPropagation(); pick(order[n - 1]); }
    }
    window.addEventListener('keydown', onKey, true);
  });
}
function closeDialog() { dlg.hidden = true; speaking = null; stageEl.hidden = true; stage.right = null; stage.ex = {}; }
dlg.addEventListener('click', () => advance && advance());

/* ------------------------------------------------------------- HUD */
const toastEl = $('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}
function updateHud() {
  updateWallet();
  $('quest').textContent = `Day ${state.day + 1} · ${DAYS[state.day]} · ${clockText(state.clock)}`;
  $('zone').textContent = zoneAt(state.x, state.y);
  const ul = $('hearts');
  ul.innerHTML = '';
  const top = topCrush();
  const ready = top && state.aff[top.id] >= WIN;
  $('goal').textContent = state.missing
    ? `🚨 ${CRUSHES[state.missing].name} is missing! Find her ${placeNow().where}`
    : isFinal() && top
    ? `✨ Go to the hotel balcony → impress ${top.name} for real!`
    : ready
      ? `✨ ${top.name} is impressed · Sunday 18:00, hotel balcony`
      : state.day === LAST_DAY
        ? 'Last day! Get ♥♥ with someone before 18:00'
        : 'Goal: impress a girl (♥♥) by Sunday 18:00';
  if (state.gift) $('goal').textContent += ` · 🎁 ${state.gift}`;
  for (const c of Object.values(CRUSHES)) {
    if (!state.met.has(c.id)) continue;
    const a = Math.min(MAX_AFF, state.aff[c.id]);
    const full = Math.floor(a / 2), half = a % 2;
    const li = document.createElement('li');
    if (a >= WIN) li.className = 'ready';
    li.innerHTML = `${c.name} <span class="h">${'♥'.repeat(full)}${half ? '♡' : ''}<i>${'♡'.repeat(Math.max(0, 3 - full - half))}</i></span>${a >= WIN ? ' 💌' : ''}`;
    li.setAttribute('aria-label', `${c.name}: ${state.aff[c.id]} of 6`);
    ul.append(li);
  }
}
let lastZone = '';

/* ----------------------------------------------------------- talking */
async function talk(n) {
  if (state.busy || state.ended) return;
  if (n.kind === 'door') { await goThrough(n); return; }
  if (n.kind === 'thing') {
    state.busy = true; state.moving = false; stage.right = null;
    await useThing(n.th);
    closeDialog();
    if (!state.ended) state.busy = false;
    return;
  }
  state.busy = true;
  state.moving = false;
  state.face = n.x > state.x ? 1 : -1;
  stage.right = n.who.name;
  if (n.kind === 'friend') await talkFriend(n.who);
  else await talkCrush(n.who);
  closeDialog();
  updateHud();
  if (!state.ended) state.busy = false;
}

/** the first of these names that isn't you */
const other = (...names) => names.find((nm) => nm !== state.me.name) || FRIENDS.find((f) => f !== state.me).name;

async function talkFriend(f) {
  const me = state.me.name;
  if (isFinal()) {
    const top = topCrush();
    await say(f.name, top ? `Why are you talking to me?! ${top.name} is waiting on the hotel balcony. GO!` : 'Bro… you didn’t talk to anyone. I can already taste the bakso.');
    return;
  }
  if (!state.talkedFriend.has(f.name)) {
    state.talkedFriend.add(f.name);
    await say(f.name, f.line, 'happy');
    const [cid, tip] = f.hint;
    await say(f.name, tip);
    if (!state.met.has(cid)) await say(me, `${CRUSHES[cid].name}… the ${CRUSHES[cid].role}? Hmm.`);
    return;
  }
  state.visits[f.name] = (state.visits[f.name] || 0) + 1;
  const r = seeded(state.day * 13 + Math.floor(state.clock) * 5 + f.name.length)();
  const left = DAYS.length - state.day;
  const lines = [
    `How’s the pact going, ${me}? Don’t make me eat bakso alone… actually, do.`,
    `${left} day${left === 1 ? '' : 's'} left. No pressure. Okay, a little pressure.`,
    'I believe in you. Mostly. Like 60%.',
    'Go! Time’s ticking!',
    `I saw your TokTok. ${fmt(profile.followers)} followers? ${profile.followers > 500 ? 'Okay, celebrity.' : 'Keep posting, bro. Press P and film a stunt.'}`,
    profile.pet ? `Is that ${PETS[profile.pet].name}? Cute. Keep it away from Hamzah’s bakso.` : 'You should get a pet. The pet shop next to Toko 24 Jam has SPIDERS, bro. Pipo and Pipi.',
    `You have ${rp(profile.money)}? Kopi Senja pays for shifts. Or catch a golden fish at the lake.`,
    'Have you seen the Tari Saman stage in the courtyard? Girls LOVE a guy who can dance.',
    'Bagas keeps looking at you weird. Watch out.',
    'Last night I dreamed about bakso. Then I woke up and ate bakso.',
    'Did you try the Ferris wheel at the fun fair? Best view in Bintang.',
    'Your laptop at home can do freelance work. Easy money, bro.',
  ];
  await say(f.name, lines[Math.floor(r * lines.length)], 'smug');
  const [cid, tip] = f.hint2 && state.visits[f.name] % 2 ? f.hint2 : f.hint;
  await say(f.name, tip);
  if (!state.met.has(cid)) await say(me, `${CRUSHES[cid].name}… the ${CRUSHES[cid].role}? Hmm.`);
}

/** small talk for when there's no new scene today */
const CHAT = {
  nadia: [['La la la— oh! You heard that, didn’t you.', 'blush'], ['The mall food court has the best acoustics. Don’t laugh.', 'smug']],
  thisa: [['Hungry? You look hungry. Come to the night market later.', 'happy'], ['Ten skewers, extra spicy, coming up!', 'happy']],
  renata: [['The surf report says big waves after school. Don’t miss it.', 'smug'], ['Sit on the sand with me. Watch the waves for a bit.', 'normal']],
  mira: [['Oh, what a coincidence! ♡ Hehe.', 'happy'], ['I’m not following you! I just walk the same way. Every day. ♡', 'smug']],
  ana: [['The clouds here are fluffier than in Japan. Is that weird to notice?', 'normal'], ['This café’s iced coffee is dangerous. That’s my third.', 'happy']],
  putri: [['Run lines with me later? I need a scene partner. Any scene partner.', 'smug'], ['The ballroom stage is HUGE. I’m going to be so good up there.', 'happy']],
  alya: [['Did you finish the reading? …Of course you didn’t.', 'annoyed'], ['This bookstore has the best study corner in town. Don’t tell anyone.', 'smug']],
  rania: [['Cheese bakso sold out again. Popular, huh?', 'happy'], ['Welcome to Kopi Senja! …Oh, it’s you. The usual?', 'happy']],
  kirana: [['Ten more laps, then I’m all yours. …For a chat! A chat.', 'blush'], ['The river path at sunset is the best run in town.', 'happy']],
  nayla: [['Too bright to see stars. Come back when it’s dark.', 'annoyed'], ['See that bright one? Jupiter. Say hi.', 'happy']],
  sekar: [['…Hi. I’m drawing the window light.', 'blush'], ['Hold still. You’re in my picture now.', 'smug']],
};

/** more small talk, so a second or third chat in a day isn't the same line */
const CHAT_MORE = {
  ana: [['Do you know any good ramen here? …Bakso? Okay, I’ll try bakso.', 'happy'], ['In Japan we have Tari Saman too! …No we don’t. But I wish we did.', 'smug'], [(me) => `${me}, teach me one Indonesian word a day? Today’s word is…?`, 'blush']],
  putri: [['If life was a drama, this would be the part where you say something cool.', 'smug'], ['I practised crying on cue. Want to see? …No? Rude.', 'annoyed'], ['The ballroom stage lights make everyone look like a star.', 'happy']],
  alya: [['I made you a study plan. It has colours. You’re welcome.', 'smug'], ['Libraries are quiet because books are listening.', 'normal'], [(me) => `${me}, your handwriting is… brave.`, 'annoyed']],
  rania: [['I’m inventing bakso ice cream. Don’t make that face.', 'smug'], ['Our café cat ate a whole croissant today. Respect.', 'happy'], ['Need money? We’re always short on staff. Grab an apron!', 'happy']],
  kirana: [['Race you to the bridge! …Okay, after this chat.', 'happy'], ['Sweat is just your muscles crying happy tears.', 'smug'], ['I can do 50 push-ups. Want to see? …You can count.', 'blush']],
  nayla: [['Did you know the stars you see might not be there anymore? Wild.', 'normal'], ['Bukit Senja is the best place in town to see stars.', 'happy'], ['I named a crater after my cat. Unofficially.', 'smug']],
  sekar: [['…Can I draw your pet? If you have one.', 'blush'], ['The lake looks different every hour. I could draw it forever.', 'normal'], ['Hold still… there. You have a nice side profile.', 'blush']],
  nadia: [['I have a new song stuck in my head. It’s mine. That’s the problem.', 'annoyed'], ['Karaoke Nada has a room with a disco ball. Just saying.', 'smug'], ['Hum something. Anything. …Okay, never hum again.', 'happy']],
  thisa: [['Peanut sauce is a love language.', 'smug'], ['A customer paid me with a button today. A BUTTON.', 'annoyed'], ['If you work hard, the satay works hard for you.', 'happy']],
  renata: [['Pelican spotted at the pier. He is my best friend now.', 'happy'], ['Waves don’t care if you’re tired. That’s why I like them.', 'normal'], ['Sunburn is just the sun giving you a hug. A painful hug.', 'smug']],
  mira: [['I like your shoes. I have the same ones. Since today. ♡', 'happy'], ['Your pet looks happy. I would be happy too, next to you. ♡', 'smug']],
};

/* ---------------------------------------------- your SOUL, and the questions */
const SOULS = {
  determination: { name: 'DETERMINATION', col: '#ff2a3a', text: 'You never give up — not on the pact, and not on her.' },
  bravery: { name: 'BRAVERY', col: '#ff8a1a', text: 'You face scary things head-on: bullies, cars, big moments.' },
  justice: { name: 'JUSTICE', col: '#ffd21a', text: 'You stand up for what is right, even when it is hard.' },
  kindness: { name: 'KINDNESS', col: '#2fd05a', text: 'You make everyone around you feel safe and seen.' },
  patience: { name: 'PATIENCE', col: '#38d8f0', text: 'You wait for the right moment — and it always comes.' },
  integrity: { name: 'INTEGRITY', col: '#3a6aff', text: 'You are honest, even when a lie would be easier.' },
  perseverance: { name: 'PERSEVERANCE', col: '#b04aff', text: 'You keep going. Laps, homework, bakso: you finish everything.' },
};
function addSoul(trait, n = 1) { state.soul[trait] = (state.soul[trait] || 0) + n; }
function topSoul() {
  let best = 'determination', v = 0;
  for (const [k, n] of Object.entries(state.soul)) if (n > v) { best = k; v = n; }
  return best;
}
/** two a day, asked by a friend: [question, [answer, soul, reply] x3] */
const QUESTIONS = [
  ['You find 100k rupiah on the canteen floor. What do you do?', [['Hand it in to the teacher’s office.', 'integrity', 'A saint. An actual saint.'], ['Buy bakso for the whole squad!', 'kindness', 'Okay, now I’m hungry.'], ['Wait and see if someone comes back for it.', 'patience', 'Very patient. Very you.']]],
  ['A senior is picking on a grade-10 kid. You…', [['Step in. Right now.', 'bravery', 'Whoa. Remind me never to fight you.'], ['Go get a teacher.', 'justice', 'Smart. Rules are rules.'], ['Check the kid is okay afterwards.', 'kindness', 'That’s actually really sweet.']]],
  ['Big exam tomorrow and you understand NOTHING.', [['Study all night. I will not lose.', 'determination', 'Bring snacks. Lots of snacks.'], ['A little bit at a time, every hour.', 'perseverance', 'Slow and steady, huh?'], ['Tell the teacher honestly and ask for help.', 'integrity', 'Brave AND honest. Respect.']]],
  ['The girl you like shows you her drawing. It’s… not great. You say…', [['The truth, but gently.', 'integrity', 'Risky. But she’ll trust you.'], ['I love it, because she made it.', 'kindness', 'Okay that was smooth.'], ['“Teach me to draw too?”', 'patience', 'Ooh, a date disguised as a lesson.']]],
  ['The squad dares you to sing on the rooftop. Alone.', [['Give me the mic. NOW.', 'bravery', 'LEGEND.'], ['Only if everyone sings too.', 'justice', 'Fair is fair, I guess.'], ['Practise first, then do it perfectly.', 'perseverance', 'Tomorrow, then. We’re watching.']]],
  ['You missed the bus. The next one is in an hour.', [['Run to school. All the way.', 'determination', 'You are insane. I love it.'], ['Wait and read a book.', 'patience', 'Peaceful. Suspiciously peaceful.'], ['Share an ojek with a classmate.', 'kindness', 'Carpool king.']]],
  ['Someone copies your homework and gets a better grade.', [['Tell the teacher what happened.', 'justice', 'Justice has been served.'], ['Let it go. Karma’s coming.', 'patience', 'Zen mode activated.'], ['Next time I’ll do even better.', 'determination', 'That’s the spirit!']]],
  ['Your best friend likes the same girl as you. What now?', [['Talk to him about it honestly.', 'integrity', 'Mature. Weirdly mature.'], ['Let her choose. No drama.', 'justice', 'Fair play.'], ['Step back. Friends first.', 'kindness', 'Bro… I’m tearing up.']]],
  ['Hamzah offers you his LAST cheese bakso.', [['Split it half and half.', 'justice', 'Perfectly balanced.'], ['No way, it’s yours.', 'kindness', 'Hamzah will remember this.'], ['Accept, and buy him two tomorrow.', 'integrity', 'A man of his word.']]],
  ['Losing a football match 3–0 at half-time. Your team talk?', [['We can STILL win this!', 'determination', 'Goosebumps.'], ['One goal at a time. Keep going.', 'perseverance', 'Coach material.'], ['Cheer everyone up first.', 'kindness', 'The team needed that.']]],
  ['A stray kitten follows you home in the rain.', [['Take it home and dry it off.', 'kindness', 'Name it after me. Please.'], ['Find its owner, whatever it takes.', 'perseverance', 'Detective mode.'], ['Ask my parents first.', 'integrity', 'Responsible. Boring. Correct.']]],
  ['The teacher blames the whole class for something YOU did.', [['Raise my hand and admit it.', 'integrity', 'That takes guts.'], ['Admit it, and say sorry to everyone.', 'justice', 'Respect, honestly.'], ['Take everyone’s punishment myself.', 'bravery', 'Hero of class 12-A!']]],
  ['You get lost in the haunted house at the night market.', [['Walk deeper in. Ghosts fear ME.', 'bravery', 'The ghosts are scared of you now.'], ['Stay calm and find the exit slowly.', 'patience', 'Calm under pressure.'], ['Keep going until I find my friends.', 'perseverance', 'You’d never leave anyone behind.']]],
  ['The class group chat is roasting someone who isn’t there. You…', [['Tell everyone to stop.', 'justice', 'Chat went silent. Respect.'], ['Message the person to check on them.', 'kindness', 'You’re a good one.'], ['Mute the chat and say nothing.', 'patience', 'Peace and quiet, huh.']]],
  ['You get a 40 on your maths test. Your mum asks how it went.', [['Show her the test. Honest.', 'integrity', 'Brave AND honest. Respect.'], ['“Next one will be 90. Watch me.”', 'determination', 'Big words! Now do it.'], ['Ask her to help me study.', 'patience', 'That’s actually smart.']]],
  ['A spider is on her desk — the girl you want to impress. She screams.', [['Catch it and take it outside.', 'bravery', 'Hero. Spider hero.'], ['Calm her down first.', 'kindness', 'Smooth AND sweet.'], ['Let it walk away by itself.', 'patience', 'The spider thanks you.']]],
  ['The canteen auntie gives you too much change.', [['Give it back right away.', 'integrity', 'The auntie will love you forever.'], ['Give it back and say thanks for the bakso.', 'kindness', 'Extra meatballs next time, for sure.'], ['Tell her the price is wrong on the menu too.', 'justice', 'A man of the people.']]],
  ['Aboi tells the worst joke you have ever heard.', [['Laugh anyway. He tried.', 'kindness', 'Aboi is crying happy tears.'], ['Tell him honestly it was bad.', 'integrity', 'Ouch. But fair.'], ['Help him fix the punchline.', 'perseverance', 'A comedy duo is born.']]],
  ['Your phone dies right before an important call.', [['Run and borrow a charger.', 'determination', 'Fastest charger hunt in history.'], ['Wait, charge, then call back.', 'patience', 'Calm as a cucumber.'], ['Borrow a friend’s phone and explain.', 'integrity', 'Problem solved.']]],
  ['It’s pouring rain and the girl you like forgot her umbrella.', [['Give her mine. I’ll run.', 'kindness', 'You’re going to be SOAKED. Worth it.'], ['Share it and walk her home.', 'bravery', 'That’s basically a date.'], ['Wait with her until it stops.', 'patience', 'Rain dates are the best dates.']]],
  ['You’re picked for a team you didn’t want. You…', [['Give it my everything anyway.', 'perseverance', 'That’s the spirit!'], ['Make friends with the new team.', 'kindness', 'Instant team captain.'], ['Ask the teacher why, politely.', 'justice', 'Fair question.']]],
  ['Qai fell asleep in class. The teacher is coming!', [['Wake him up. Quick!', 'kindness', 'Qai owes you his life.'], ['Let him learn his lesson.', 'justice', 'Harsh. But fair.'], ['Cover for him with a fake question.', 'bravery', 'Legendary teamwork.']]],
  ['You promised to help a friend move house, but the girl you like invites you out.', [['Keep my promise to my friend.', 'integrity', 'Friends first. Respect.'], ['Help my friend, then meet her after.', 'perseverance', 'Busy day! You can do it.'], ['Bring her along to help too!', 'kindness', 'Teamwork makes the dream work.']]],
  ['Someone cuts in front of you in the bakso queue.', [['“Excuse me, the line starts back there.”', 'justice', 'Order has been restored.'], ['Let it go. It’s just bakso.', 'patience', 'A zen master of bakso.'], ['Ask if they’re in a hurry. Maybe they are.', 'kindness', 'Wow. So understanding.']]],
  ['A new transfer student is eating lunch alone.', [['Sit with them and say hi.', 'kindness', 'You just made their whole week.'], ['Invite them to sit with the squad.', 'bravery', 'The squad grows!'], ['Give them space, then say hi tomorrow.', 'patience', 'Gentle. Nice.']]],
  ['You’re running the 3 km race and your legs are dying.', [['Keep going. I will NOT stop.', 'determination', 'That’s the spirit!'], ['Slow down, but finish.', 'perseverance', 'Finishing is winning.'], ['Help the guy who fell behind me.', 'kindness', 'Real winner right there.']]],
  ['Your friend borrowed 50k a month ago and forgot.', [['Remind him, nicely.', 'integrity', 'Honest and chill.'], ['Let it go. He’s my friend.', 'kindness', 'Generous!'], ['Wait. He’ll remember.', 'patience', 'Patient… maybe too patient.']]],
  ['The stage lights fail in the middle of the school play.', [['Turn on my phone light and keep going.', 'bravery', 'The show must go on!'], ['Help fix the lights backstage.', 'perseverance', 'Behind-the-scenes hero.'], ['Calm the audience down.', 'kindness', 'Crisis handled.']]],
  ['You find out a teacher marked your friend’s test wrong.', [['Tell the teacher, with proof.', 'justice', 'Justice, served with proof.'], ['Tell my friend so they can ask.', 'integrity', 'Honest and helpful.'], ['Help them prepare what to say.', 'kindness', 'What a friend.']]],
  ['The girl you like says she loves a song you think is terrible.', [['Listen to it ten times. Maybe I’ll like it.', 'perseverance', 'Dedication.'], ['Tell her I don’t like it, but I like her taste.', 'integrity', 'Honest and smooth.'], ['Ask her why she loves it.', 'patience', 'Ooh, deep conversation.']]],
  ['There’s one slice of martabak left and five people.', [['Cut it into five tiny pieces.', 'justice', 'Perfectly fair.'], ['Give it to whoever is hungriest.', 'kindness', 'Hamzah says thank you.'], ['Rock-paper-scissors. Winner takes all.', 'bravery', 'Risky! I like it.']]],
  ['Your bike gets a flat tyre on the way to school.', [['Push it all the way there.', 'determination', 'Unstoppable.'], ['Fix it myself on the spot.', 'perseverance', 'Bike mechanic unlocked.'], ['Call the squad for help.', 'patience', 'That’s what friends are for.']]],
  ['You see someone drop their wallet on the train.', [['Chase them and give it back.', 'bravery', 'Train hero!'], ['Hand it to the station guard.', 'integrity', 'The right call.'], ['Hold it and wait at the station.', 'patience', 'Patient AND good.']]],
  ['The girl you like is sad but won’t say why.', [['Sit with her quietly.', 'patience', 'Sometimes that’s all she needs.'], ['Buy her favourite snack.', 'kindness', 'Snacks heal all.'], ['Gently ask again later.', 'perseverance', 'She’ll open up.']]],
  ['You accidentally break a classroom window with a football.', [['Tell the teacher straight away.', 'integrity', 'That takes guts.'], ['Offer to pay for it.', 'justice', 'Fair and square.'], ['Admit it and help clean up.', 'bravery', 'Owning it. Respect.']]],
  ['A cat steals your fried chicken at the night market.', [['Let it have it. It looks hungry.', 'kindness', 'The cat has adopted you now.'], ['Chase it! That was MY chicken!', 'determination', 'Did you win?'], ['Buy another one. Life goes on.', 'patience', 'Very wise.']]],
  ['You have to give a speech in front of the whole school.', [['Go up there and nail it.', 'bravery', 'Standing ovation!'], ['Practise it fifty times first.', 'perseverance', 'Preparation king.'], ['Speak from the heart, no script.', 'integrity', 'Real and honest.']]],
  ['Lindan’s weather forecast is wrong AGAIN. Everyone laughs.', [['Defend him. Weather is hard!', 'justice', 'Lindan felt that.'], ['Help him check the forecast next time.', 'kindness', 'Science buddies!'], ['Tell him to keep trying.', 'perseverance', 'He’ll get it right one day.']]],
  ['Your friend wants to quit the football team after one loss.', [['“One loss means nothing. Keep going!”', 'determination', 'Captain material.'], ['Listen to why first.', 'patience', 'Good listener.'], ['Train with him every morning.', 'perseverance', 'Morning runs, here we come.']]],
  ['You win a free trip, but only for one person.', [['Give it to my mum.', 'kindness', 'Best kid ever.'], ['Share the prize money with the squad.', 'justice', 'Everybody wins!'], ['Go, and bring back gifts for everyone.', 'integrity', 'Souvenirs for all!']]],
  ['Ghanim’s code crashes right before his demo.', [['Debug it with him all night.', 'perseverance', 'Coffee and code.'], ['Tell him it’s okay to show it anyway.', 'bravery', 'Live demos are scary!'], ['Cheer him up with bakso.', 'kindness', 'Bakso fixes bugs. Probably.']]],
  ['Last question! Why do you want to impress her before college?', [['Because I never give up on a pact.', 'determination', 'A promise is a promise!'], ['Because I want to make someone happy.', 'kindness', 'Aww. Go get her.'], ['Because I want to be honest about my feelings.', 'integrity', 'Then tell her tonight.']]],
];
const Q_PER_DAY = 3, Q_TIMES = [8.5, 12, 16.6];
let qOrder = null;
/** a different mix of questions every game; the last question is always last */
function questionFor(n) {
  if (!qOrder) {
    qOrder = QUESTIONS.slice(0, -1).map((_, i) => i);
    for (let i = qOrder.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [qOrder[i], qOrder[j]] = [qOrder[j], qOrder[i]]; }
  }
  const total = DAYS.length * Q_PER_DAY;
  return n === total - 1 ? QUESTIONS.length - 1 : qOrder[n % qOrder.length];
}
async function questionTime(n) {
  const [text, answers] = QUESTIONS[questionFor(n)];
  const asker = FRIENDS.filter((f) => f !== state.me)[n % (FRIENDS.length - 1)].name;
  await say(asker, `QUESTION TIME! ${text}`, 'happy', 'sparkle');
  const i = await choose(answers.map((a) => a[0]));
  await say(asker, answers[i][2], 'happy');
  addSoul(answers[i][1]);
  toast(`♥ ${SOULS[answers[i][1]].name} +1`);
  closeDialog();
}

/* ------------------------------------------------- the bully, Bagas */
/** three showdowns: Thursday, Friday and Saturday after school */
const FIGHTS = [
  { day: 3, foe: 'bagas', who: 'Bagas', place: 'back' },
  { day: 4, foe: 'kevin', who: 'Kevin', place: 'station' },
  { day: 5, foe: 'bagas2', who: 'Bagas', place: 'roof' },
];
const PLACES = {
  back: { room: null, x: 760, y: 170, where: 'behind the school', hint: 'Walk round the side of the school building to the back. Follow the red arrow.' },
  station: { room: null, x: 3480, y: 912, where: 'at the train station', hint: 'The station is east along the main street, past the Grand Bintang Hotel. Follow the red arrow.' },
  roof: { room: 'roof', x: 560, y: 330, where: 'on the school roof', hint: 'The stairs to the roof are on the right side of the school building. Follow the red arrow.' },
};
const BAGAS_LOOK = look({ hair: '#1a1416', hairHi: '#3a2c2c', style: 'messy', top: '#c8303a', topSh: '#a02028', tie: '#7a2a3a', skin: '#d9a07a' });
const KEVIN_LOOK = look({ hair: '#141018', hairHi: '#e8c860', style: 'short', top: '#7a4ab0', topSh: '#5a3490', skin: '#c98a62' });
const fightNow = () => (state.fight === null ? null : FIGHTS[state.fight]);
const placeNow = () => (fightNow() ? PLACES[fightNow().place] : null);

/** after school the girl you like most goes missing, and a friend tells you where */
async function missingAlert(c, n) {
  const me = state.me.name;
  const F = FIGHTS[n], P = PLACES[F.place];
  state.missing = c.id;
  state.fight = n;
  const a = other('Ghiffy', 'Aboi'), b = other('Lindan', 'Ghanim');
  if (F.foe === 'bagas') {
    await say(a, `${me}!! Have you seen ${c.name}? She was supposed to meet us after school, but she’s GONE.`, 'surprised', 'shock');
    await say(b, 'I saw Bagas following her toward the BACK OF THE SCHOOL. That guy’s been bugging her all week…', 'annoyed', 'sweat');
    await say(me, '…Behind the school? I’m going. NOW.', 'annoyed', 'anger');
  } else if (F.foe === 'kevin') {
    await say(a, `${me}! ${c.name} got a message from “you” asking her to meet at the TRAIN STATION. You didn’t send that, right?`, 'surprised', 'shock');
    await say(b, 'Kevin from the basketball team was laughing about it. He’s Bagas’s cousin… he’s waiting there with her.', 'annoyed', 'sweat');
    await say(me, 'Kevin. Of course it’s Kevin. I’m going.', 'annoyed', 'anger');
  } else {
    await say(a, `${me}!!! Bagas is BACK. He took ${c.name} up to the school ROOF!`, 'surprised', 'shock');
    await say(b, 'He kept saying “round two”. And his hair is… enormous. Be careful, bro.', 'annoyed', 'sweat');
    await say(me, 'Not again. This time I end it.', 'annoyed', 'anger');
  }
  await say('', `Find ${c.name} ${P.where}! ${P.hint}`);
  toast(`🚨 ${c.name} is missing! She’s ${P.where}`);
  closeDialog();
  updateHud();
}

/** the scene before each battle, then the battle itself */
async function bullyEvent(c) {
  const me = state.me.name;
  const n = state.fight, F = FIGHTS[n];
  state.fightsDone.add(F.foe);
  if (F.foe === 'bagas') {
    await say('', `Behind the bike shed you find ${c.name}. Bagas is standing in front of her, blocking the way out.`);
    await say(c.name, `${me}!! You came!`, 'surprised', 'shock');
    await say('Bagas', `Oi. This is a private conversation, nerd. ${c.name}’s going to prom with ME. Right, ${c.name}?`, 'smug');
    await say(c.name, 'I already told you NO, Bagas. Let me go!', 'annoyed', 'anger');
    await say('Bagas', `She’s just shy. Now get lost, ${me}. Unless you want to fight about it.`, 'smug', 'anger');
  } else if (F.foe === 'kevin') {
    await say('', `At the station, ${c.name} is sitting on a bench. Kevin is spinning a basketball right in front of her face.`);
    await say(c.name, `${me}! He said YOU sent that message!`, 'surprised', 'shock');
    await say('Kevin', `Gotcha. You made my cousin cry, so now you deal with ME. One on one, ${me}.`, 'smug', 'anger');
    await say(c.name, 'Kevin, this is so childish!', 'annoyed', 'anger');
    await say('Kevin', 'Childish? I’m the CAPTAIN. Let’s play.', 'smug');
  } else {
    await say('', `On the rooftop the wind is strong. Bagas stands in front of ${c.name}. His hair is twice as tall as before.`);
    await say('Bagas', `Round two, ${me}. Prom is TOMORROW. Whoever wins takes her to prom.`, 'smug', 'anger');
    await say(c.name, 'I’m not a PRIZE, Bagas!', 'annoyed', 'anger');
    await say('Bagas', '…That’s what HE said last time too. ENOUGH TALK!', 'annoyed', 'shock');
  }
  const i = await choose(['…Fine. Let’s settle this.', `${c.name} can decide for herself.`, '(Step between them.)']);
  addSoul(['bravery', 'justice', 'integrity'][i]);
  await say(me, i === 1 ? `She can decide for herself. And I’m not going anywhere.` : 'Bring it.', 'annoyed', 'shock');
  closeDialog();
  const musicOn = soundBtn.getAttribute('aria-pressed') === 'true';
  fadeTrack(0, 600);
  const S = SOULS[topSoul()];
  const out = await battle({ me, crush: c.name, foe: F.foe, lv: 1 + state.wins, soul: topSoul(), soulName: S.name, soulCol: S.col, muted: !musicOn, onTrait: (t) => addSoul(t), extraActs: petActs() });
  if (soundBtn.getAttribute('aria-pressed') === 'true') fadeTrack(0.65, 1800);
  state.last = c.id;
  state.missing = null;
  state.fight = null;
  if (out === 'fled') {
    await say(c.name, `…It’s okay. ${F.who} is a jerk anyway. Thanks for trying.`, 'sad');
    closeDialog();
    return;
  }
  state.wins++;
  const lines = {
    bagas: [`You didn’t even need to be mean to him. That was… really cool, ${me}.`, `${me}! You actually stood up to him! My hero!`],
    kevin: [`You made KEVIN smile. Who even are you, ${me}?`, `He ran away?! Kevin has never lost a game in his life!`],
    bagas2: [`You saved me twice… and you even made Bagas your friend. ${me}, you’re amazing.`, `It’s over. It’s really over. …Thank you for coming for me, ${me}.`],
  }[F.foe];
  await say(c.name, out === 'spared' ? lines[0] : lines[1], 'blush', 'heart');
  const gain = F.foe === 'bagas2' ? 3 : 2;
  toast(`LV UP! LV ${1 + state.wins} · ${c.name} ♥ +${gain}`);
  song.pickup();
  closeDialog();
  await addAff(c, gain);
}

async function talkCrush(c) {
  if (isFinal()) {
    if (c.id === topCrush()?.id) { await confession(c); return false; }
    await say(c.name, '…Shouldn’t you be somewhere right now?');
    return false;
  }
  if (profile.pet && state.met.has(c.id) && state.petDay[c.id] !== state.day && !state.missing) { state.petDay[c.id] = state.day; await petReaction(c); }
  if (state.gift) {
    if (state.giftTo[c.id] === state.day) { await say(c.name, `You already gave me something today, ${state.me.name}! Save that one for tomorrow, okay?`, 'blush'); return false; }
    if (!state.met.has(c.id)) { await introCard(c); state.met.add(c.id); }
    state.giftTo[c.id] = state.day;
    const g = state.gift;
    state.gift = null;
    await say('', `You hand ${c.name} ${g}.`);
    await say(c.name, c.id === 'mira' ? 'A present?! I’ll keep it forever. FOREVER. ♡' : `For me? …${state.me.name}, you remembered I like this?`, 'blush', 'heart');
    state.last = c.id;
    toast(`🎁 ${c.name} ♥ +1`);
    addSoul('kindness');
    closeDialog();
    await addAff(c, 1);
    return true;
  }
  if (state.scene[c.id] >= 3 && state.seenDay[c.id] !== state.day) {
    // after her three moments you can still hang out once a day
    const [line, ex] = CHAT[c.id][afterSchool() ? 1 : 0];
    await say(c.name, line, ex);
    await say('', `You spend a while together with ${c.name}. Time flies.`);
    state.seenDay[c.id] = state.day;
    state.last = c.id;
    toast(`Hanging out · ${c.name} ♥ +1`);
    addSoul('patience');
    closeDialog();
    await addAff(c, 1);
    return true;
  }
  if (state.scene[c.id] >= 3 || state.seenDay[c.id] === state.day) {
    // you can always talk; a new scene waits for tomorrow
    const pool = [CHAT[c.id][afterSchool() ? 1 : 0], ...(CHAT_MORE[c.id] || [])];
    state.visits[c.id] = (state.visits[c.id] || 0) + 1;
    const [line, ex] = pool[(state.visits[c.id] - 1) % pool.length];
    await say(c.name, typeof line === 'function' ? line(state.me.name) : line, ex);
    if (profile.followers >= 500 && state.visits[c.id] === 2) await say(c.name, `Wait… are you THE @${profile.name.toLowerCase().replace(/\s+/g, '')} from TokTok? ${fmt(profile.followers)} followers?!`, 'surprised', 'sparkle');
    if (state.scene[c.id] < 3) await say(c.name, `Come find me tomorrow, ${state.me.name}. I’ll have something to tell you.`, 'smug');
    return false;
  }
  if (!state.met.has(c.id)) await introCard(c);
  state.met.add(c.id);
  state.last = c.id;
  const gain = await SCENES[c.id][state.scene[c.id]](c, state.me.name);
  state.scene[c.id]++;
  state.seenDay[c.id] = state.day;
  if (gain === 2) { toast(`${c.name} ♥ +2`); song.pickup(); const p = crushPos(c); fx.burst(sx(p.x), sy(p.y - 60), reduced ? 6 : 14); }
  else if (gain === 1) toast(`${c.name} ♥ +1`);
  else toast(`${c.name} …`);
  closeDialog();
  await addAff(c, gain);
  await wait(800);
  return true;
}

/**
 * Each scene is a little moment with one choice; it returns 2, 1 or 0
 * affection. say(who, line, expression, effect)
 */
const SCENES = {
  nadia: [
    async (c, me) => {
      await say('', 'Someone is singing in the empty music room. The voice stops the second you open the door.');
      await say(c.name, `${me}?! How long were you standing there?`, 'surprised', 'shock');
      const i = await choose(['Long enough. Please keep singing.', 'I didn’t hear anything!', 'Was that the radio?']);
      if (i === 0) { await say(c.name, '…Okay. But don’t look at me. Look at the window.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'You’re a terrible liar. …Thanks for trying, though.', 'smug'); return 1; }
      await say(c.name, 'The RADIO?!', 'annoyed', 'anger');
      return 0;
    },
    async (c) => {
      await say(c.name, 'There’s an open-mic night at the mall on Saturday. I signed up. I might throw up.', 'sad', 'sweat');
      const i = await choose(['I’ll be in the front row with a glowstick.', 'You’ll be great.', 'Maybe just don’t go?']);
      if (i === 0) { await say(c.name, 'A glowstick?! …Bring two. One for each hand.', 'happy', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'You have to say that. …But I’ll take it.', 'blush'); return 1; }
      await say(c.name, '…Wow. Thanks for the support.', 'annoyed');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'I wrote a new song. It’s about someone who listens to me sing when no one else does.', 'blush');
      await say(c.name, `…Do you want to know who it’s about, ${me}?`, 'blush', 'sparkle');
      const i = await choose(['…I think I already know.', 'Is it about me?', 'Is it about your cat?']);
      if (i === 0) { await say(c.name, '…Then I don’t have to sing the last verse. You already know how it ends.', 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'You’ll have to come to the show to find out.', 'smug'); return 1; }
      await say(c.name, 'I don’t HAVE a cat!', 'annoyed', 'anger');
      return 0;
    },
  ],
  thisa: [
    async (c, me) => {
      await say(c.name, `Satay, ten skewers, extra peanut sauce. That’s your order, right ${me}? I never forget a face. Or an order.`, 'smug');
      const i = await choose(['Make it extra spicy.', 'Whatever you recommend.', 'Do you have salad?']);
      if (i === 0) { await say(c.name, 'Ooh, a brave one! The last guy who ordered that cried. I liked him less than you.', 'happy', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Chef’s choice. You’ve got good instincts.', 'happy'); return 1; }
      await say(c.name, '…This is a SATAY stall.', 'annoyed', 'anger');
      return 0;
    },
    async (c) => {
      await say('', 'It starts to rain. Thisa is struggling to cover the grill on her own.');
      const i = await choose(['Grab the other side of the tarp.', 'Hold your umbrella over her.', 'Run for cover.']);
      if (i === 0) { await say(c.name, '…We’re both soaked now. Ha! But the satay survived. My hero.', 'happy', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'Now YOU’RE getting wet, silly.', 'blush'); return 1; }
      await say(c.name, '…Thanks for nothing!', 'annoyed', 'anger');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'Mom says I can run the stall alone after graduation. But… sometimes I want to go to college too.', 'sad');
      const i = await choose(['Why not both? I’ll help on weekends.', 'You can do anything you want.', 'Satay is your destiny.']);
      if (i === 0) { await say(c.name, `…You’d flip satay with me every weekend, ${me}? …That sounds kind of perfect.`, 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'You really think so? …Thanks.', 'blush'); return 1; }
      await say(c.name, 'Wow. Inspiring.', 'annoyed');
      return 0;
    },
  ],
  renata: [
    async (c, me) => {
      await say('', 'Renata walks out of the waves with her surfboard, totally unbothered.');
      await say(c.name, `${me}. You can’t surf, can you? I can tell by the way you’re standing.`, 'smug');
      const i = await choose(['Teach me?', 'I could learn in a day.', 'Surfing is just standing on a plank.']);
      if (i === 0) { await say(c.name, 'Honest. I like that. Lesson one: fall a lot.', 'happy', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Ha! You’ll be eating sand in a minute. …I’ll watch.', 'smug'); return 1; }
      await say(c.name, 'Get in the water and say that.', 'annoyed', 'anger');
      return 0;
    },
    async (c) => {
      await say('', 'You fall off the board. A lot. Renata laughs until she can’t breathe.');
      const i = await choose(['Laugh with her and try again.', 'Pretend it was on purpose.', 'Quit and sulk on the sand.']);
      if (i === 0) { await say(c.name, 'You actually stood up for two seconds! …I’m weirdly proud of you.', 'happy', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'Sure. Very… artistic.', 'smug'); return 1; }
      await say(c.name, 'The ocean doesn’t care if you sulk.', 'annoyed');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'Sunset sessions are my favourite. Everyone else has gone home. It’s just the waves.', 'normal');
      await say(c.name, `…And you, I guess, ${me}.`, 'blush', 'sparkle');
      const i = await choose(['Then I’ll come every sunset.', 'Should I leave you alone?', 'The waves are pretty boring, honestly.']);
      if (i === 0) { await say(c.name, '…Okay. Every sunset. Don’t be late.', 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, '…No. Stay.', 'blush'); return 1; }
      await say(c.name, '…Get off my beach.', 'annoyed', 'anger');
      return 0;
    },
  ],
  // Mira likes every answer. That's the problem.
  mira: [
    async (c, me) => {
      await say('', 'A girl with lavender twin tails is standing right behind you. You didn’t hear her walk up.');
      await say(c.name, `Hi, ${me}! I’m Mira, I just transferred here. …How do I know your name? Lucky guess! ♡`, 'happy', 'sparkle');
      await say(c.name, 'Your favourite drink is iced Milo, right? And your birthday is— oh, hehe, sorry, I’m talking too much.', 'happy');
      await choose(['…How do you know that?', 'Nice to meet you, Mira!', '(Slowly step back.)']);
      await say(c.name, 'You’re so funny! I can tell we’re going to be together a LOT. ♡', 'happy', 'heart');
      return 2;
    },
    async (c, me) => {
      await say(c.name, `I made you a bento! Look, I drew your face with seaweed. I made one yesterday too, ${me}. And the day before. You just didn’t see me.`, 'happy', 'heart');
      await choose(['…Thank you?', 'You didn’t have to do that.', 'How long have you been following me?']);
      await say(c.name, 'Following? Silly. I just happen to be wherever you are. Isn’t that romantic? ♡', 'smug', 'sparkle');
      return 2;
    },
    async (c, me) => {
      await say(c.name, `I saw you talking to other girls today, ${me}. That’s okay! I wrote their names down. In my notebook.`, 'happy');
      await say(c.name, 'Just so I remember them. Forever. ♡', 'smug', 'sparkle');
      await choose(['That’s… a little scary, Mira.', 'Can I see the notebook?', 'I need to go. Now.']);
      await say(c.name, 'Scary? I’m just organised! Anyway — see you at prom. I already know where you’ll be standing. ♡', 'happy', 'heart');
      return 2;
    },
  ],
  ana: [
    async (c, me) => {
      await say('', 'By the classroom window sits Ana, the transfer student from Japan, watching the clouds.');
      await say(c.name, 'Ah— sorry. In Japan, the window seat is where the main character sits.', 'surprised');
      await say(c.name, '…That was a joke.', 'smug');
      const i = await choose(['Then I guess I’m the side character who talks to you.', 'Your Indonesian is really good!', 'Do you know any ninjas?']);
      if (i === 0) { await say(c.name, 'Fufu. Side characters always get the best episodes.', 'happy', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Terima kasih! I practised with a lot of sinetron.', 'happy'); return 1; }
      await say(c.name, '…No.', 'annoyed', 'anger');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'My family moves every two years. I always leave right when I finally make friends.', 'sad');
      await say(c.name, `So I try not to get close. …It’s easier that way, ${me}.`, 'sad');
      const i = await choose(['Then let’s make this one count. Graduation isn’t goodbye.', 'You can text me from anywhere.', 'That sounds exhausting.']);
      if (i === 0) { await say(c.name, '…Okay. Let’s make it count.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Every day? …I might actually do it.', 'happy'); return 1; }
      await say(c.name, '…It is.', 'sad');
      return 0;
    },
    async (c, me) => {
      await say('', 'Ana slides a folded note across the desk. It’s written in Japanese.');
      await say(c.name, 'Don’t translate it until after graduation. Promise.', 'blush');
      const i = await choose(['I promise. I’ll wait.', 'Open it right now.', 'Is it a ransom note?']);
      if (i === 0) { await say(c.name, '…It says “I’m glad I met you.” …Ah. I just told you.', 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'Mou! …Fine. It says “thank you.” Mostly.', 'annoyed', 'sweat'); return 1; }
      await say(c.name, 'It is now.', 'annoyed', 'anger');
      return 0;
    },
  ],
  putri: [
    async (c, me) => {
      await say(c.name, 'Ah! A volunteer! Read this line with me: “I’ve loved you since the first day of school!”', 'happy', 'sparkle');
      const i = await choose(['Read it with full drama.', 'Read it, but mumble.', 'Run away.']);
      if (i === 0) { await say(c.name, '…Whoa. You’re actually good. Our lead just quit — want the part?', 'surprised', 'shock'); return 2; }
      if (i === 1) { await say(c.name, 'Louder! From the diaphragm! …Eh. It’ll do.', 'annoyed', 'sweat'); return 1; }
      await say(c.name, 'COWARD!', 'annoyed', 'anger');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'Opening night is graduation eve. If I forget my lines, the whole school will see.', 'sad');
      const i = await choose(['Then I’ll be in the front row, cheering the loudest.', 'You won’t forget. You’re Putri.', 'Just… don’t forget them?']);
      if (i === 0) { await say(c.name, '…Front row. I’ll look for you. Don’t you dare leave.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Hmph. Of course I won’t. …Thanks.', 'smug'); return 1; }
      await say(c.name, 'Wow. So helpful.', 'annoyed');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'No script this time. Real talk.', 'sad');
      await say(c.name, `Do you ever feel like you’re always acting? Like nobody sees the real you, ${me}?`, 'sad');
      const i = await choose(['I see you. The real one’s better than any role.', 'Sometimes. But not when I’m with you.', 'Is this a line from the play?']);
      if (i === 0) { await say(c.name, '…That wasn’t in the script. Say it again?', 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, '…Same. Weird, huh?', 'blush'); return 1; }
      await say(c.name, '…Yeah. Sure. It’s from the play.', 'sad');
      return 0;
    },
  ],
  alya: [
    async (c, me) => {
      await say('', 'Alya, the class president, is buried under a stack of college forms.');
      await say(c.name, `Oh. ${me}. If you came to copy homework, the answer is no.`, 'annoyed');
      const i = await choose(['I came to help with those forms.', '…Is it that obvious?', 'You look tired. You should smile more.']);
      if (i === 0) { await say(c.name, '…You’d actually do that? Fine. Sort these by deadline.', 'surprised'); await say('', 'You spend the whole break sorting forms. She hums while she works.'); return 2; }
      if (i === 1) { await say(c.name, 'Painfully. …Sit. I’ll explain it instead. Copying won’t help you in college.', 'smug'); return 1; }
      await say(c.name, 'And you should mind your own business.', 'annoyed', 'anger');
      return 0;
    },
    async (c) => {
      await say(c.name, 'I got into the university in Bandung. My parents are thrilled.', 'normal');
      await say(c.name, '…I’m scared, though. Living alone, a new city. Is that stupid?', 'sad');
      const i = await choose(['Not stupid. I’m scared too.', 'You’ll be fine, you’re the smartest here!', 'Bandung is really far, huh.']);
      if (i === 0) { await say(c.name, '…Thanks. That helps more than you’d think.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Everyone says that. It doesn’t make it less scary. But… thanks.', 'sad'); return 1; }
      await say(c.name, '…Thanks for reminding me.', 'annoyed');
      return 0;
    },
    async (c, me) => {
      await say('', 'Behind the library, Alya is crouched down, feeding a stray cat.');
      await say(c.name, `Wh— ${me}! Don’t tell anyone. The class president feeding cats is bad for my image.`, 'surprised', 'shock');
      const i = await choose(['Your secret’s safe with me.', 'Can I pet her too?', 'Everyone already knows.']);
      if (i === 0) { await say(c.name, `…You’re nicer than you look, ${me}.`, 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'Gently! …Huh. She likes you.', 'happy'); return 1; }
      await say(c.name, 'WHAT.', 'surprised', 'shock');
      return 0;
    },
  ],
  rania: [
    async (c, me) => {
      await say(c.name, `${me}! Taste test! New recipe: bakso with cheese inside. Be honest!`, 'happy');
      const i = await choose(['It’s great — but it needs more chili.', 'Delicious!', 'Cheese in bakso is a crime.']);
      if (i === 0) { await say(c.name, 'An honest critic! Finally! You’re my official taster now.', 'happy', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'You’d say that about anything. …But thanks.', 'smug'); return 1; }
      await say(c.name, 'Then you are banned from my canteen.', 'annoyed', 'anger');
      return 0;
    },
    async (c) => {
      await say(c.name, 'I want to open a café after college. Everyone says it’s not a “real” career.', 'sad');
      const i = await choose(['Your food makes people happy. That’s as real as it gets.', 'I’ll be your first customer.', 'Maybe get a “real” degree first?']);
      if (i === 0) { await say(c.name, '…I’m going to remember you said that.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'First customer pays double. …Kidding.', 'happy'); return 1; }
      await say(c.name, '…You sound like my uncle.', 'annoyed');
      return 0;
    },
    async (c) => {
      await say('', 'Rania hands you a bento. The egg is shaped like a heart.');
      await say(c.name, 'Don’t read into the egg. …It just came out that shape.', 'blush', 'sweat');
      const i = await choose(['Then I’ll pretend I didn’t notice. …I noticed.', 'Thank you! It looks amazing.', 'Is this a pity bento?']);
      if (i === 0) { await say(c.name, '…Shut up and eat.', 'blush', 'heart'); await say('', 'Her ears are bright red.'); return 2; }
      if (i === 1) { await say(c.name, 'Eat it while it’s warm!', 'happy'); return 1; }
      await say(c.name, 'It WAS a nice bento.', 'annoyed', 'anger');
      return 0;
    },
  ],
  kirana: [
    async (c, me) => {
      await say(c.name, `Hey, ${me}! Race me to the fence! Loser buys es teh!`, 'happy');
      const i = await choose(['You’re on!', 'I’ll cheer for you from here.', 'Running is for people without motorbikes.']);
      if (i === 0) { await say('', 'You lose. Badly. But you finish.'); await say(c.name, 'You lost, but you didn’t quit. I like that.', 'happy', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Boo! …Okay, the cheering was kind of cute.', 'smug'); return 1; }
      await say(c.name, '…Wow. Okay.', 'annoyed');
      return 0;
    },
    async (c) => {
      await say('', 'Kirana sits on the bench with an ice pack on her knee.');
      await say(c.name, 'Twisted it. Right before the last meet. Great timing, huh?', 'sad');
      const i = await choose(['Let me carry your bag to the nurse.', 'Does it hurt a lot?', 'Guess you’re done running, then.']);
      if (i === 0) { await say(c.name, '…You don’t have to. …Okay. Thanks.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Only my pride. Thanks for asking.', 'normal'); return 1; }
      await say(c.name, 'Thanks, coach. Really encouraging.', 'annoyed', 'anger');
      return 0;
    },
    async (c, me) => {
      await say(c.name, `${me}! I got the sports scholarship! …You’re the first person I told.`, 'happy', 'sparkle');
      const i = await choose(['I knew you would. I’m so proud of you.', 'Congrats! Now you can buy me es teh.', 'Oh, cool. Anyway—']);
      if (i === 0) { await say(c.name, '…Don’t make that face. You’ll make me cry.', 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'Ha! Deal. A big one.', 'happy'); return 1; }
      await say(c.name, '…Yeah. Anyway.', 'sad');
      return 0;
    },
  ],
  nayla: [
    async (c) => {
      await say('', 'Nayla from the astronomy club is fiddling with a telescope pointed at an empty sky.');
      await say(c.name, 'Shh. I’m calibrating. There’s a meteor shower on the last night.', 'annoyed');
      const i = await choose(['Can I watch it with you?', 'What’s a meteor shower?', 'Stars are just old light. Kind of sad.']);
      if (i === 0) { await say(c.name, '…You’d stay up that late? For space rocks? …Okay. Bring snacks.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'Tiny bits of a comet burning up in the sky. Hundreds of wishes, all at once.', 'happy'); return 1; }
      await say(c.name, 'That’s the beautiful part, actually. You just don’t get it.', 'annoyed');
      return 0;
    },
    async (c) => {
      await say(c.name, 'See those two? Vega and Altair. Two stars on opposite sides of the Milky Way.', 'normal');
      await say(c.name, 'The story says they only get to meet once a year.', 'sad');
      const i = await choose(['Then I’d cross the Milky Way every day.', 'That’s a sad story.', 'Sounds like long-distance. Never works.']);
      if (i === 0) { await say(c.name, '…That’s not how space works. …But I liked it.', 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'It’s a love story. Sad ones count too.', 'sad'); return 1; }
      await say(c.name, '…Okay, Mr. Romance.', 'annoyed', 'anger');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'I named an asteroid. Well — I submitted a name. It’s tiny and far away and no one will ever see it.', 'blush');
      await say(c.name, '…I named it after someone.', 'blush', 'sweat');
      const i = await choose(['…Is that someone on this rooftop right now?', 'Lucky someone.', 'Hope it doesn’t crash into Earth.']);
      if (i === 0) { await say(c.name, `…Asteroid ${me}. It’s very small. And very bright.`, 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, '…Yeah. Lucky.', 'smug'); return 1; }
      await say(c.name, '…I’m renaming it.', 'annoyed', 'anger');
      return 0;
    },
  ],
  sekar: [
    async (c) => {
      await say('', 'Sekar is sketching the sky. She hasn’t noticed you.');
      const i = await choose(['Sit quietly and watch the clouds with her.', 'Whoa, can I see that?', 'Is this the art club? Where’s everyone?']);
      if (i === 0) { await say('', 'You sit. Neither of you says anything. A cloud drifts by.'); await say(c.name, '…You didn’t say anything. That was nice.', 'blush', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'It’s not done… but okay. Just a peek.', 'surprised', 'sweat'); return 1; }
      await say(c.name, 'There is no everyone. Just me.', 'sad');
      return 0;
    },
    async (c, me) => {
      await say(c.name, 'I’m drawing everyone in our class before we graduate. So I don’t forget anyone.', 'normal');
      await say(c.name, `…Can I draw you, ${me}?`, 'blush');
      const i = await choose(['Only if I can keep a copy.', 'Sure! Make me look cool.', 'Nah, I’m not photogenic.']);
      if (i === 0) { await say(c.name, '…Okay. I’ll make it a good one, then.', 'happy', 'sparkle'); return 2; }
      if (i === 1) { await say(c.name, 'I draw what I see. …You already look cool. Hold still.', 'blush'); return 1; }
      await say(c.name, 'Drawing isn’t a photo…', 'sad');
      return 0;
    },
    async (c) => {
      await say('', 'Sekar turns her sketchbook around. It’s you, laughing with your friends in the canteen.');
      await say(c.name, 'I drew this one from memory.', 'blush');
      const i = await choose(['You remember that day? …I remember it too.', 'You drew me?! It’s amazing.', 'My nose isn’t that big.']);
      if (i === 0) { await say(c.name, '…I remember a lot of days with you in them.', 'blush', 'heart'); return 2; }
      if (i === 1) { await say(c.name, 'It was easy. You laugh a lot.', 'happy'); return 1; }
      await say(c.name, '…It’s exactly that big.', 'smug');
      return 0;
    },
  ],
};

/* ------------------------------------------------- cinematic moments */
const EPISODES = ['The Pact', 'Hearts on the Line', 'After School', 'Halfway There', 'The Weekend', 'Almost Brave', 'Prom Night'];

/** the freeze-frame card anime uses to introduce a character */
async function introCard(who, label) {
  const card = $('card');
  card.querySelector('.card-kana').textContent = who.kana || '';
  card.querySelector('.card-name').textContent = who.name;
  card.querySelector('.card-role').textContent = label || who.role;
  card.hidden = false;
  const cv = $('card-por');
  const t0 = performance.now();
  let live = true;
  const draw = () => {
    if (!live) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w && cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    drawCharacter(c, w, h, who.look, artFor(who.name), { expr: who.look.girl ? 'happy' : 'smug', t: (performance.now() - t0) / 1000, seed: 2, fx: 'sparkle' });
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  await wait(30);
  card.classList.add('show');
  song.chime();
  await wait(reduced ? 1200 : 2600);
  card.classList.remove('show');
  await wait(450);
  live = false;
  card.hidden = true;
}

/** the opening: a few lines over the cherry tree, then the title drop */
async function opening() {
  const op = $('op');
  const lineEl = op.querySelector('.op-line');
  op.hidden = false;
  let skip = false;
  const onSkip = () => { skip = true; };
  op.addEventListener('click', onSkip);
  window.addEventListener('keydown', onSkip, { once: true });
  // the trailer reel: the illustrated scenes, each with a slow camera move
  const reel = op.querySelector('.op-reel');
  const shot = (name) => {
    const im = document.createElement('img');
    im.src = `./art/ending/${name}.webp`;
    im.alt = '';
    reel.append(im);
    requestAnimationFrame(() => im.classList.add('on'));
    const old = [...reel.children].slice(0, -2);
    old.forEach((o) => o.remove());
  };
  // the Dreamina trailer clip opens the reel
  const clip = document.createElement('video');
  Object.assign(clip, { src: './art/trailer.mp4', muted: true, playsInline: true, autoplay: true, preload: 'auto' });
  clip.className = 'on';
  reel.append(clip);
  clip.play().catch(() => {});
  const beats = [['Seven days before college.', null], ['Thirteen friends.', null], ['One pact.', 'nayla'], ['', 'kirana']];
  for (const [b, img] of beats) {
    if (skip) break;
    if (img) shot(img);
    if (!b) { await wait(reduced ? 500 : 900); continue; }
    lineEl.textContent = b;
    lineEl.classList.remove('show'); void lineEl.offsetWidth; lineEl.classList.add('show');
    await wait(reduced ? 900 : 1900);
  }
  lineEl.classList.remove('show');
  op.classList.add('flash');
  song.chime();
  op.querySelector('.op-title').classList.add('show');
  await wait(skip ? 600 : 2600);
  op.removeEventListener('click', onSkip);
  op.classList.add('out');
  await wait(600);
  op.hidden = true;
  op.querySelector('.op-reel').innerHTML = '';
}

/** end credits rolling over the night sky */
async function credits(c) {
  const el = $('credits');
  const roll = el.querySelector('.roll');
  const others = Object.values(CRUSHES).filter((x) => x !== c).map((x) => x.name).join(' · ');
  const squad = FRIENDS.filter((f) => f !== state.me).map((f) => `<p>${f.name} <small>${f.role}</small></p>`).join('');
  roll.innerHTML = `
    <h2>Impress a Girl Before College</h2>
    <h3>Starring</h3><p class="big">${state.me.name}</p><p class="big pink">${c.name}</p>
    <h3>The Squad</h3>${squad}
    <h3>Classmates</h3><p>${others}</p>
    <h3>Music</h3><p>“Calm” by prettyjohn1</p>
    <h3>Filmed on location at</h3><p>Class 12-A · the library · the canteen · the rooftop · the cherry tree</p>
    <p class="fin">ありがとう — thank you for playing</p>`;
  el.hidden = false;
  document.body.classList.add('credits-on');
  await wait(30);
  el.classList.add('roll-on');
  await new Promise((r) => { const done = () => { el.removeEventListener('click', done); r(); }; el.addEventListener('click', done); setTimeout(done, reduced ? 6000 : 26000); });
  el.hidden = true;
  document.body.classList.remove('credits-on');
}

/* ------------------------------------------------------------- time */
const fade = $('fade');
async function eyecatch() {
  const ec = $('eyecatch');
  ec.querySelector('.ec-day').textContent = `EPISODE ${state.day + 1} · ${DAYS[state.day]}`;
  ec.querySelector('.ec-name').textContent = EPISODES[state.day];
  ec.querySelector('.ec-slot').textContent = state.day === LAST_DAY ? 'Prom night is tonight' : `${DAYS.length - state.day} days until college`;
  ec.hidden = false;
  await wait(30);
  ec.classList.add('show');
  song.chime();
  await wait(reduced ? 900 : 1700);
  ec.classList.remove('show');
  await wait(500);
  ec.hidden = true;
}
async function nextDay() {
  state.busy = true;
  fade.classList.add('on');
  await wait(900);
  const lost = state.missing && CRUSHES[state.missing];
  const lostF = fightNow(), lostP = placeNow();
  state.missing = null;
  state.fight = null;
  state.day++;
  state.clock = DAY_START;
  // every morning starts in class
  state.room = 'school'; state.x = 260; state.y = 580;
  state.face = 1;
  snapCamera();
  placeFriends();
  updateHud();
  fade.classList.remove('on');
  await eyecatch();
  if (lost) {
    await say(lost.name, `…I waited for you yesterday, ${lostP.where}. A teacher finally made ${lostF.who} leave.`, 'sad');
    state.aff[lost.id] = Math.max(0, state.aff[lost.id] - 1);
    toast(`${lost.name} ♥ −1`);
    closeDialog();
    updateHud();
  }
  autosave();
  state.busy = false;
}

/** called every frame: moves the clock and handles what happens at certain hours */
let lastHour = DAY_START;
async function tickClock(dt) {
  if (!state.started || state.ended || state.busy || !state.me) return;
  const before = state.clock;
  state.clock += dt / SECONDS_PER_HOUR;
  // a bully takes your crush somewhere (Thursday, Friday, Saturday)
  const fi = FIGHTS.findIndex((f) => f.day === state.day && !state.fightsDone.has(f.foe));
  if (fi >= 0 && !state.missing && state.clock >= 15.6 && !road && state.room !== 'back') {
    const c = topCrush();
    if (c && !c.secret && state.aff[c.id] >= 1) {
      state.busy = true;
      await missingAlert(c, fi);
      if (!state.ended) state.busy = false;
      return;
    }
  }
  // found her (outdoors): the showdown starts
  if (state.missing && here(placeNow()) && dist(placeNow()) < 200) {
    state.busy = true;
    state.moving = false;
    await bullyEvent(CRUSHES[state.missing]);
    closeDialog();
    updateHud();
    if (!state.ended) state.busy = false;
    return;
  }
  // question time: morning, lunch and after school
  const slot = Q_TIMES.filter((h) => state.clock >= h).length - 1;
  const qn = state.day * Q_PER_DAY + slot;
  if (slot >= 0 && !state.asked.has(qn) && !road && !isFinal() && !state.missing) {
    state.asked.add(qn);
    state.busy = true;
    await questionTime(qn);
    if (!state.ended) state.busy = false;
    return;
  }
  if (before < SCHOOL_OUT && state.clock >= SCHOOL_OUT) {
    placeFriends();
    toast('🔔 School’s out! Everyone heads into town.');
    song.chime();
  }
  if (state.day === LAST_DAY && before < PROM && state.clock >= PROM) {
    state.busy = true;
    await finalAfternoon();
    if (!state.ended) state.busy = false;
    return;
  }
  if (state.clock >= DAY_END) {
    state.clock = DAY_END;
    if (state.day === LAST_DAY) { await baksoEnd(topCrush()); return; }
    state.busy = true;
    await say('', `It’s getting late. ${state.me.name} heads home.`);
    closeDialog();
    await nextDay();
  }
  if (Math.floor(state.clock) !== lastHour) { lastHour = Math.floor(state.clock); updateHud(); }
}
/** skip ahead an hour */
$('skip').addEventListener('click', () => {
  if (!state.started || state.ended || state.busy) return;
  state.clock = Math.min(DAY_END, state.clock + 1);
  tickClock(0);
  updateHud();
});

async function finalAfternoon() {
  const top = topCrush();
  const me = state.me.name;
  if (!top) {
    await say(other('Ghanim', 'Lindan'), `${me}. It’s prom night. You didn’t talk to a single one of them?`);
    await say(other('Hamzah', 'Aboi'), 'BAKSO! BAKSO! BAKSO!');
    closeDialog();
    await baksoEnd(null);
    return;
  }
  await say(other('Ghanim', 'Lindan'), `This is it, ${me}. Prom night. College starts tomorrow.`);
  await say(other('Ghiffy', 'Arkan'), `${top.name} is on the hotel balcony. I may have… told her you wanted to talk.`, 'smug');
  await say(me, 'You WHAT?', 'surprised', 'shock');
  await say(other('Lindan', 'Nizam'), 'Go. Be honest. We’ll be hiding behind the curtains. Supportively.');
  closeDialog();
}

/* ------------------------------------------------------------- endings */
async function confession(c) {
  if (c.id === 'mira') return crazyEnd(c);
  const me = state.me.name;
  await say('', `Music drifts out from the ballroom. On the balcony, under the fairy lights, ${c.name} turns around.`);
  await say(c.name, `${me}. Your friends said you wanted to tell me something. …Then they ran away.`, 'blush', 'sweat');
  const mine = state.me.end;
  const i = await choose([mine.option, 'I just wanted you to know: you inspire me. Every day.', '(Say nothing. Just hold out your hand.)']);
  if (state.aff[c.id] < WIN) {
    await say(c.name, `${me}… that’s sweet. But I’m not impressed. Not yet.`, 'sad');
    await say(c.name, 'Text me in college? Let’s see what happens.', 'blush');
    closeDialog();
    await baksoEnd(c);
    return;
  }
  if (i === 0) await say(c.name, mine.reply, 'blush', 'heart');
  else if (i === 1) await say(c.name, '…Wow. Okay. I’m actually really impressed, ' + me + '. And I don’t say that to anyone.', 'blush', 'heart');
  else { await say('', `${c.name} looks at your hand for a long moment. Then she takes it.`); await say(c.name, '…Hi.', 'happy', 'heart'); }
  await say(other('Ghiffy', 'Aboi'), '(from the bushes) LET’S GOOOOO!', 'happy', 'shock');
  await say(c.name, 'Were they there the whole time?!', 'surprised', 'sweat');
  closeDialog();
  happyEnd(c);
}

function showSoul() {
  const k = topSoul(), S = SOULS[k];
  const el = $('res-soul');
  const chips = Object.entries(state.soul).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<span style="--c:${SOULS[t].col}">${SOULS[t].name} ${n}</span>`).join('');
  el.innerHTML = `<svg viewBox="0 0 24 24" width="54" height="54" aria-hidden="true"><path d="M12 21S2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-10 13-10 13Z" fill="${S.col}"/></svg>
    <div><p class="soul-k">YOUR SOUL</p><h3 style="color:${S.col}">${S.name}</h3><p>${S.text}</p>${chips ? `<p class="soul-chips">${chips}</p>` : ''}</div>`;
  el.hidden = false;
}
function results(winner) {
  showSoul();
  const r = seeded(CRUSH_IDS.reduce((a, id, k) => a + state.aff[id] * (k + 3), 0) + state.me.name.length);
  const ul = $('res-list');
  ul.innerHTML = '';
  const me = document.createElement('li');
  me.innerHTML = `<b>${state.me.name} (you)</b> ${winner ? `— ${winner.name} was impressed ♥` : '— pays for the bakso'}`;
  ul.append(me);
  for (const f of FRIENDS) {
    if (f === state.me) continue;
    const li = document.createElement('li');
    li.innerHTML = `<b>${f.name}</b> ${f.fates[r() < 0.6 ? 0 : 1]}`;
    ul.append(li);
  }
}

async function baksoEnd(c) {
  closeDialog();
  recordEnd('bakso', c);
  state.ended = true;
  state.busy = true;
  fade.classList.add('on');
  await wait(1200);
  $('hud').hidden = true;
  $('skip').hidden = true;
  $('pad').hidden = true;
  document.body.classList.remove('talking');
  $('res-kana').textContent = 'バクソ・エンド';
  $('res-title').textContent = 'Bakso End';
  $('res-sub').textContent = c
    ? `${c.name} wasn’t quite impressed yet. So close! But a pact is a pact. ${state.me.end.bakso}`
    : `You didn’t impress anyone before college… ${state.me.end.bakso}`;
  const had = c ? Math.min(MAX_AFF, state.aff[c.id]) : 0;
  $('res-tip').textContent = `How to win: a girl is impressed at ♥♥ (4 points). ${c ? `${c.name} was at ${had} of 4.` : 'You didn’t get close to anyone.'} Pick the answers that make her light up (+2), talk to her every day (one new moment a day, then you can hang out for +1), buy her a gift in the shops (+1), and save her on the road for +3.`;
  $('res-tip').hidden = false;
  results(null);
  document.body.classList.add('show-results');
  $('results').hidden = false;
  fade.classList.remove('on');
}

/** the endings Dreamina has animated so far (the others use the still picture) */
const ENDING_CLIPS = new Set(['ana', 'putri', 'alya', 'rania', 'kirana', 'nayla', 'sekar', 'nadia', 'thisa', 'renata']);
function happyEnd(c) {
  closeDialog();
  recordEnd('happy', c);
  state.ended = true;
  state.busy = true;
  fade.classList.add('on');
  setTimeout(() => {
    $('hud').hidden = true;
    $('skip').hidden = true;
    $('pad').hidden = true;
    stopLoop = true;
    document.body.classList.remove('talking');
    $('tc-names').innerHTML = `${state.me.name} <span class="heart">♥</span> ${c.name}`;
    $('tc-episode').textContent = 'Final Episode · Impress a Girl Before College';
    const L = state.me.look;
    const plain = L.top === SHIRT;
    startEnding({
      canvas, fx, song,
      names: [state.me.name, c.name],
      looks: { boyHair: L.hair, boyHairHi: L.hairHi, jacket: plain ? '#5a6a9a' : L.top, jacketSh: plain ? '#47557f' : L.topSh, ...c.end },
      gifts: { ribbon: c.id === 'alya' },
      personal: [state.me.end.b, state.me.end.a],
      cg: `./art/ending/${c.id}.webp`,
      clip: ENDING_CLIPS.has(c.id) ? `./art/ending/${c.id}.${document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001F"') ? 'mp4' : 'webm'}` : null,
      cgNight: c.id === 'nayla',
    });
    fade.classList.remove('on');
    // after the title card: the credits roll, then how everyone did
    setTimeout(async () => {
      await credits(c);
      $('res-kana').textContent = '卒業おめでとう！';
      $('res-title').innerHTML = `${state.me.name} <span class="heart">♥</span> ${c.name}`;
      $('res-sub').textContent = `${state.me.end.epilogue} No bakso bill tonight. (Okay, bakso anyway. To celebrate.)`;
      results(c);
      document.body.classList.add('show-results');
      $('results').hidden = false;
    }, 47000);
  }, 1300);
}

/* ---------------------------------------------------------------- input */
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (!state.started || state.ended || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', 'shift'].includes(k)) { keys.add(k); e.preventDefault(); }
  if (k === 'e' || k === ' ' || k === 'enter') {
    if (e.target.tagName === 'BUTTON' && dlgChoices.contains(e.target)) return;
    e.preventDefault();
    if (state.busy) { advance && advance(); return; }
    const n = findNear();
    if (n) talk(n);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

const hold = { left: false, right: false, up: false, down: false, run: false };
for (const [id, dir] of [['btn-left', 'left'], ['btn-right', 'right'], ['btn-up', 'up'], ['btn-down', 'down']]) {
  const b = $(id);
  const on = (e) => { e.preventDefault(); hold[dir] = true; b.classList.add('held'); };
  const off = () => { hold[dir] = false; b.classList.remove('held'); };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
{
  const b = $('btn-run');
  const on = (e) => { e.preventDefault(); hold.run = !hold.run; b.classList.toggle('held', hold.run); };
  b.addEventListener('pointerdown', on);
}
const talkBtn = $('btn-talk');
talkBtn.addEventListener('click', () => {
  if (state.busy) { advance && advance(); return; }
  const n = findNear();
  if (n) talk(n);
});
canvas.addEventListener('pointerdown', (e) => {
  if (!state.started || state.ended) return;
  if (state.busy) { advance && advance(); return; }
  const n = findNear();
  if (n && Math.hypot(e.clientX - sx(n.x), e.clientY - sy(n.y - 40)) < Math.max(90, 90 * S)) talk(n);
});

/* ----------------------------------------------------------------- loop */
let last = performance.now();
let stopLoop = false;
function frame(now) {
  if (stopLoop) return;
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const t = now / 1000;

  // walking: arrows / WASD in four directions (and diagonals)
  let dx = (keys.has('arrowright') || keys.has('d') || hold.right ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') || hold.left ? 1 : 0);
  let dy = (keys.has('arrowdown') || keys.has('s') || hold.down ? 1 : 0) - (keys.has('arrowup') || keys.has('w') || hold.up ? 1 : 0);
  if (state.busy || !state.started) dx = dy = 0;
  state.moving = !!(dx || dy);
  const running = keys.has('shift') || hold.run;
  if (state.moving) {
    const l = Math.hypot(dx, dy); dx /= l; dy /= l;
    if (dx) state.face = dx > 0 ? 1 : -1;
    const step = 210 * (running ? 1.8 : 1) * dt;
    if (!blocked(state.x + dx * step, state.y)) state.x += dx * step;
    if (!blocked(state.x, state.y + dy * step)) state.y += dy * step;
    state.phase += dt * (running ? 15 : 11);
  }
  if (showcase) { camX = showcase.x - viewW() / 2; camY = showcase.y - viewH() / 2; }
  else { const [tx, ty] = camTarget(); camX += (tx - camX) * Math.min(1, dt * 6); camY += (ty - camY) * Math.min(1, dt * 6); }

  near = state.busy || !state.started ? null : findNear();
  document.body.classList.toggle('talking', state.busy && !(road && !road.done));
  if (talkBtn.disabled === !!(near || state.busy)) talkBtn.disabled = !(near || state.busy);
  const z = zoneAt(state.x, state.y);
  if (z !== lastZone && state.started) { lastZone = z; $('zone').textContent = z; }

  tickClock(dt);
  const q = showcase ? showcase.q : lateness();
  const n = showcase ? 0 : nightness();
  if (Math.floor(t) !== Math.floor(t - dt)) $('quest').textContent = state.me ? `Day ${state.day + 1} · ${DAYS[state.day]} · ${clockText(state.clock)}` : '';
  ctx.clearRect(0, 0, W, H);
  const inside = state.room && !showcase;
  if (inside) drawRoom(ROOMS[state.room], q, n, t);
  else { drawGround(q, t); drawBits(q, n, t); drawTrain(dt); updateCars(dt, true); }
  updateMira(dt);
  updatePet(dt);
  netTick(dt);
  maybeStartRoadEvent(dt);

  // everything that stands up, drawn from back to front
  const items = [];
  if (!inside) {
    for (const b of BUILDINGS) items.push([b.y + b.h, () => drawBuilding(b, q, n, t)]);
    for (const [x, y, sak] of TREES) items.push([y, () => drawTree(x, y, q, t, sak)]);
    for (const [x, y] of PALMS) items.push([y, () => drawPalm(x, y, q, t)]);
    for (const s of STALLS) items.push([s.y + 60, () => drawStall(s, q, n, t)]);
    items.push([FERRIS.y + 180, () => drawFerris(q, n, t)], [1500, () => drawCarousel(q, n, t)], [2030, () => drawLighthouse(q, n, t)], [1180, () => drawTent(q)]);
  }
  const person = (name, x, y, o) => items.push([y, () => walker(name, { x: sx(x), y: sy(y), k: S * CHAR_K, t, phase: 0, moving: false, seed: x, ...o })]);
  for (const p of friendsHere) if (here(p)) person(p.f.name, p.x, p.y, { face: Math.hypot(state.x - p.x, state.y - p.y) < 220 ? (state.x < p.x ? -1 : 1) : p.face, look: p.f.look, talking: speaking === p.f.name });
  for (const c of Object.values(CRUSHES)) {
    const p = crushPos(c);
    if (!here(p)) continue;
    if (c.id === 'mira') { person(c.name, p.x, p.y, { face: mira.face, look: c.look, moving: mira.moving, phase: mira.phase, talking: speaking === c.name }); continue; }
    const d = Math.hypot(state.x - p.x, state.y - p.y);
    person(c.name, p.x, p.y, { face: d < 240 ? (state.x < p.x ? -1 : 1) : -1, look: c.look, talking: speaking === c.name, blush: state.aff[c.id] >= 4 && d < 140 });
  }
  if (state.missing && here(placeNow())) { const P = placeNow(), who = fightNow().who; person(who, P.x + 70, P.y, { face: -1, look: lookOf(who) }); }
  if (state.me) person(state.me.name, state.x, state.y, { face: state.face, look: state.me.look, phase: state.phase, moving: state.moving, talking: speaking === state.me.name, seed: 3, running });
  if (petFollow.on && here(petFollow) && !showcase) { const P = PETS[profile.pet]; items.push([petFollow.y, () => drawPetAt(P.kind, P.col, sx(petFollow.x), sy(petFollow.y), S * 1.15, t, petFollow.moving, petFollow.face)]); }
  for (const o of others.values()) if (o.who && here(o)) person(o.who, o.x, o.y, { face: o.face, look: lookOf(o.who), moving: o.moving, phase: o.phase, running: o.running, seed: 5 });
  items.sort((a, b) => a[0] - b[0]);
  for (const [, draw] of items) draw();
  for (const o of others.values()) if (o.who && here(o)) { text(`🌐 ${o.name || '?'}`, o.x, o.y + 16, 11, '#9fe0ff'); if (o.chatT > 0) chatBubble(o.x, o.y, o.chat); }
  if (myChat && state.me) chatBubble(state.x, state.y, myChat.text);
  if (!inside) drawRoadEvent(dt, t);

  // evening light, then the night with its lamps and windows
  if (q > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(255,140,90,${q * 0.45})`; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (!inside && n > 0) {
    ctx.fillStyle = `rgba(16,20,60,${0.5 * n})`; ctx.fillRect(0, 0, W, H);
    for (const x of LAMPS) glow(x, 870, 190, 0.45 * n);
    glow(6820, 1180, 200, 0.55 * n, '255,150,80');
    glow(FERRIS.x, FERRIS.y, 320, 0.35 * n, '255,160,220');
    glow(7005, 1900, 140, 0.5 * n, '255,240,190');
    if (onScreen(7005 - 900, 1700, 1800, 900)) { const a = t * 0.8; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,245,200,${0.18 * n})`; ctx.beginPath(); ctx.moveTo(sx(7005), sy(1880)); ctx.lineTo(sx(7005 + Math.cos(a) * 1400 - 120), sy(1880 + Math.sin(a) * 500 + 300)); ctx.lineTo(sx(7005 + Math.cos(a) * 1400 + 120), sy(1880 + Math.sin(a) * 500 + 420)); ctx.fill(); ctx.restore(); }
    for (const b of BUILDINGS) if (onScreen(b.x, b.y, b.w, b.h)) glow(b.door, b.y + b.h, 140, 0.35 * n);
    for (const y of [1145, 1395]) for (let x = 2700; x < 3450; x += 120) glow(x, y, 120, 0.3 * n, '255,200,150');
    glow(HOTEL_BALCONY.x, HOTEL_BALCONY.y - 60, 170, 0.45 * n, '255,190,210');
  }

  // hearts over the girls who have time for you, names, and the prompt
  if (state.started && !state.ended) {
    for (const c of Object.values(CRUSHES)) {
      const p = crushPos(c);
      if (!here(p)) continue;
      const show = state.missing === c.id || (isFinal() ? c.id === topCrush()?.id : sceneReady(c) && c.id !== 'mira');
      if (show && near?.id !== c.id) heartMark(p.x, p.y, t);
    }
    // a heart over a door when a girl inside has time for you
    if (!state.room && afterSchool() && !isFinal()) {
      for (const b of BUILDINGS) if (b.room && Object.entries(INSIDE_SPOT).some(([id, [rk]]) => rk === b.room && sceneReady(CRUSHES[id])) && near?.id !== `in-${b.room}`) heartMark(b.door, b.y + b.h + 10, t);
    }
    for (const m of interactables()) {
      if (m.kind !== 'door' && Math.hypot(m.x - state.x, m.y - state.y) < 300 && near?.id !== m.id) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,15,40,0.75)'; ctx.font = `800 ${11 * S}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText(m.who.name, sx(m.x), sy(m.y + 16)); text(m.who.name, m.x, m.y + 16, 11, m.kind === 'thing' ? '#ffe9a8' : 'rgba(255,255,255,0.95)'); }
    }
    if (near && !state.busy) bubble(near.x, near.y, `${touch ? '' : 'E · '}${near.who.name}`, t, near.kind === 'crush' ? '#e8417a' : near.kind === 'door' ? '#3a8a5a' : near.kind === 'thing' ? '#c8780a' : '#3a5aa8');
    goalArrow(t);
    drawMinimap();
  }
  if (!inside) petalsOutside(dt, t);
  drawStage(t);
  fx.update(dt, state.started);
  requestAnimationFrame(frame);
}

/** cherry petals drifting near the cherry trees: the courtyard and the park */
const petals = [];
function petalsOutside(dt, t) {
  const mx = camX + viewW() / 2, my = camY + viewH() / 2;
  const nearArea = (x0, y0, x1, y1) => clamp(1 - Math.max(x0 - mx, mx - x1, y0 - my, my - y1, 0) / 500);
  const amount = Math.max(nearArea(40, 590, 1460, 890), nearArea(1480, 1070, 2640, 1720));
  const want = Math.round((reduced ? 14 : 50) * amount);
  while (petals.length < want) petals.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.6, vx: 25 + Math.random() * 35, vy: 25 + Math.random() * 30, r: (3 + Math.random() * 3) * Math.max(S, 0.8), rot: Math.random() * 6, spin: Math.random() * 4 - 2, flip: Math.random() * 6 });
  ctx.fillStyle = 'rgba(255,196,216,0.92)';
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    p.x += (p.vx + Math.sin(t + i) * 18) * dt; p.y += p.vy * dt; p.rot += p.spin * dt; p.flip += dt * 3;
    if (p.y > H || p.x > W + 20) { if (petals.length > want) { petals.splice(i, 1); continue; } p.x = Math.random() * W - 60; p.y = -20; }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.cos(p.flip), 1);
    ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/* --------------------------------------------------------- start & select */
const track = new Audio(MUSIC_URL);
track.loop = true;
track.volume = 0;
function fadeTrack(to, ms = 2500) {
  const from = track.volume, start = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - start) / ms);
    track.volume = from + (to - from) * k;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function buildRoster() {
  const roster = $('roster');
  const px = Math.round(110 * Math.min(window.devicePixelRatio || 1, 2));
  for (const f of FRIENDS) {
    const b = document.createElement('button');
    b.type = 'button';
    const cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const paint = () => { const c2 = cv.getContext('2d'); c2.clearRect(0, 0, px, px); drawCharacter(c2, px, px, f.look, artFor(f.name), { expr: 'normal', t: 1, seed: 1, fill: 1.05 }); };
    paint();
    artFor(f.name).addEventListener('load', paint);
    const name = document.createElement('b');
    name.textContent = f.name;
    const role = document.createElement('small');
    role.textContent = f.role;
    b.append(cv, name, role);
    b.addEventListener('click', () => pick(f));
    roster.append(b);
  }
}

async function pick(f) {
  state.me = f;
  $('select').hidden = true;
  $('hud').hidden = false;
  $('skip').hidden = false;
  if (touch) $('pad').hidden = false;
  state.started = true;
  state.room = 'school'; state.x = 260; state.y = 580;
  snapCamera();
  // the whole squad gathers in the classroom for the pact
  friendsHere = FRIENDS.filter((x) => x !== f).map((x, i) => ({ f: x, room: 'school', x: 60 + (i % 6) * 78, y: 520 + Math.floor(i / 6) * 34 - (i % 2) * 6, face: i % 2 ? -1 : 1 }));
  updateHud();
  await introCard(f, `${f.role} · our protagonist`);
  await eyecatch();
  const me = f.name;
  await say('', 'Seven days before college. Class 12-A, Monday morning.');
  await say(other('Ghanim', 'Lindan'), 'Alright, everyone. The pact. Say it with me.');
  await say(other('Ghiffy', 'Arkan'), 'EVERYONE IMPRESSES A GIRL BEFORE COLLEGE!', 'happy', 'shock');
  await say(other('Aboi', 'Zubair'), 'And whoever doesn’t…');
  await say(other('Hamzah', 'Qai'), '…treats the whole squad to bakso. Extra meatballs.', 'smug');
  await say(other('Lindan', 'Nizam'), `${me}, you go first. Don’t make us eat for free. …Actually, do.`);
  await say(me, '…Why does this feel like a trap?', 'annoyed', 'sweat');
  await say('', 'You see the whole town from above: walk with the arrow keys or WASD, anywhere you like. Each day lasts nine minutes, from 07:00 to 21:00. Talk to anyone, anytime: a ♥ over a girl means she has time for you today. After 15:00 everyone heads into town — and some girls are INSIDE the shops: walk up to a door and press ↑ or E to go in.');
  await say('', 'HOW TO WIN: impress one girl until she’s at ♥♥ (4 points) — her favourite answers give +2. On Sunday at 18:00 she waits on the hotel balcony: show her the real you there. Fewer than ♥♥ = bakso for everyone.');
  if (profile.guest) await say('', 'Tip: sign in on the title screen (👤) to keep your money, pets, followers and records — and to continue your game later.');
  await say('', `New: you have ${rp(profile.money)}. Earn more with jobs (Kopi Senja), fishing and your laptop at home; spend it on gifts and pets. Press P for your phone (TokTok stunts) and M for the map.`);
  closeDialog();
  placeFriends();
  $('phone-btn').hidden = false;
  updateNetLine();
  autosave();
  state.busy = false;
}

function startMusic() {
  $('sound').hidden = false;
  song.start();
  track.play().then(() => fadeTrack(0.65)).catch(() => {
    song.music = true; // no recording: play the built-in song
    song.ctx && song.ctx.close();
    song.ctx = null;
    song.start();
  });
}
$('start').addEventListener('click', (e) => {
  e.currentTarget.blur();
  $('intro').classList.add('gone');
  startMusic();
  opening().then(() => { $('select').hidden = false; showcase = null; });
});

/* --------------------------------------------- test scenes (title screen) */
function buildTest() {
  const me = $('t-me'), cr = $('t-crush');
  for (const f of FRIENDS) me.add(new Option(f.name, f.name));
  for (const c of Object.values(CRUSHES)) cr.add(new Option(c.secret ? `${c.name} (secret)` : c.name, c.id));
  $('test-open').addEventListener('click', () => { $('test').hidden = false; });
  $('test-close').addEventListener('click', () => { $('test').hidden = true; });
  for (const b of $('test').querySelectorAll('[data-t]')) b.addEventListener('click', () => testRun(b.dataset.t));
}
async function testRun(mode) {
  const f = FRIENDS.find((x) => x.name === $('t-me').value);
  const c = CRUSHES[$('t-crush').value];
  $('test').hidden = true;
  $('intro').classList.add('gone');
  startMusic();
  showcase = null;
  state.me = f;
  state.started = true;
  state.busy = true;
  $('hud').hidden = false;
  $('skip').hidden = false;
  if (touch) $('pad').hidden = false;
  state.met.add(c.id);
  state.last = c.id;
  const at = (day, clock, pos) => {
    state.day = day; state.clock = clock; lastHour = Math.floor(clock);
    state.room = pos.room || null; state.x = pos.x; state.y = pos.y; state.face = 1;
    snapCamera();
    placeFriends();
    updateHud();
  };
  if (mode !== 'quiz') state.asked = new Set([...Array(DAYS.length * Q_PER_DAY).keys()]); // no questions in tests
  $('phone-btn').hidden = false;
  updateNetLine();
  const girl = c.secret ? CRUSHES.ana : c; // Mira never needs saving
  if (mode === 'roam') { at(0, DAY_START, { room: 'school', x: 260, y: 580 }); toast('Test · free roam, Monday morning'); }
  else if (mode === 'town') {
    const s2 = INSIDE_SPOT[c.id] || TOWN_SPOT[c.id] || [null, 1560, 860];
    at(c.secret ? 2 : 1, SCHOOL_OUT + 0.1, { room: s2[0], x: s2[1] - 110, y: s2[2] + 60 });
    toast(INSIDE_SPOT[c.id] ? `Test · inside ${ROOMS[INSIDE_SPOT[c.id][0]].label}` : 'Test · after school in town');
  }
  else if (/^bully[123]$/.test(mode)) {
    const n = +mode.slice(5) - 1, F = FIGHTS[n];
    const girl = c.secret ? CRUSHES.ana : c;
    state.met.add(girl.id); state.aff[girl.id] = 2; state.last = girl.id;
    for (const f of FIGHTS.slice(0, n)) state.fightsDone.add(f.foe);
    state.wins = n;
    const start = { back: { x: 400, y: 700 }, station: { x: 3100, y: 960 }, roof: { x: 1370, y: 620 } }[F.place];
    at(F.day, SCHOOL_OUT + 0.7, start);
    state.asked = new Set([...Array(DAYS.length * Q_PER_DAY).keys()]); // no questions during the test
    roadDay = state.day;
    await missingAlert(girl, n);
  }
  else if (mode.startsWith('mg-')) {
    const kind = mode.slice(3);
    state.met.add(girl.id); state.aff[girl.id] = 1;
    if (kind === 'pets') { at(1, SCHOOL_OUT + 0.5, { room: 'pets', x: 360, y: 400 }); toast('Test · the pet shop: walk to a pet and press E'); }
    else if (kind === 'laptop') { at(1, SCHOOL_OUT + 0.5, { room: `house-${f.name}`, x: 435, y: 450 }); toast('Test · your laptop: press E'); }
    else {
      const spotFor = { saman: { x: 620, y: 740 }, barista: { room: 'cafe', x: 100, y: 290 }, fishing: { x: DOCK.x + 35, y: DOCK.y + 190 }, basketball: { x: 3560, y: 360 }, stunt: { x: 1600, y: 960 } }[kind];
      at(1, 10, spotFor);
      closeDialog(); state.busy = false;
      if (kind === 'stunt') await openPhone(); else { state.busy = true; await useThing(THINGS.find((x) => x.game === kind)); closeDialog(); }
    }
  }
  else if (mode === 'quiz') {
    at(0, 8.4, { room: 'school', x: 260, y: 580 });
    for (let n = 0; n < 4; n++) { await questionTime(n); await wait(400); }
    state.asked = new Set([0, 1, 2, 3]);
    toast(`Your SOUL so far: ${SOULS[topSoul()].name}`);
  }
  else if (mode === 'inside') { at(1, SCHOOL_OUT + 0.5, { x: 1600, y: 960 }); roadDay = state.day; toast('Test · walk to the café door and press E'); }
  else if (mode === 'scene') {
    const s3 = SCHOOL_SPOT[c.id] || ['school', 400, 500];
    at(c.secret ? 2 : 1, 9, { room: s3[0], x: s3[1] - 100, y: s3[2] + 60 });
    await introCard(c);
    for (let n = 0; n < 3; n++) {
      const gain = await SCENES[c.id][n](c, f.name);
      toast(`${c.name} ${gain ? `♥ +${gain}` : '…'}`);
      closeDialog();
      await addAff(c, gain);
      await wait(1100);
    }
    state.scene[c.id] = 3;
    state.seenDay[c.id] = state.day;
  } else if (mode === 'road') {
    state.met.add(girl.id);
    at(1, 16, { x: 2200, y: WALK_Y });
    await wait(700);
    startRoadEvent(girl);
    return;
  } else if (mode === 'prom') {
    state.aff[c.id] = MAX_AFF;
    at(LAST_DAY, PROM + 0.02, { x: HOTEL_BALCONY.x - 60, y: HOTEL_BALCONY.y + 50 });
    await finalAfternoon();
  } else if (mode === 'happy') {
    state.aff[c.id] = MAX_AFF;
    at(LAST_DAY, PROM + 0.5, { ...HOTEL_BALCONY });
    if (c.secret) await crazyEnd(c); else happyEnd(c);
    return;
  } else if (mode === 'bakso') {
    at(LAST_DAY, DAY_END - 0.01, { ...HOTEL_BALCONY });
    await baksoEnd(c.secret ? null : c);
    return;
  } else if (mode === 'yandere') {
    state.met.add('mira');
    at(LAST_DAY, PROM + 0.5, { ...HOTEL_BALCONY });
    await crazyEnd(CRUSHES.mira);
    return;
  }
  closeDialog();
  updateHud();
  state.busy = false;
}

const soundBtn = $('sound');
soundBtn.addEventListener('click', () => {
  const on = soundBtn.getAttribute('aria-pressed') === 'true';
  soundBtn.setAttribute('aria-pressed', String(!on));
  soundBtn.setAttribute('aria-label', on ? 'Play music' : 'Mute music');
  song.setMuted(on);
  fadeTrack(on ? 0 : 0.65, 400);
});
$('replay').addEventListener('click', () => location.reload());
$('again').addEventListener('click', () => location.reload());

window.addEventListener('resize', resize);
resize();
for (const n of [...FRIENDS.map((f) => f.name), ...Object.values(CRUSHES).map((c) => c.name)]) { artFor(n); spriteFor(n); frameFor(n, 'walk'); frameFor(n, 'run'); }
buildRoster();
buildTest();
requestAnimationFrame(frame);
