// Cálculos puros, sin DOM: tipos, PC, daño en incursión, PvP, importación y análisis de la colección.
// Lo usan la app (app.js) y las pruebas (test.mjs).

let D, BY, BYDEX, MEGAS, NAMES, MOVE_BY_NAME, raidRanks;
const useCache = new Map();
const prodCache = new Map();

export const norm = (s) =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const LEAGUES = [
  { cap: 1500, n: 'Liga Super', re: /great/i },
  { cap: 2500, n: 'Liga Ultra', re: /ultra/i },
  { cap: 10000, n: 'Liga Master', re: /master/i },
];

export function init(data) {
  D = data;
  BY = Object.fromEntries(D.species.map((s) => [s.id, s]));
  BYDEX = {};
  MEGAS = {};
  raidRanks = null;
  useCache.clear();
  prodCache.clear();
  const names = new Map();
  const add = (name, s) => names.set(name, [...(names.get(name) || []), s]);
  for (const s of D.species) {
    (BYDEX[s.dex] ||= []).push(s);
    const [, base, form] = s.en.match(/^(.*?)(?: \((.+)\))?$/);
    s.ft = form ? norm(form).split(' ') : []; // palabras de la forma: ["mega","x"], ["hisuian"]…
    add(norm(base), s);
  }
  for (const s of D.species) {
    if (!s.ft.length && !names.has(norm(s.n))) names.set(norm(s.n), names.get(norm(s.en))); // nombre en español
    if (!s.mg) continue;
    const base = BYDEX[s.dex].filter((b) => !b.mg && s.id.startsWith(b.id + '_')).sort((a, b) => b.id.length - a.id.length)[0];
    if (base) { (MEGAS[base.id] ||= []).push(s); s.base = base.id; }
  }
  NAMES = [...names].sort((a, b) => b[0].length - a[0].length);
  MOVE_BY_NAME = {};
  for (const [id, m] of Object.entries(D.moves)) for (const k of [m.en, m.n, id]) MOVE_BY_NAME[norm(k)] ??= id;
}

export const species = (id) => BY[id];
export const move = (id) => D.moves[id];
export const megasOf = (sp) => MEGAS[sp.id] || [];

// ---------- Tipos ----------
export const TYPES = ['normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', 'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark', 'fairy'];
// atacante: [muy eficaz, poco eficaz, sin efecto en la saga principal]
const CHART = {
  normal: [[], ['rock', 'steel'], ['ghost']],
  fighting: [['normal', 'rock', 'steel', 'ice', 'dark'], ['flying', 'poison', 'bug', 'psychic', 'fairy'], ['ghost']],
  flying: [['fighting', 'bug', 'grass'], ['rock', 'steel', 'electric'], []],
  poison: [['grass', 'fairy'], ['poison', 'ground', 'rock', 'ghost'], ['steel']],
  ground: [['poison', 'rock', 'steel', 'fire', 'electric'], ['bug', 'grass'], ['flying']],
  rock: [['flying', 'bug', 'fire', 'ice'], ['fighting', 'ground', 'steel'], []],
  bug: [['grass', 'psychic', 'dark'], ['fighting', 'flying', 'poison', 'ghost', 'steel', 'fire', 'fairy'], []],
  ghost: [['ghost', 'psychic'], ['dark'], ['normal']],
  steel: [['rock', 'ice', 'fairy'], ['steel', 'fire', 'water', 'electric'], []],
  fire: [['bug', 'steel', 'grass', 'ice'], ['rock', 'fire', 'water', 'dragon'], []],
  water: [['ground', 'rock', 'fire'], ['water', 'grass', 'dragon'], []],
  grass: [['ground', 'rock', 'water'], ['flying', 'poison', 'bug', 'steel', 'fire', 'grass', 'dragon'], []],
  electric: [['flying', 'water'], ['grass', 'electric', 'dragon'], ['ground']],
  psychic: [['fighting', 'poison'], ['steel', 'psychic'], ['dark']],
  ice: [['flying', 'ground', 'grass', 'dragon'], ['steel', 'fire', 'water', 'ice'], []],
  dragon: [['dragon'], ['steel'], ['fairy']],
  dark: [['ghost', 'psychic'], ['fighting', 'dark', 'fairy'], []],
  fairy: [['fighting', 'dragon', 'dark'], ['poison', 'steel', 'fire'], []],
};
export const eff = (atkType, defTypes) =>
  defTypes.reduce((m, d) => {
    const [se, nve, imm] = CHART[atkType];
    return m * (se.includes(d) ? 1.6 : nve.includes(d) ? 0.625 : imm.includes(d) ? 0.390625 : 1);
  }, 1);
