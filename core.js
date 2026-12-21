// Datos y estado: calendario, jefes actuales y colección. Las pantallas están en app.js y los cálculos en calc.js.
import * as C from './calc.js';
export { C };

const DUCK = 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/';
const ASSETS = 'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Images/';

// Todo texto que viene de fuera (calendario, CSV) pasa por aquí antes de entrar en el HTML.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const safeUrl = (u) => (/^https:\/\/[^\s"'()<>\\]+$/.test(u || '') ? u : '');
export const fmtN = (n) => Math.round(n).toLocaleString('es-ES');
export const fmtK = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} M` : n >= 10000 ? `${Math.round(n / 1000)}k` : fmtN(n));
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } },
};

export const TYPE_ES = { normal: 'Normal', fighting: 'Lucha', flying: 'Volador', poison: 'Veneno', ground: 'Tierra', rock: 'Roca', bug: 'Bicho', ghost: 'Fantasma', steel: 'Acero', fire: 'Fuego', water: 'Agua', grass: 'Planta', electric: 'Eléctrico', psychic: 'Psíquico', ice: 'Hielo', dragon: 'Dragón', dark: 'Siniestro', fairy: 'Hada' };
export const TYPE_COLOR = { normal: '#9fa19f', fighting: '#ff8000', flying: '#81b9ef', poison: '#9141cb', ground: '#915121', rock: '#afa981', bug: '#91a119', ghost: '#704170', steel: '#60a1b8', fire: '#e62829', water: '#2980ef', grass: '#3fa129', electric: '#fac000', psychic: '#ef4179', ice: '#3dcef3', dragon: '#5060e1', dark: '#624d4e', fairy: '#ef70ef' };
export const typeIcon = (t) => `${ASSETS}Types/POKEMON_TYPE_${t.toUpperCase()}.png`;

const FORM_ICON = [['mega_x', 'MEGA_X'], ['mega_y', 'MEGA_Y'], ['mega', 'MEGA'], ['primal', 'PRIMAL'], ['alolan', 'ALOLA'], ['galarian', 'GALARIAN'], ['hisuian', 'HISUIAN'], ['paldean', 'PALDEA'],
  ['hero', 'HERO'], ['crowned_sword', 'CROWNED_SWORD'], ['crowned_shield', 'CROWNED_SHIELD']]; // Zacian y Zamazenta: con y sin corona se ven distintos
// Icono de una especie y sus repuestos. Primero el de los archivos del juego, que viene recortado al contorno (el del calendario trae mucho margen
// y los Pokémon pequeños se ven diminutos), siempre que la forma sea segura; después el del calendario, LeekDuck (megas nuevas) y la especie base.
// `shiny`: la imagen del variocolor, si el juego la tiene; si no, cae a la normal.
const HOME = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/';
// `big`: para carátulas y fichas, donde el icono del juego (256 px) se queda corto, va primero el render grande; el icono queda de repuesto.
export function spriteUrl(sp, src, shiny, big) {
  const base = `${ASSETS}Pokemon/Addressable%20Assets/pm${sp.dex}.icon.png`;
  const form = FORM_ICON.find(([k]) => sp.id.endsWith('_' + k));
  // Las formas sin icono conocido (Origen, Tótem…) llevan paréntesis en el nombre inglés: para esas manda la imagen del calendario.
  const own = form ? base.replace('.icon', `.f${form[1]}.icon`) : !sp.en.includes('(') && base;
  const home = big && (sp.h ?? sp.dex);
  const chain = [...new Set([home && shiny && `${HOME}shiny/${home}.png`, home && `${HOME}${home}.png`, shiny && own && own.replace('.icon', '.s.icon'), own, safeUrl(src), form && `https://cdn.leekduck.com/assets/img/pokemon_icons/pm${sp.dex}.f${form[1]}.icon.png`, base].filter(Boolean))];
  return { src: chain[0], fb: chain.slice(1).join(' ') };
}