export const weaknesses = (types) =>
  TYPES.map((t) => ({ t, x: eff(t, types) })).filter((w) => w.x > 1).sort((a, b) => b.x - a.x);

// ---------- Nombres ----------
const ALT = { alolan: 'alola', galarian: 'galar', hisuian: 'hisui', paldean: 'paldea' };
const pickForm = (list, text) => {
  const has = (tok) => text.includes(` ${tok} `) || (ALT[tok] && text.includes(` ${ALT[tok]} `));
  const fits = list.filter((s) => s.ft.every(has)).sort((a, b) => b.ft.length - a.ft.length);
  return fits[0] || list[0];
};

// Especies nombradas en un texto ("Mega Charizard X in Mega Raids" → Charizard (Mega X)), en orden de aparición.
export function findSpecies(text) {
  const t = ` ${norm(text)} `;
  const hits = [];
  for (const [base, list] of NAMES) {
    const i = t.indexOf(` ${base} `);
    if (i < 0 || hits.some((h) => i < h.i + h.len && h.i < i + base.length + 1)) continue; // dentro de un nombre más largo
    hits.push({ i, len: base.length + 1, sp: pickForm(list, t) });
  }
  return hits.sort((a, b) => a.i - b.i).map((h) => h.sp);
}

const resolveSpecies = (dex, name, form) => {
  const list = (BYDEX[dex] || []).filter((s) => !s.mg);
  if (!list.length) return findSpecies(`${form || ''} ${name || ''}`)[0];
  return pickForm(list, ` ${norm(`${form || ''} ${name || ''}`)} `);
};

// ---------- PC y estadísticas ----------
export const cpmAt = (lvl) => D.cpm[Math.round((Math.min(Math.max(lvl, 1), 51) - 1) * 2)];
export const calcCP = (sp, a, d, s, lvl) =>
  Math.max(10, Math.floor(((sp.a + a) * Math.sqrt(sp.d + d) * Math.sqrt(sp.s + s) * cpmAt(lvl) ** 2) / 10));
const stats = (sp, m, lvl = m.lvl) => {
  const c = cpmAt(lvl);
  return { a: (sp.a + m.a) * c * (m.sh ? 1.2 : 1), d: (sp.d + m.d) * c * (m.sh ? 5 / 6 : 1), hp: Math.max(10, Math.floor((sp.s + m.s) * c)), t: sp.t };
};

export function dustCost(m, target) {
  let sum = 0;
  for (let l = m.lvl; l < target; l += 0.5) sum += D.dust[Math.min(Math.floor(l), D.dust.length) - 1];
  return Math.round(sum * (m.sh ? 1.2 : m.pu ? 0.9 : 1) * (m.lu ? 0.5 : 1));
}

// ---------- Incursiones ----------
const TIER_CPM = { 1: 0.5974, 3: 0.73, 5: 0.79 };

export function makeBoss(sp, tier = sp.k || sp.mg ? 5 : 3) {
  const c = TIER_CPM[tier] || 0.79;
  const atk = (sp.a + 15) * c;
  const fast = sp.fm.map((f) => D.moves[f]);
  const charged = sp.cm.map((ch) => D.moves[ch]);
  // Daño por segundo que recibe un atacante: media de los ciclos rápido + cargado del jefe (≈2 s de pausa entre ataques).
  // El golpe de cada ataque se calcula una vez por atacante, no una por combinación: esta cuenta se repite miles de veces.
  const y = (att) => {
    if (!fast.length || !charged.length) return 900 / att.d;
    const hit = (m) => Math.floor(0.5 * m.p * (atk / att.d) * (sp.t.includes(m.t) ? 1.2 : 1) * eff(m.t, att.t)) + 1;
    const fh = fast.map(hit);
    const ch = charged.map(hit);
    let sum = 0;
    for (let i = 0; i < fast.length; i++)
      for (let j = 0; j < charged.length; j++) {
        const n = charged[j].e / Math.max(fast[i].e, 1);
        sum += (n * fh[i] + ch[j]) / (n * (fast[i].d + 2) + charged[j].d + 2);
      }
    return sum / (fast.length * charged.length);
  };
  return { sp, t: sp.t, def: (sp.d + 15) * c, y };
}

// DPS de ciclo y aguante (fórmula "comprehensive DPS" de GamePress). er = (DPS³·TDO)^¼ ordena atacantes.
// shortcut: es una estimación sin esquivar, clima ni amistad; para clavar tiempos haría falta un simulador de combate.
export function dps(att, F, C, boss, y) {
  const hit = (m) =>
    Math.floor(0.5 * m.p * (att.a / boss.def) * (att.t.includes(m.t) ? 1.2 : 1) * (boss.weak ? (m.t === boss.weak ? 1.6 : 1) : eff(m.t, boss.t))) + 1;
  const fdps = hit(F) / F.d;
  const feps = F.e / F.d;
  const cdps = hit(C) / C.d;
  // Un ataque de una sola barra desperdicia la energía que sigue entrando cuando ya está llena.
  const ceps = (C.e >= 100 ? C.e + 0.5 * F.e + 0.5 * y * C.d : C.e) / C.d;
  const cycle = (fdps * ceps + cdps * feps) / (ceps + feps);
  const d = Math.max(fdps, cycle + ((cdps - fdps) / (ceps + feps)) * (0.5 - (0.5 * C.e + 0.5 * F.e) / att.hp) * y);
  const tdo = (d * att.hp) / y;
  return { dps: d, tdo, er: (d ** 3 * tdo) ** 0.25 };
}

function bestSet(sp, att, boss, { elite = true, fast, charged } = {}) {
  const pool = (given, all) => {
    if (given?.length) return given;
    const open = all.filter((m) => elite || !sp.el.includes(m));
    return open.length ? open : all;
  };
  const y = boss.y(att);
  let best = null;
  for (const f of pool(fast, sp.fm))
    for (const c of pool(charged, sp.cm)) {
      const r = dps(att, D.moves[f], D.moves[c], boss, y);
      if (!best || r.er > best.er) best = { ...r, f, c };
    }
  return best;
}

// Con los ataques que tiene ahora; si el archivo no los trae, se asume su mejor combinación normal.
const scoreMon = (m, boss, sp) =>
  bestSet(sp, stats(sp, m), boss, {
    elite: false,
    fast: sp.fm.includes(m.f) ? [m.f] : null,
    charged: [m.c1, m.c2].filter((c) => sp.cm.includes(c)),
  });

const family = (sp, depth = 0) => [sp, ...(depth > 4 ? [] : sp.ev.flatMap((e) => (BY[e] ? family(BY[e], depth + 1) : [])))];
const FINALS = new Map(); // las evoluciones finales de cada especie no cambian: se calculan una vez
const finals = (sp) => FINALS.get(sp) || FINALS.set(sp, family(sp).filter((f) => f !== sp && !f.ev.length)).get(sp);
export const root = (sp) => {
  for (let i = 0; i < 5 && BY[sp.pa]; i++) sp = BY[sp.pa];
  return sp;
};
export const sameLine = (sp) => new Set(family(root(sp)).map((f) => f.id));