// ---------- Tipos de evento ----------
export const CATS = [
  { id: 'community', n: 'Día de la Comunidad', types: ['community-day'] },
  { id: 'raids', n: 'Incursiones', types: ['raid-battles', 'raid-hour', 'raid-day', 'raid-weekend', 'elite-raids'] },
  { id: 'spotlight', n: 'Hora destacada', types: ['pokemon-spotlight-hour', 'bonus-hour'] },
  { id: 'max', n: 'Dinamax', types: ['max-mondays', 'max-battles'] },
  { id: 'pvp', n: 'Liga de Combates', types: ['go-battle-league'] },
  { id: 'research', n: 'Investigación', types: ['research', 'timed-research', 'special-research', 'research-day', 'research-breakthrough', 'go-pass', 'choose-your-path'] },
  { id: 'event', n: 'Eventos', types: [] },
];
const catOf = (type) => CATS.find((c) => c.types.includes(type)) || CATS.at(-1);
const LABEL = { 'raid-hour': 'Hora de incursiones', 'raid-day': 'Día de incursiones', 'raid-weekend': 'Finde de incursiones', 'elite-raids': 'Incursiones élite', 'max-mondays': 'Lunes Max', 'max-battles': 'Combates Max', 'timed-research': 'Investigación temporal', 'special-research': 'Investigación especial', 'research-day': 'Día de investigación', 'go-pass': 'Pase GO', 'choose-your-path': 'Elige tu ruta', season: 'Temporada', 'pokemon-go-tour': 'GO Tour', 'bonus-hour': 'Hora de bonus', 'hatch-day': 'Día de eclosión', event: 'Evento' };

export const WHAT = {
  'community-day': 'Tres horas con un Pokémon en masa: shiny fácil y ataque exclusivo al evolucionar.',
  'raid-battles': 'Cambia el jefe de las incursiones.',
  'raid-hour': 'Una hora con el mismo jefe en casi todos los gimnasios.',
  'raid-day': 'Incursiones continuas del mismo jefe, con pases gratis extra.',
  'raid-weekend': 'Un fin de semana con el mismo jefe en casi todos los gimnasios.',
  'elite-raids': 'Incursiones de máxima dificultad, solo en persona y a horas fijas.',
  'pokemon-spotlight-hour': 'Una hora con un único Pokémon por todas partes y un bonus.',
  'bonus-hour': 'Una hora con un bonus para todo el mundo.',
  'max-mondays': 'Una hora con el mismo Pokémon Dinamax en todos los Puntos de Poder.',
  'max-battles': 'Combates Max: solo luchan tus Pokémon con Dinamax.',
  'go-battle-league': 'Cambian las ligas y copas disponibles.',
  research: 'Tareas con encuentros y recompensas.',
  'timed-research': 'Tareas que caducan cuando termina.',
  'special-research': 'Investigación con historia; no caduca.',
  'research-day': 'Tareas de campo especiales que llevan a un Pokémon concreto.',
  'go-pass': 'Ganas puntos jugando y desbloqueas recompensas por rangos.',
  'choose-your-path': 'Eliges ruta: cada camino da encuentros y bonus distintos.',
  'pokemon-go-tour': 'El evento grande del año.',
  'hatch-day': 'El protagonista sale mucho más de los huevos.',
  season: 'Tres meses que deciden apariciones, huevos y bonus de fondo.',
  default: 'Evento temático con apariciones, bonus e investigación propios.',
};

export const TIPS = {
  'community-day': ['Evoluciona durante el evento para conseguir el ataque exclusivo.', 'Guarda sin evolucionar los de mejores IV si aún no sabes para qué liga los quieres.'],
  'raid-battles': ['Con clima a favor el jefe sale a nivel 25: mejor para tu equipo.'],
  'raid-hour': ['Deja el equipo preparado: una hora da para 5–8 incursiones en grupo.', 'Gasta primero el pase diario gratuito.'],
  'raid-day': ['Recoge antes los pases gratis extra girando gimnasios.'],
  'pokemon-spotlight-hour': ['No pares a mirar IV durante la hora: revisa después.'],
  'max-mondays': ['Recoge partículas Max antes de las 18:00 para encadenar combates.'],
  'max-battles': ['Lleva Dinamax o Gigamax del tipo al que el jefe es débil.'],
  'go-battle-league': ['Las primeras tandas de la temporada dan el mejor encuentro de recompensa.'],
  'timed-research': ['Mira las tareas el primer día: algunas llevan tiempo.'],
  'hatch-day': ['Llega con huecos de huevos libres: solo cuentan los recogidos durante el evento.'],
  'go-pass': ['Los puntos diarios tienen tope: mejor un poco cada día.'],
};