// Mejor equipo del jugador contra un jefe: una mega como máximo, avisos de MT y de evoluciones que entrarían.
// Con miles de Pokémon no se puede calcular todo de todos: solo se calcula a quien puede entrar en el equipo (o megaevolucionar,
// o evolucionar hasta entrar). Al resto lo descarta una cota: lo que rendiría esa especie con IV perfectos y el nivel redondeado hacia arriba.
export function raidTeam(boss, mons, size = 6) {
  // Contra un jefe de typeBoss solo cuentan los que atacan con ese tipo.
  const fits = (s) => !boss.weak || D.moves[s.c].t === boss.weak;
  const caps = new Map();
  const capAt = (sp, lvl, sh) => {
    const key = `${sp.id}|${lvl}|${sh ? 1 : 0}`;
    let v = caps.get(key);
    // El 5 % de margen cubre que, con esta fórmula, algo menos de defensa puede rendir un pelo más. Sin ataques conocidos no rinde nada.
    if (v === undefined) caps.set(key, (v = (bestSet(sp, stats(sp, { a: 15, d: 15, s: 15, lvl, sh }), boss)?.er || 0) * 1.05));
    return v;
  };
  // Primero la cota al nivel máximo, que vale para todos los de la especie; solo si esa no basta para descartarlo se afina con su nivel.
  const cap = (sp, m, bar) => {
    const top = capAt(sp, 51, m.sh);
    return top <= bar ? top : capAt(sp, Math.ceil(m.lvl / 5) * 5, m.sh);
  };
  const rows = [];
  const byMon = new Map();
  const best = []; // lo que rinden los `size` mejores hasta ahora, de más a menos
  let floor = 0; // el último de ellos: quien no puede superarlo, no entra
  let megaBest = 0;
  // De más a menos PC: los fuertes suben el listón pronto y casi todos los demás se descartan sin calcular.
  for (const m of [...mons].sort((a, b) => b.cp - a.cp)) {
    const sp = BY[m.sp];
    if (!sp?.fm.length || !sp.cm.length) continue;
    const megas = m.sh ? [] : megasOf(sp); // los Pokémon oscuros no pueden megaevolucionar
    if (cap(sp, m, floor) <= floor && !megas.some((mg) => cap(mg, m, megaBest) > megaBest)) continue;
    const row = { m, sp, ...scoreMon(m, boss, sp) };
    byMon.set(m, row);
    if (!fits(row)) continue;
    for (const mg of megas) {
      const s = scoreMon(m, boss, mg);
      if (fits(s) && (!row.mega || s.er > row.mega.er)) row.mega = { sp: mg, ...s };
    }
    if (row.mega) megaBest = Math.max(megaBest, row.mega.er);
    rows.push(row);
    best.push(row.er);
    best.sort((a, b) => b - a).splice(size);
    if (best.length === size) floor = best[size - 1];
  }
  rows.sort((a, b) => b.er - a.er);
  const megaRow = rows.filter((r) => r.mega).sort((a, b) => b.mega.er - a.mega.er)[0];
  // Si otra MT le vendría mejor: solo hace falta saberlo de quien puede acabar en el equipo.
  for (const row of new Set([...rows.slice(0, size), ...(megaRow ? [megaRow] : [])])) {
    const att = stats(row.sp, row.m);
    const tm = bestSet(row.sp, att, boss, { elite: false });
    const etm = bestSet(row.sp, att, boss);
    if (tm.er > row.er * 1.1) row.tm = tm;
    else if (etm.er > row.er * 1.15) row.tm = { ...etm, elite: true };
  }
  let team = rows.slice(0, size);
  let mega = null;
  if (megaRow && megaRow.mega.er > (team[size - 1]?.er ?? 0)) {
    mega = { ...megaRow, ...megaRow.mega, base: megaRow.sp, isMega: true };
    team = [mega, ...rows.filter((r) => r !== megaRow).slice(0, size - 1)].sort((a, b) => b.er - a.er);
  }
  const last = team.length === size ? team[size - 1].er : 0;
  const inTeam = new Set(team.map((r) => r.m));
  // Los que entrarían en el equipo si evolucionasen.
  const evos = [];
  for (const m of mons) {
    const sp = BY[m.sp];
    if (inTeam.has(m) || !sp?.fm.length || !sp.cm.length) continue;
    let evo = null;
    for (const e of finals(sp)) {
      if (cap(e, m, last) <= last) continue;
      const s = bestSet(e, stats(e, m), boss, { elite: false });
      if (fits(s) && (!evo || s.er > evo.er)) evo = { sp: e, ...s };
    }
    if (!evo || evo.er <= last) continue;
    const row = byMon.get(m) || { m, sp, ...scoreMon(m, boss, sp) };
    if (fits(row)) evos.push({ ...row, evo });
  }
  const seen = new Set();
  const evolve = evos.sort((a, b) => b.evo.er - a.evo.er).filter((r) => !seen.has(r.evo.sp.id) && seen.add(r.evo.sp.id)).slice(0, 3);
  return { team, mega, evolve };
}

// Jefe ficticio débil solo a un tipo: sirve para ordenar atacantes de ese tipo.
export const typeBoss = (type) => ({ t: [], weak: type, def: 180, y: (a) => 900 / a.d });
export const allSpecies = () => D.species;

const PERFECT = { a: 15, d: 15, s: 15, lvl: 40 };

// Los mejores del juego contra un jefe (nivel 40, IV perfectos): referencia y vista sin colección.
export function genericCounters(boss, n = 6) {
  const all = [];
  for (const sp of D.species) {
    if (!sp.fm.length || !sp.cm.length) continue;
    for (const sh of sp.sh && !sp.mg ? [0, 1] : [0]) all.push({ sp, sh, ...bestSet(sp, stats(sp, { ...PERFECT, sh }), boss) });
  }
  all.sort((a, b) => b.er - a.er);
  return { mega: all.find((r) => r.sp.mg), top: all.filter((r) => !r.sp.mg).slice(0, n) };
}

// Puesto de cada especie entre los atacantes de cada tipo (megas y oscuros incluidos).
function buildRaidRanks() {
  const lists = {};
  for (const sp of D.species) {
    if (!sp.fm.length || !sp.cm.length) continue;
    for (const sh of sp.sh && !sp.mg ? [0, 1] : [0]) {
      const att = stats(sp, { ...PERFECT, sh });
      for (const type of new Set(sp.cm.map((c) => D.moves[c].t))) {
        const boss = { t: [], weak: type, def: 180, y: (a) => 900 / a.d };
        const best = bestSet(sp, att, boss, { charged: sp.cm.filter((c) => D.moves[c].t === type) });
        (lists[type] ||= []).push({ key: sp.id + (sh ? '_shadow' : ''), er: best.er, mg: sp.mg });
      }
    }
  }
  const out = {};
  for (const [type, list] of Object.entries(lists)) {
    list.sort((a, b) => b.er - a.er);
    const ref = list.find((r) => !r.mg).er; // las megas van aparte: solo cabe una por equipo
    list.forEach((r, i) => {
      const cur = { type, rank: i + 1, rel: r.er / ref };
      const old = out[r.key];
      if (!old || gradeNum(cur) > gradeNum(old) || (gradeNum(cur) === gradeNum(old) && cur.rel > old.rel)) out[r.key] = cur;
    });
  }
  return out;
}