const BONUS_ES = [
  [/catch stardust/i, 'polvos por captura'], [/catch xp/i, 'PX por captura'], [/catch candy/i, 'caramelos por captura'],
  [/transfer candy/i, 'caramelos por transferencia'], [/evolution xp/i, 'PX por evolución'], [/hatch distance/i, 'distancia de huevos'],
  [/hatch stardust/i, 'polvos por eclosión'], [/hatch candy/i, 'caramelos por eclosión'], [/raid xp/i, 'PX por incursión'],
  [/increased spawns/i, 'Más apariciones'], [/increased chance.*xl candy.*/i, 'Más caramelos XL'],
];
// Un bonus del calendario partido en cifra grande y etiqueta: «2× Catch Stardust» → { big: '×2', text: 'polvos por captura' }.
export function bonusParts(text) {
  const t = String(text).replace(/\*+$/, '').trim();
  const timed = t.match(/^(\d+)-hour (incense|lure)/i);
  if (timed) return { big: `${timed[1]} h`, text: /incense/i.test(timed[2]) ? 'incienso' : 'cebos' };
  const hit = BONUS_ES.find(([re]) => re.test(t));
  if (!hit) return { big: '', text: t };
  const rest = t.replace(hit[0], '').trim();
  const mult = rest.match(/^([\d.]+)\s*[×x]$/i);
  const frac = { '1/2': '½', '1/3': '⅓', '1/4': '¼' }[rest];
  return { big: mult ? `×${mult[1].replace('.', ',')}` : frac || rest, text: hit[1] };
}

// ---------- Estado ----------
export const S = { events: [], raids: [], mons: store.get('ago.mons', []), meta: store.get('ago.meta', {}), t: 0, offline: false };

const tierOfName = (name) => (/\bmega\b/i.test(name) ? 'mega' : +(name.match(/(\d)-star/i)?.[1] || 5));
function prep(raw) {
  const type = /hatch day/i.test(raw.name) ? 'hatch-day' : raw.eventType;
  const cat = catOf(type);
  const x = raw.extraData || {};
  const shadow = /\bshadow\b/i.test(raw.name);
  const item = (o) => ({ name: o.name, sp: C.findSpecies(o.name)[0], img: safeUrl(o.image), shiny: !!o.canBeShiny, shadow: shadow || /\bshadow\b/i.test(o.name) });
  let spawns = [];
  let bosses = [];
  let maxBoss = [];
  let bonuses = [];
  if (x.communityday) {
    const shinies = new Set((x.communityday.shinies || []).map((s) => s.name));
    spawns = (x.communityday.spawns || []).map((o) => ({ ...item(o), shiny: shinies.has(o.name) }));
    bonuses = (x.communityday.bonuses || []).map((b) => b.text).filter(Boolean);
  }
  if (x.spotlight) {
    spawns = (x.spotlight.list?.length ? x.spotlight.list : [x.spotlight]).map(item);
    if (x.spotlight.bonus) bonuses = [x.spotlight.bonus];
  }
  if (x.raidbattles) bosses = (x.raidbattles.bosses || []).map(item);
  if (!spawns.length && !bosses.length && cat.id !== 'pvp') {
    // Sin detalle en el calendario: los Pokémon nombrados en el título son los protagonistas.
    const named = C.findSpecies(raw.name).map((sp) => ({ name: sp.en, sp, shadow }));
    if (cat.id === 'raids') bosses = named;
    else if (cat.id === 'max') maxBoss = named;
    else spawns = named;
  }
  const dustX = Math.max(1, ...bonuses.map((b) => +(String(b).match(/([\d.]+)\s*[×x]\s*catch stardust/i)?.[1] || 1)));
  const tier = tierOfName(raw.name);
  return {
    id: String(raw.eventID || raw.name).replace(/[^\w-]/g, '_'), name: raw.name, type, cat,
    link: safeUrl(raw.link), img: safeUrl(raw.image), start: raw.start ? +new Date(raw.start) : null, end: raw.end ? +new Date(raw.end) : null,
    spawns, bosses: bosses.map((b) => ({ ...b, tier })), maxBoss, bonuses, dustX,
  };
}