// good: de los mejores de su tipo · ok: sirve · null: no destaca
export const raidGrade = (r) => (!r ? null : r.rank <= 12 && r.rel >= 0.8 ? 'good' : r.rank <= 30 && r.rel >= 0.7 ? 'ok' : null);
const gradeNum = (r) => ({ good: 2, ok: 1 })[raidGrade(r)] || 0;
export const pvpGrade = (r) => (!r ? null : r.rank <= 30 ? 'good' : r.rank <= 100 ? 'ok' : null);

// Para qué sirve una especie y lo que puede llegar a ser (evoluciones y megas).
export function usefulness(sp, sh = false) {
  const key = `${sp.id}|${sh ? 1 : 0}`;
  if (useCache.has(key)) return useCache.get(key);
  raidRanks ||= buildRaidRanks();
  const forms = family(sp);
  const suffix = sh ? '_shadow' : '';
  let raid = null;
  for (const f of [...forms, ...(sh ? [] : forms.flatMap(megasOf))]) {
    const r = raidRanks[f.id + (f.mg ? '' : suffix)];
    if (r && (!raid || r.rank < raid.rank)) raid = { ...r, sp: f };
  }
  const pvp = LEAGUES.map((lg) => {
    let best = null;
    for (const f of forms) {
      const r = D.pvp[lg.cap][f.id + suffix];
      if (r && (!best || r[0] < best.rank)) best = { ...lg, rank: r[0], sp: f, moves: r[2] };
    }
    return best;
  }).filter(Boolean);
  const out = { raid, pvp };
  useCache.set(key, out);
  return out;
}

export const topPvp = (cap, n = 6) =>
  Object.entries(D.pvp[cap]).slice(0, n * 2).map(([id, r]) => ({ sp: BY[id.replace(/_shadow$/, '')], sh: id.endsWith('_shadow'), rank: r[0] })).filter((r) => r.sp).slice(0, n);

// ---------- PvP: encaje de IV en una liga ----------
function bestLevel(sp, a, d, s, cap) {
  if (calcCP(sp, a, d, s, 1) > cap) return null;
  let lo = 0;
  let hi = 98; // medios niveles de 1 a 50
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (calcCP(sp, a, d, s, 1 + mid / 2) <= cap) lo = mid;
    else hi = mid - 1;
  }
  return 1 + lo / 2;
}
const statProd = (sp, a, d, s, lvl) => {
  const c = cpmAt(lvl);
  return (sp.a + a) * c * (sp.d + d) * c * Math.floor((sp.s + s) * c);
};
function maxProd(sp, cap) {
  const key = `${sp.id}|${cap}`;
  if (!prodCache.has(key)) {
    let max = 0;
    for (let a = 0; a < 16; a++)
      for (let d = 0; d < 16; d++)
        for (let s = 0; s < 16; s++) {
          const lvl = bestLevel(sp, a, d, s, cap);
          if (lvl) max = Math.max(max, statProd(sp, a, d, s, lvl));
        }
    prodCache.set(key, max);
  }
  return prodCache.get(key);
}
// pct: producto de estadísticas respecto a los IV óptimos de esa liga. null si ya se pasa del límite de PC.
export function pvpFit(sp, m, cap) {
  const lvl = bestLevel(sp, m.a, m.d, m.s, cap);
  if (lvl == null || (lvl < m.lvl && cap < 10000)) return null;
  return { lvl, cp: calcCP(sp, m.a, m.d, m.s, lvl), pct: (100 * statProd(sp, m.a, m.d, m.s, lvl)) / maxProd(sp, cap) };
}

// ---------- Importación (CSV de Poke Genie; tolera otras cabeceras parecidas) ----------
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0];
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c !== '')) rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') endRow();
    else if (ch !== '\r') cell += ch;
  }
  endRow();
  return rows;
}

const COLS = {
  name: ['name', 'pokemon'], form: ['form'], dex: ['pokemonnumber', 'nr', 'number', 'dex', 'pokedex'], cp: ['cp'],
  a: ['atkiv', 'attackiv', 'ativ', 'attack'], d: ['defiv', 'defenseiv', 'defense'], s: ['staiv', 'staminaiv', 'hpiv', 'stamina'],
  lvl: ['levelmin', 'level', 'lvl'], lvlMax: ['levelmax'], f: ['quickmove', 'fastmove'],
  c1: ['chargemove', 'chargedmove', 'chargemove1', 'specialmove'], c2: ['chargemove2', 'chargedmove2', 'specialmove2'],
  lu: ['lucky'], sh: ['shadowpurified', 'shadow'], fav: ['favorite', 'favourite'], shiny: ['shiny'],
};