// 5★, 5★ oscuras, megas, 3★, 3★ oscuras, 2★… En cada nivel, primero los normales y luego los oscuros.
const ORDER = (b) => ({ 6: 0, 5: 1, mega: 2, 4: 3, 3: 4, 2: 5, 1: 6 }[b.tier] ?? 7) * 2 + (b.shadow ? 1 : 0);
function prepRaid(b) {
  const sp = C.findSpecies(b.name)[0];
  if (!sp) return null;
  const cp = b.combatPower || {};
  return { sp, shadow: /^shadow\s/i.test(b.name), tier: /mega/i.test(b.tier) ? 'mega' : +(String(b.tier).match(/\d/)?.[0] || 5), shiny: !!b.canBeShiny, img: safeUrl(b.image), cp: cp.normal?.max, cpBoost: cp.boosted?.max };
}

export const faces = (e) => [...e.bosses, ...e.spawns, ...e.maxBoss].filter((x) => x.sp);
const monName = (x) => (x.shadow ? `${x.sp.n} oscuro` : x.sp.n);
// Título corto y en español cuando el evento gira en torno a uno o dos Pokémon; si no, el del calendario sin coletillas.
export function title(e) {
  const f = faces(e);
  if (f.length && f.length <= 2 && ['raids', 'spotlight', 'community', 'max'].includes(e.cat.id)) return f.map(monName).join(' y ');
  return e.name.split(' | ')[0].replace(/\s*\([^)]*\d{4}\)\s*$/, '');
}
export function kind(e) {
  if (e.type !== 'raid-battles') return LABEL[e.type] || e.cat.n;
  if (/\bshadow\b/i.test(e.name)) return 'Incursiones oscuras';
  return e.bosses[0]?.tier === 'mega' ? 'Megaincursiones' : `Incursiones de ${e.bosses[0]?.tier || 5}★`;
}
export const tierTag = (t) => (t === 'mega' ? 'Mega' : `${t}★`);
export const bossKey = (b) => `${b.sp.id}/${b.shadow ? 's' : ''}${b.tier === 'mega' ? '' : b.tier}`;

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
export const longDay = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
export const dayKey = (t) => new Date(t).toDateString();
export function range(e) {
  if (!e.start) return e.end ? `hasta el ${dayFmt.format(e.end)}` : '';
  if (!e.end) return `${dayFmt.format(e.start)} · ${timeFmt.format(e.start)}`;
  if (dayKey(e.start) === dayKey(e.end)) return `${dayFmt.format(e.start)} · ${timeFmt.format(e.start)}–${timeFmt.format(e.end)}`;
  return `${dayFmt.format(e.start)} → ${dayFmt.format(e.end)}`;
}
export const startText = (e) => `${dayFmt.format(e.start)} · ${timeFmt.format(e.start)}`;
export function span(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 90) return `${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} d`;
}
export const isLive = (e, now) => !e.start || e.start <= now;
export const isOpen = (e, now) => !e.end || e.end > now;
export const progress = (e, now) => (e.start && e.end ? Math.min(1, Math.max(0, (now - e.start) / (e.end - e.start))) : 0);

// El evento que encabeza «Hoy»: lo que está en curso y más pide atención; si no hay nada, lo siguiente.
const WEIGHT = { community: 100, spotlight: 90, max: 70, raids: 60, event: 50, pvp: 30, research: 20 };
const TYPE_WEIGHT = { 'raid-hour': 95, 'raid-day': 95, 'go-pass': 5, season: -50 };
export function weight(e, now) {
  const f = faces(e)[0];
  return (TYPE_WEIGHT[e.type] ?? WEIGHT[e.cat.id]) + (f ? 10 : 0) + (f?.sp.k ? 5 : 0) + (e.img ? 5 : 0) - (e.end ? Math.min(30, (e.end - now) / 864e5) : 30);
}
export function featured(now) {
  const open = S.events.filter((e) => isOpen(e, now));
  const live = open.filter((e) => isLive(e, now)).sort((a, b) => weight(b, now) - weight(a, now));
  return live[0] || open.sort((a, b) => a.start - b.start)[0] || null;
}