export function importMons(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('El archivo está vacío.');
  const head = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const col = Object.fromEntries(Object.entries(COLS).map(([k, names]) => [k, head.findIndex((h) => names.includes(h))]));
  if ((col.name < 0 && col.dex < 0) || col.a < 0 || col.d < 0 || col.s < 0)
    throw new Error('No reconozco las columnas de este archivo. Necesito al menos el nombre o número del Pokémon y sus tres IV (Atk IV, Def IV, Sta IV).');
  const num = (v) => {
    const n = parseFloat(String(v ?? '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };
  const iv = (v) => (num(v) == null ? null : Math.min(15, Math.max(0, Math.round(num(v)))));
  const on = (v) => (num(v) ?? 0) > 0 || /^(true|yes|s[ií]|y)$/i.test(String(v ?? '').trim());
  const mons = [];
  const skipped = [];
  for (const r of rows.slice(1)) {
    const g = (k) => (col[k] < 0 ? undefined : r[col[k]]);
    const sp = resolveSpecies(num(g('dex')), g('name'), g('form'));
    const [a, d, s] = [iv(g('a')), iv(g('d')), iv(g('s'))];
    if (!sp || a == null || d == null || s == null) { skipped.push(g('name') || `#${g('dex')}`); continue; }
    const cp = num(g('cp'));
    const lo = num(g('lvl'));
    const hi = num(g('lvlMax')) ?? lo;
    let lvl = lo;
    // Sin nivel exacto se deduce del PC dentro del rango posible.
    if (cp && (lo == null || hi !== lo))
      for (let l = lo ?? 1; l <= (hi ?? 51); l += 0.5) if (calcCP(sp, a, d, s, l) === cp) { lvl = l; break; }
    lvl = Math.min(51, Math.max(1, Math.round((lvl ?? 20) * 2) / 2));
    const shv = String(g('sh') ?? '');
    const mv = (k) => MOVE_BY_NAME[norm(g(k))];
    mons.push({
      sp: sp.id, cp: cp ?? calcCP(sp, a, d, s, lvl), lvl, a, d, s, f: mv('f'), c1: mv('c1'), c2: mv('c2'),
      sh: num(shv) === 1 || /shadow|oscur/i.test(shv) ? 1 : undefined,
      pu: num(shv) === 2 || /purif/i.test(shv) ? 1 : undefined,
      lu: on(g('lu')) ? 1 : undefined, fav: on(g('fav')) ? 1 : undefined, shiny: col.shiny >= 0 ? +on(g('shiny')) : undefined,
    });
  }
  return { mons, skipped, hasShiny: col.shiny >= 0 };
}

// ---------- Lectura de pantalla ----------
// Lo que la app Android lee de la ficha del juego (nombre, PC, PS y las tres barras de la valoración) convertido en un Pokémon.
// El nombre no dice la forma (Alola, Galar…): vale la primera de ese número cuyo PC y PS cuadran con lo leído a algún nivel.
// Si no cuadra ninguna, la lectura estaba mal (o el nombre es un mote) y se descarta en vez de guardar un dato falso.
const hpOf = (sp, s, lvl) => Math.max(10, Math.floor((sp.s + s) * cpmAt(lvl)));
// Lo que la app Android necesita para reconocer sobre el juego un Pokémon ya guardado: «PC|PS|nombre», uno por línea;
// y «|1» o «|0» detrás si se sabe seguro si es variocolor, que en el almacén es lo único que separa a dos iguales en nombre y PC.
// Variocolor: 1 o 0, dicho por el almacén del juego o por un archivo (seguro); 2, solo una pista (destellos vistos en la ficha), que no separa a nadie.
const sure = (m) => m.shiny === 0 || m.shiny === 1;
export const knownLines = (mons) => mons.filter((m) => BY[m.sp]).map((m) => `${m.cp}|${hpOf(BY[m.sp], m.s, m.lvl)}|${BY[m.sp].n}${sure(m) ? `|${m.shiny}` : ''}`).join('\n');

// ¿Están las cifras de `part` dentro de `whole`, en ese orden? Es lo que queda a la vista de un PC cuando el Pokémon tapa alguna cifra.
const within = (part, whole) => {
  let i = 0;
  for (const c of whole) if (c === part[i]) i++;
  return i === part.length;
};

export function fromScan({ name, cp, hp, a, d, s, lucky, shiny, glint, fav, bg, date }) {
  const named = findSpecies(name)[0];
  if (!named) return null;
  // Lo que la ficha enseña sin palabras: variocolor, favorito, fondo especial y fecha de captura. Solo lo que la app manda:
  // una versión anterior no manda nada, y del variocolor puede mandar «no se sabe», que no es lo mismo que «no».
  const more = { ...(shiny != null ? { shiny: +!!shiny } : glint && { shiny: 2 }), ...(fav != null && { fav: fav ? 1 : undefined }), ...(bg != null && { bg: bg ? 1 : undefined }), ...(date && { date }) };
  const forms = BYDEX[named.dex].filter((x) => !x.mg).sort((x, y) => (y === named) - (x === named));
  const hidden = new Map(); // con los PS leídos: los PC posibles que conservan las cifras del leído
  for (const sp of forms)
    for (let lvl = 1; lvl <= 51; lvl += 0.5) {
      if (hp && hpOf(sp, s, lvl) !== hp) continue;
      const real = calcCP(sp, a, d, s, lvl);
      const mon = { sp: sp.id, cp: real, lvl, a, d, s, lu: lucky ? 1 : undefined, ...more };
      if (real === cp) return mon;
      if (hp && `${real}`.length > `${cp}`.length && within(`${cp}`, `${real}`)) hidden.set(`${sp.id} ${real}`, mon);
    }
  // A un Pokémon grande su propio dibujo le tapa cifras del PC. Si con sus PS y su valoración solo cabe un PC que las contenga, es ese.
  return hidden.size === 1 ? [...hidden.values()][0] : null;
}

// Une lo leído con la colección. Mismo Pokémon = mismos IV dentro de su línea evolutiva: así se reconoce al que has subido o evolucionado.
// Dos con los mismos IV (pasa: los de incursión se parecen mucho) se separan por lo que nunca cambia: la fecha de captura y si es variocolor,
// cuando los dos lo traen. La fecha puede llegar sin el año si no se leyó entero.
// shortcut: dos de la misma línea con IV, fecha y color idénticos se toman por uno solo, aunque uno lleve fondo especial o traje:
// el fondo se mide a ojo y el traje no se ve en ninguna pantalla. Separarlos por peso y altura si llega a molestar.
const sameDate = (a, b) => !a || !b || a.endsWith(b) || b.endsWith(a);
export function mergeScans(mons, scans) {
  const out = [...mons];
  const res = { mons: out, added: 0, updated: 0, same: 0, unknown: [] };
  for (const raw of scans) {
    const m = fromScan(raw);
    if (!m) { res.unknown.push(raw.name); continue; }
    const line = sameLine(BY[m.sp]);
    const twins = out.flatMap((x, i) => (x.a === m.a && x.d === m.d && x.s === m.s && line.has(x.sp) && sameDate(x.date, m.date) && (!sure(x) || !sure(m) || x.shiny === m.shiny) ? [i] : []));
    // Si hay varios, antes el que se sabe del mismo color que uno del que no se sabe.
    const i = twins.find((k) => sure(out[k]) && sure(m)) ?? twins[0];
    const old = out[i];
    if (!old) { out.push(m); res.added++; continue; }
    // Sin PS leídos, el nivel sale solo del PC y es una suposición: vale el que ya había.
    // Con ellos se fija, aunque el PC no cambie: venía de un archivo con el nivel aproximado, y sin el bueno el juego no lo reconoce como guardado.
    const guess = old.sp === m.sp && old.cp === m.cp && !raw.hp;
    // Al evolucionar cambian los ataques y no sabemos cuáles le han tocado.
    const next = { ...old, ...(old.sp === m.sp ? {} : { f: undefined, c1: undefined, c2: undefined }), ...m, lvl: guess ? old.lvl : m.lvl, lu: m.lu || old.lu, date: (old.date || '').length > (m.date || '').length ? old.date : m.date,
      ...(m.shiny === 2 && sure(old) && { shiny: old.shiny }) }; // una pista no pisa lo que ya se sabía seguro
    if (JSON.stringify(next) === JSON.stringify(old)) res.same++;
    else { out[i] = next; res.updated++; }
  }
  return res;
}

// ---------- Gestión de cuenta ----------
const CLASS = { l: 'legendario', y: 'singular', u: 'ultraente' };
const ivPct = (m) => Math.round(((m.a + m.d + m.s) / 45) * 100);
const group = (list, keyOf) => {
  const map = new Map();
  for (const x of list) {
    const k = keyOf(x);
    if (k != null) map.set(k, [...(map.get(k) || []), x]);
  }
  return [...map.values()];
};
export const evoCandy = (from, to) => {
  let sum = 0;
  for (let s = to; s && s !== from; s = BY[s.pa]) sum += BY[s.pa]?.cd || 0;
  return sum;
};

// Decide qué guardar y por qué; lo que no tiene ningún motivo para guardarse va a "transferir".
export function analyze(mons) {
  const rows = mons.filter((m) => BY[m.sp]).map((m) => {
    const sp = BY[m.sp];
    const use = usefulness(sp, m.sh);
    return { m, sp, use, iv: ivPct(m), raid: raidGrade(use.raid), keep: [], shield: m.lu ? 'con suerte' : m.fav ? 'favorito' : m.shiny ? 'shiny' : CLASS[sp.k] };
  });

  // Incursiones: los mejores ejemplares de cada línea útil (6 si es de las mejores de su tipo, 3 si no).
  const raidValue = (x) => 2 * x.m.a + x.m.d + x.m.s + x.m.lvl / 100;
  for (const g of group(rows, (x) => (x.raid ? x.use.raid.sp.id + (x.m.sh ? '|s' : '') : null))) {
    g.sort((a, b) => raidValue(b) - raidValue(a));
    g.slice(0, g[0].raid === 'good' ? 6 : 3).forEach((x, pos) => {
      if (pos === 0 || x.iv >= 73 || x.m.sh) x.keep.push({ kind: 'raid', pos, ...x.use.raid });
    });
  }

  // PvP: el que mejor encaja en cada liga para cada especie con puesto.
  const pvpBest = {};
  for (const lg of LEAGUES) {
    const cands = [];
    for (const x of rows) {
      const u = x.use.pvp.find((p) => p.cap === lg.cap);
      if (!pvpGrade(u)) continue;
      const fit = pvpFit(u.sp, x.m, lg.cap);
      if (fit) cands.push({ x, u, fit });
    }
    pvpBest[lg.cap] = [];
    for (const g of group(cands, (c) => c.u.sp.id + (c.x.m.sh ? '|s' : ''))) {
      g.sort((a, b) => b.fit.pct - a.fit.pct);
      g[0].x.keep.push({ kind: 'pvp', ...g[0].u, fit: g[0].fit });
      pvpBest[lg.cap].push({ ...g[0].x, u: g[0].u, fit: g[0].fit });
    }
    pvpBest[lg.cap].sort((a, b) => a.u.rank - b.u.rank);
  }

  // Siempre se conserva el mejor de cada especie y los IV perfectos (o casi, si la línea sirve para algo).
  for (const g of group(rows, (x) => x.sp.id + (x.m.sh ? '|s' : ''))) {
    g.sort((a, b) => b.iv - a.iv || b.m.lvl - a.m.lvl);
    g[0].keep.push({ kind: 'best' });
  }
  for (const x of rows) if (x.iv === 100 || (x.iv >= 91 && (x.raid || x.use.pvp.some(pvpGrade)))) x.keep.push({ kind: 'iv' });

  const transfer = rows
    .filter((x) => !x.shield && !x.keep.length)
    .map((x) => {
      const lg = x.use.pvp.find(pvpGrade);
      const why = x.raid ? 'Tienes mejores de su línea para incursiones' : lg ? `Tienes otro mejor para ${lg.n}` : 'Sin uso en incursiones ni en PvP, y tienes otro mejor';
      return { ...x, why };
    })
    .sort((a, b) => a.iv - b.iv);

  // Merece inversión para incursiones: el mejor de su línea (dos si la línea es de las mejores) o IV muy altos.
  const worth = (x, k) => k.pos < (x.raid === 'good' ? 2 : 1) || x.iv >= 91;
  const power = [];
  for (const x of rows) {
    const k = x.keep.find((r) => r.kind === 'raid');
    if (k && worth(x, k) && x.m.lvl < 40 && (x.iv >= 80 || x.shield || x.m.sh)) power.push({ ...x, goal: 'raid', k, target: 40, dust: dustCost(x.m, 40), order: k.rank });
    for (const p of x.keep.filter((r) => r.kind === 'pvp' && r.rank <= 60 && r.fit.pct >= 96 && (r.cap < 10000 || x.iv >= 93)))
      power.push({ ...x, goal: 'pvp', k: p, target: p.fit.lvl, dust: dustCost(x.m, p.fit.lvl), order: p.rank });
  }
  power.sort((a, b) => a.order - b.order || b.iv - a.iv);

  const evolve = [];
  for (const x of rows) {
    const done = new Set();
    for (const k of x.keep) {
      if (k.kind !== 'pvp' && !(k.kind === 'raid' && worth(x, k))) continue;
      const to = k.sp.mg ? BY[k.sp.base] : k.sp;
      if (!to || to === x.sp || done.has(to.id)) continue;
      done.add(to.id);
      evolve.push({ ...x, to, k, candy: evoCandy(x.sp, to), order: k.rank });
    }
  }
  evolve.sort((a, b) => a.order - b.order || b.iv - a.iv);

  return { total: rows.length, transfer, power, evolve, pvpBest };
}