// ---------- Carga ----------
function apply(c) {
  S.events = c.events.map(prep);
  S.raids = (c.raids || []).map(prepRaid).filter(Boolean).sort((a, b) => ORDER(a) - ORDER(b));
  S.t = c.t;
}
async function feed(name) {
  const res = await fetch(`${DUCK}${name}.min.json`, { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error('formato');
  return data;
}
// Primero lo guardado, para pintar al instante; luego la red. onChange se llama cada vez que hay algo nuevo que pintar.
export async function refresh(onChange) {
  const cached = store.get('ago.feed');
  if (cached?.events && !S.events.length) {
    apply(cached);
    onChange();
  }
  try {
    const [events, raids] = await Promise.all([feed('events'), feed('raids').catch(() => cached?.raids || [])]);
    const same = cached && JSON.stringify([cached.events, cached.raids]) === JSON.stringify([events, raids]);
    const next = { t: Date.now(), events, raids };
    store.set('ago.feed', next);
    store.del('ago.events'); // copia de la versión anterior de la app
    S.offline = false;
    if (same && S.events.length) S.t = next.t;
    else apply(next);
    onChange(same);
  } catch {
    S.offline = true;
    onChange(true);
  }
}

// ---------- Colección ----------
let an = null;
const cache = new Map();
const reset = () => { an = null; cache.clear(); };
export const analysis = () => (an ||= C.analyze(S.mons));
export const monIndex = () => cache.get('idx') || cache.set('idx', new Map(S.mons.map((m, i) => [m, i]))).get('idx');

export function setMons(text, demo) {
  const { mons, skipped, hasShiny } = C.importMons(text);
  if (!mons.length) throw new Error('No he encontrado ningún Pokémon en el archivo.');
  const meta = { date: Date.now(), demo, hasShiny };
  if (!store.set('ago.mons', mons)) throw new Error('No hay espacio en el dispositivo para guardar la colección.');
  store.set('ago.meta', meta);
  S.mons = mons;
  S.meta = meta;
  reset();
  return `Importados ${fmtN(mons.length)} Pokémon${skipped.length ? `; ${skipped.length} filas sin reconocer` : ''}.`;
}
// Lo leído por la app Android se suma a la colección; si la que hay es la de ejemplo, la sustituye.
export function addScans(scans) {
  const r = C.mergeScans(S.meta.demo ? [] : S.mons, scans);
  if (!r.added && !r.updated) return r;
  if (!store.set('ago.mons', r.mons)) throw new Error('No hay espacio en el dispositivo para guardar la colección.');
  S.mons = r.mons;
  S.meta = { ...S.meta, date: Date.now(), demo: false };
  store.set('ago.meta', S.meta);
  reset();
  return r;
}
export function wipe() {
  store.del('ago.mons');
  store.del('ago.meta');
  S.mons = [];
  S.meta = {};
  reset();
}
export function dropUnknown() {
  S.mons = S.mons.filter((m) => C.species(m.sp)); // por si una actualización de datos retira una especie
}

export const pct = (r, ref) => Math.min(100, Math.round((r.er / ref) * 100));
function withTeam(key, boss) {
  let r = cache.get(key);
  if (!r) {
    const gen = C.genericCounters(boss);
    r = { gen, ref: gen.top[0].er, team: [], evolve: [], mega: null };
    if (S.mons.length) {
      Object.assign(r, C.raidTeam(boss, S.mons));
      // Fuerza del equipo: media de los seis respecto al mejor atacante posible; los huecos vacíos cuentan como cero.
      r.score = Math.round(r.team.reduce((s, x) => s + pct(x, r.ref), 0) / 6);
    }
    cache.set(key, r);
  }
  return r;
}
export const bossInfo = (sp, tier) => withTeam(`b|${sp.id}|${tier}`, C.makeBoss(sp, typeof tier === 'number' ? tier : undefined));
export const typeInfo = (type) => withTeam(`t|${type}`, C.typeBoss(type));

// Qué hacer con un Pokémon propio según el análisis de la colección.
export function verdict(m) {
  const a = analysis();
  for (const kindOf of ['evolve', 'power', 'transfer']) {
    const row = a[kindOf].find((x) => x.m === m);
    if (row) return { kind: kindOf, row };
  }
  return { kind: 'keep' };
}
