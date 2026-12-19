// Interfaz: lista de eventos, detalle personalizado y gestión de cuenta. Los cálculos están en calc.js.
import * as C from './calc.js';

const FEED = 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.min.json';
const ICONS = 'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Images/Pokemon/Addressable%20Assets/';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// Todo texto que viene de fuera (calendario, CSV) pasa por aquí antes de entrar en el HTML.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeUrl = (u) => (/^https:\/\/[^\s"'()<>\\]+$/.test(u || '') ? u : '');
const fmtN = (n) => Math.round(n).toLocaleString('es-ES');
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } },
};

const PATHS = {
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  spark: '<path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
};
const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

const TYPE_ES = { normal: 'Normal', fighting: 'Lucha', flying: 'Volador', poison: 'Veneno', ground: 'Tierra', rock: 'Roca', bug: 'Bicho', ghost: 'Fantasma', steel: 'Acero', fire: 'Fuego', water: 'Agua', grass: 'Planta', electric: 'Eléctrico', psychic: 'Psíquico', ice: 'Hielo', dragon: 'Dragón', dark: 'Siniestro', fairy: 'Hada' };
const TYPE_COLOR = { normal: '#9fa19f', fighting: '#ff8000', flying: '#81b9ef', poison: '#9141cb', ground: '#915121', rock: '#afa981', bug: '#91a119', ghost: '#704170', steel: '#60a1b8', fire: '#e62829', water: '#2980ef', grass: '#3fa129', electric: '#fac000', psychic: '#ef4179', ice: '#3dcef3', dragon: '#5060e1', dark: '#624d4e', fairy: '#ef70ef' };
const typeChip = (t, extra = '') => `<span class="type" style="--tc:${TYPE_COLOR[t]}">${TYPE_ES[t]}${extra && ` <b>${extra}</b>`}</span>`;
const types = (sp) => `<span class="types">${sp.t.map((t) => typeChip(t)).join('')}</span>`;
const pill = (text, cls = '') => `<span class="pill ${cls}">${text}</span>`;

const FORM_ICON = [['mega_x', 'MEGA_X'], ['mega_y', 'MEGA_Y'], ['mega', 'MEGA'], ['primal', 'PRIMAL'], ['alolan', 'ALOLA'], ['galarian', 'GALARIAN'], ['hisuian', 'HISUIAN'], ['paldean', 'PALDEA']];
const monIcon = (sp, src) => {
  const base = `${ICONS}pm${sp.dex}.icon.png`;
  const form = FORM_ICON.find(([k]) => sp.id.endsWith('_' + k));
  return `<img class="ico" src="${esc(safeUrl(src) || (form ? `${ICONS}pm${sp.dex}.f${form[1]}.icon.png` : base))}" data-fb="${base}" alt="" loading="lazy" width="56" height="56">`;
};

// ---------- Tipos de evento ----------
const CATS = [
  { id: 'community', n: 'Día de la Comunidad', c: '#34d399', types: ['community-day'] },
  { id: 'raids', n: 'Incursiones', c: '#fb7185', types: ['raid-battles', 'raid-hour', 'raid-day', 'raid-weekend', 'elite-raids'] },
  { id: 'spotlight', n: 'Hora destacada', c: '#fbbf24', types: ['pokemon-spotlight-hour', 'bonus-hour'] },
  { id: 'max', n: 'Dinamax', c: '#e879f9', types: ['max-mondays', 'max-battles'] },
  { id: 'pvp', n: 'Liga de Combates', c: '#60a5fa', types: ['go-battle-league'] },
  { id: 'research', n: 'Investigación', c: '#2dd4bf', types: ['research', 'timed-research', 'special-research', 'research-day', 'research-breakthrough', 'go-pass', 'choose-your-path'] },
  { id: 'event', n: 'Eventos', c: '#a78bfa', types: [] },
];
const catOf = (type) => CATS.find((c) => c.types.includes(type)) || CATS.at(-1);
const LABEL = { 'raid-hour': 'Hora de incursiones', 'raid-day': 'Día de incursiones', 'raid-weekend': 'Finde de incursiones', 'elite-raids': 'Incursiones élite', 'max-mondays': 'Lunes Max', 'max-battles': 'Combates Max', 'timed-research': 'Investigación temporal', 'special-research': 'Investigación especial', 'research-day': 'Día de investigación', 'go-pass': 'Pase GO', 'choose-your-path': 'Elige tu ruta', season: 'Temporada', 'pokemon-go-tour': 'GO Tour', 'bonus-hour': 'Hora de bonus', 'hatch-day': 'Día de eclosión', event: 'Evento' };

const WHAT = {
  'community-day': 'Tres horas con un Pokémon apareciendo en masa: shiny mucho más probable, bonus de captura y un ataque exclusivo si lo evolucionas durante el evento.',
  'raid-battles': 'Cambia el jefe de las incursiones. Es la ventana para conseguirlo con buenos IV y acumular sus caramelos XL.',
  'raid-hour': 'Una hora, de 18:00 a 19:00, en la que casi todos los gimnasios tienen el mismo jefe de cinco estrellas.',
  'raid-day': 'Unas horas de incursiones continuas del mismo jefe, con pases gratis extra y más probabilidad de shiny.',
  'raid-weekend': 'Un fin de semana con el mismo jefe en la mayoría de gimnasios.',
  'elite-raids': 'Incursiones de máxima dificultad que solo se pueden hacer en persona y a horas fijas.',
  'pokemon-spotlight-hour': 'Una hora, de 18:00 a 19:00, con un único Pokémon apareciendo por todas partes y un bonus activo.',
  'bonus-hour': 'Una hora con un bonus activo para todo el mundo.',
  'max-mondays': 'Cada lunes de 18:00 a 19:00 el mismo Pokémon Dinamax ocupa todos los Puntos de Poder.',
  'max-battles': 'Combates Max contra un jefe Dinamax o Gigamax. Solo luchan tus Pokémon con Dinamax.',
  'go-battle-league': 'Rotación de la Liga de Combates GO: cambian las ligas y copas en las que puedes jugar.',
  research: 'Tareas de investigación con encuentros y recompensas.',
  'timed-research': 'Investigación temporal: las tareas y sus recompensas caducan cuando termina.',
  'special-research': 'Investigación especial con historia y recompensas; no caduca una vez la tienes.',
  'research-day': 'Unas horas con tareas de campo especiales en las Poképaradas, que llevan a un Pokémon concreto.',
  'go-pass': 'Pase GO: ganas puntos jugando y vas desbloqueando recompensas por rangos.',
  'choose-your-path': 'Investigación en la que eliges ruta: cada camino da encuentros y bonus distintos.',
  'pokemon-go-tour': 'El evento grande del año: apariciones por hábitats, incursiones especiales y shinies nuevos.',
  'hatch-day': 'Unas horas en las que el Pokémon protagonista sale con mucha más frecuencia de los huevos, con más opciones de shiny.',
  season: 'Una temporada dura unos tres meses y decide qué aparece en la naturaleza, los huevos y los bonus de fondo.',
  default: 'Evento temático con sus propias apariciones, bonus e investigación.',
};

const TIPS = {
  'community-day': ['Evoluciona durante el evento (suele valer hasta unas horas después) para conseguir el ataque exclusivo.', 'Guarda los de mejores IV sin evolucionar si aún no sabes para qué liga los quieres.', 'Activa incienso y Huevo Suerte o Trozo Estrella según el bonus del día.'],
  'raid-battles': ['Prepara tu equipo ideal antes de entrar: el tipo de ataque pesa más que el PC.', 'Si el jefe te interesa para tu equipo, prioriza las incursiones con clima a favor: sale a nivel 25.'],
  'raid-hour': ['Una hora da para 5–8 incursiones si vas en grupo: deja el equipo preparado antes.', 'Gasta primero el pase diario gratuito.'],
  'raid-day': ['Suele dar pases gratis extra girando gimnasios: recógelos antes de empezar.', 'Con equipo preparado se hacen incursiones cada 4–5 minutos.'],
  'pokemon-spotlight-hour': ['Es la hora más rentable para farmear el bonus: no pares a mirar IV, revisa después.'],
  'max-mondays': ['Recoge partículas Max antes de las 18:00 para poder encadenar combates.'],
  'max-battles': ['Lleva Pokémon con Dinamax o Gigamax del tipo al que el jefe es débil.'],
  'go-battle-league': ['Las primeras tandas de la temporada dan el mejor encuentro de recompensa.'],
  'timed-research': ['Mira las tareas el primer día: algunas piden cosas que llevan tiempo.'],
  'hatch-day': ['Llega con huecos libres de huevos e incubadoras preparadas: solo cuentan los huevos recogidos durante el evento.'],
  'go-pass': ['Los puntos diarios tienen tope: es mejor un poco cada día que todo al final.'],
};

const BONUS_ES = [
  [/catch stardust/i, 'polvos por captura'], [/catch xp/i, 'PX por captura'], [/catch candy/i, 'caramelos por captura'],
  [/transfer candy/i, 'caramelos por transferencia'], [/evolution xp/i, 'PX por evolución'], [/hatch distance/i, 'de distancia para eclosionar huevos'],
  [/hatch stardust/i, 'polvos por eclosión'], [/hatch candy/i, 'caramelos por eclosión'], [/raid xp/i, 'PX por incursión'],
  [/increased spawns/i, 'Más apariciones'], [/increased chance.*xl candy.*/i, 'Más probabilidad de caramelos XL'],
];
function bonusEs(text) {
  const t = String(text).replace(/\*+$/, '').trim();
  const timed = t.match(/^(\d+)-hour (incense|lure)/i);
  if (timed) return `${/incense/i.test(timed[2]) ? 'Incienso' : 'Cebos'} de ${timed[1]} hora${timed[1] === '1' ? '' : 's'}`;
  const hit = BONUS_ES.find(([re]) => re.test(t));
  return hit ? t.replace(hit[0], hit[1]).replace(/(\d)\s*x\s/i, '$1× ') : t;
}

// ---------- Estado ----------
let EVENTS = [];
let MONS = store.get('ago.mons', []);
let META = store.get('ago.meta', {});
let filter = store.get('ago.filter', 'all');
let accTab = 'transfer';
let accLimit = 40;
let msg = null;
let analysis = null;
const getAnalysis = () => (analysis ||= C.analyze(MONS));

// ---------- Eventos ----------
function prep(raw) {
  const type = /hatch day/i.test(raw.name) ? 'hatch-day' : raw.eventType;
  const cat = catOf(type);
  const x = raw.extraData || {};
  const shadow = /\bshadow\b/i.test(raw.name);
  const item = (o) => ({ name: o.name, sp: C.findSpecies(o.name)[0], img: o.image, shiny: !!o.canBeShiny, shadow: shadow || /\bshadow\b/i.test(o.name) });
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
  return {
    id: String(raw.eventID || raw.name).replace(/[^\w-]/g, '_'), name: raw.name, type, cat,
    link: safeUrl(raw.link), img: safeUrl(raw.image), start: raw.start ? +new Date(raw.start) : null, end: raw.end ? +new Date(raw.end) : null,
    spawns, bosses, maxBoss, bonuses, dustX,
  };
}

const names = (list) => list.slice(0, 3).map((s) => s.sp?.n || s.name).join(', ');
function blurb(e) {
  if (e.type === 'community-day' && e.spawns.length) return `${names(e.spawns)} en masa durante unas horas, con shiny más fácil y ataque exclusivo al evolucionar.`;
  if (e.cat.id === 'spotlight' && e.spawns.length) return `${names(e.spawns)} por todas partes durante una hora${e.bonuses[0] ? `, con ${bonusEs(e.bonuses[0])}` : ''}.`;
  if (e.cat.id === 'raids' && e.bosses.length) return `${names(e.bosses)} ${e.type === 'raid-hour' ? 'en casi todos los gimnasios durante una hora' : e.type === 'raid-day' ? 'en incursiones continuas durante unas horas' : 'como jefe de incursión'}.`;
  if (e.cat.id === 'max' && e.maxBoss.length) return `${names(e.maxBoss)} en Combates Max: solo luchan tus Pokémon Dinamax.`;
  return WHAT[e.type] || WHAT.default;
}

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const longDay = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
const dayKey = (t) => new Date(t).toDateString();
function range(e) {
  if (!e.start) return e.end ? `Hasta el ${dayFmt.format(e.end)}` : '';
  if (!e.end) return `${dayFmt.format(e.start)} · ${timeFmt.format(e.start)}`;
  if (dayKey(e.start) === dayKey(e.end)) return `${dayFmt.format(e.start)} · ${timeFmt.format(e.start)}–${timeFmt.format(e.end)}`;
  return `${dayFmt.format(e.start)} ${timeFmt.format(e.start)} → ${dayFmt.format(e.end)} ${timeFmt.format(e.end)}`;
}
function span(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 90) return `${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} días`;
}
const isLive = (e, now) => !e.start || e.start <= now;
const when = (e, now) => (isLive(e, now) ? (e.end ? `En curso · quedan ${span(e.end - now)}` : 'En curso') : `Empieza en ${span(e.start - now)}`);

function renderChips() {
  const now = Date.now();
  const live = EVENTS.filter((e) => !e.end || e.end > now);
  const chips = [{ id: 'all', n: 'Todos', c: '#ffffff' }, ...CATS.filter((c) => live.some((e) => e.cat === c))];
  if (!chips.some((c) => c.id === filter)) filter = 'all';
  $('#chips').innerHTML = chips
    .map((c) => `<button class="chip" type="button" data-f="${c.id}" aria-pressed="${c.id === filter}" style="--c:${c.c}"><i></i>${c.n} <b>${c.id === 'all' ? live.length : live.filter((e) => e.cat === c).length}</b></button>`)
    .join('');
}

function renderEvents() {
  const now = Date.now();
  const list = EVENTS.filter((e) => (!e.end || e.end > now) && (filter === 'all' || e.cat.id === filter));
  const live = list.filter((e) => isLive(e, now)).sort((a, b) => (a.end ?? Infinity) - (b.end ?? Infinity));
  const next = list.filter((e) => !isLive(e, now)).sort((a, b) => a.start - b.start);
  let n = 0;
  const card = (e) => `
    <article class="ev" data-id="${esc(e.id)}" style="--accent:${e.cat.c};--n:${n++}">
      <button class="ev-head" type="button" aria-expanded="false" aria-controls="b-${esc(e.id)}">
        ${e.img ? `<span class="ev-art" style="background-image:url(&quot;${esc(e.img)}&quot;)"></span>` : ''}
        <span class="ev-meta"><span class="tag">${LABEL[e.type] || e.cat.n}</span><span class="when${isLive(e, now) ? ' live' : ''}">${when(e, now)}</span></span>
        <span class="ev-title">${esc(e.name)}</span>
        <span class="ev-blurb">${esc(blurb(e))}</span>
        <span class="ev-date">${ico('calendar')}${esc(range(e))}</span>
        <span class="ev-chev">${ico('chevron')}</span>
      </button>
      <div class="ev-body" id="b-${esc(e.id)}" inert><div class="ev-inner"></div></div>
    </article>`;
  let html = '';
  if (live.length) html += `<h2 class="day"><b>En curso</b></h2>${live.map(card).join('')}`;
  let last = '';
  for (const e of next) {
    const key = dayKey(e.start);
    if (key !== last) {
      const days = Math.round((new Date(key) - new Date(dayKey(now))) / 864e5);
      html += `<h2 class="day"><b>${days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : esc(longDay.format(e.start))}</b></h2>`;
      last = key;
    }
    html += card(e);
  }
  $('#list').innerHTML = html || `<div class="empty"><h3>Nada por aquí</h3><p>No hay eventos de este tipo a la vista.</p></div>`;
}

// ---------- Detalle de un evento ----------
const sec = (title, body) => `<div class="sec"><h4>${title}</h4>${body}</div>`;
const moveNames = (f, c) => `${esc(C.move(f).n)} + ${esc(C.move(c).n)}`;

function verdicts(u) {
  const rg = C.raidGrade(u.raid);
  const raid = rg
    ? `<li class="${rg}"><i></i><span><b>Incursiones:</b> ${rg === 'good' ? 'de los mejores' : 'útil'}. ${esc(u.raid.sp.n)} es el nº ${u.raid.rank} entre los atacantes de tipo ${TYPE_ES[u.raid.type]}.</span></li>`
    : `<li><i></i><span><b>Incursiones:</b> no destaca.</span></li>`;
  const leagues = u.pvp.filter(C.pvpGrade);
  const pg = leagues.some((p) => C.pvpGrade(p) === 'good') ? 'good' : 'ok';
  const pvp = leagues.length
    ? `<li class="${pg}"><i></i><span><b>PvP:</b> ${pg === 'good' ? 'meta' : 'útil'}. ${leagues.map((p) => `${esc(p.sp.n)} nº ${p.rank} en ${p.n}`).join('; ')}.</span></li>`
    : `<li><i></i><span><b>PvP:</b> no destaca.</span></li>`;
  return `<ul class="verdicts">${raid}${pvp}</ul>`;
}

// Qué le conviene al jugador con esta especie, según lo que ya tiene de su línea evolutiva.
function mine(sp, u, shadow) {
  if (!MONS.length) return '';
  const line = C.sameLine(sp);
  const own = MONS.filter((m) => line.has(m.sp) && !m.sh === !shadow);
  const out = [];
  const best = own.reduce((b, m) => (!b || m.a + m.d + m.s > b.a + b.d + b.s ? m : b), null);
  out.push(best ? `Tienes ${own.length} de esta línea; el mejor es ${best.a}/${best.d}/${best.s}.` : 'No tienes ninguno de esta línea.');
  if (C.raidGrade(u.raid))
    out.push(best && best.a + best.d + best.s >= 41 ? 'Para incursiones ya tienes uno bueno: lo que te hace falta son caramelos (y XL) para subirlo.' : 'Para incursiones te falta uno con buenos IV: busca 14/14/14 o más.');
  for (const p of u.pvp.filter((l) => C.pvpGrade(l) && l.cap < 10000)) {
    const pct = Math.max(0, ...own.map((m) => C.pvpFit(p.sp, m, p.cap)?.pct || 0));
    out.push(pct >= 97 ? `Para ${p.n} ya tienes uno al ${pct.toFixed(1)} % del óptimo.` : `Para ${p.n} te falta uno bueno${pct ? ` (el tuyo llega al ${pct.toFixed(1)} %)` : ''}: busca ataque bajo con defensa y PS altos.`);
  }
  if (!C.raidGrade(u.raid) && !u.pvp.some(C.pvpGrade)) out.push('No mejora tu equipo: interesa por los polvos y por si sale shiny.');
  return `<p class="mine">${ico('user')}<span>${out.map(esc).join(' ')}</span></p>`;
}

function spawnHtml(s, e) {
  const sp = s.sp;
  if (!sp) return `<div class="mon"><span></span><div><div class="mon-name">${esc(s.name)}</div><p class="note">No tengo datos de este Pokémon.</p></div></div>`;
  const u = C.usefulness(sp, s.shadow);
  const dust = sp.sd * e.dustX;
  return `<div class="mon">${monIcon(sp, s.img)}<div>
    <div class="mon-name">${esc(sp.n)} ${types(sp)}${s.shiny ? pill('Shiny posible', 'shiny') : ''}</div>
    <div class="facts">
      <span>${ico('spark')}<b>${fmtN(dust)}</b> polvos por captura${e.dustX > 1 ? ` (${fmtN(sp.sd)} sin el bonus)` : ''}</span>
      ${sp.cd ? `<span><b>${sp.cd}</b> caramelos para evolucionar</span>` : ''}
    </div>
    ${verdicts(u)}${mine(sp, u, s.shadow)}
  </div></div>`;
}

const teamRow = (r, ref) => {
  const pct = Math.min(100, Math.round((r.er / ref) * 100));
  const m = r.m;
  const hint = r.tm && [r.tm.f !== r.f && C.move(r.tm.f).n, r.tm.c !== r.c && C.move(r.tm.c).n].filter(Boolean).join(' + ');
  return `<li class="tm" style="--w:${pct}%">${monIcon(r.sp)}
    <div class="tm-name">${esc(r.sp.n)}${r.isMega ? pill('Mega', 'mega') : ''}${m?.sh || r.sh ? pill('Oscuro', 'sh') : ''}</div>
    <span class="tm-pct" title="Fuerza respecto al mejor atacante posible">${pct} %</span>
    <div class="tm-sub">${m ? `PC ${fmtN(m.cp)} · Nv ${m.lvl} · ${m.a}/${m.d}/${m.s} · ` : ''}${moveNames(r.f, r.c)}</div>
    ${hint ? `<div class="tm-hint">Rendiría más con ${esc(hint)} (${r.tm.elite ? 'MT élite' : 'MT'})</div>` : ''}
    <span class="bar"><i></i></span></li>`;
};

function bossHtml(b, e) {
  const sp = b.sp;
  if (!sp) return sec(`Jefe: ${esc(b.name)}`, '<p class="note">No tengo datos de este jefe.</p>');
  const tier = /\b1-star/i.test(e.name) ? 1 : /\b3-star/i.test(e.name) ? 3 : undefined;
  const boss = C.makeBoss(sp, tier);
  const gen = C.genericCounters(boss);
  const ref = gen.top[0].er;
  const weak = C.weaknesses(sp.t).map((w) => typeChip(w.t, `×${+w.x.toFixed(2)}`)).join('');
  let body = `<div class="boss">${monIcon(sp, b.img)}<div><div class="mon-name">${esc(sp.n)}${b.shadow ? pill('Oscuro', 'sh') : ''} ${types(sp)}${b.shiny ? pill('Shiny posible', 'shiny') : ''}</div><div class="weak">Débil a ${weak}</div></div></div>`;
  if (MONS.length) {
    const { team, mega, evolve } = C.raidTeam(boss, MONS);
    body += `<h5 class="sub">Tu equipo ideal</h5><ol class="team">${team.map((r) => teamRow(r, ref)).join('')}</ol>`;
    if (mega) body += `<p class="note">Megaevoluciona a tu ${esc(mega.base.n)}: mientras esté en combate sube un 30 % los ataques de tipo ${mega.sp.t.map((t) => TYPE_ES[t]).join(' y ')} de tus compañeros (10 % el resto).</p>`;
    for (const r of evolve)
      body += `<p class="note">Si evolucionas tu ${esc(r.sp.n)} ${r.m.a}/${r.m.d}/${r.m.s} (nv ${r.m.lvl}) a ${esc(r.evo.sp.n)}, entraría en este equipo${C.evoCandy(r.sp, r.evo.sp) ? ` (${C.evoCandy(r.sp, r.evo.sp)} caramelos)` : ''}.</p>`;
    body += `<h5 class="sub">Los mejores del juego contra este jefe</h5>`;
  } else {
    body += `<h5 class="sub">Los mejores atacantes <small>(nivel 40, IV perfectos)</small></h5><ol class="team">${[gen.mega && { ...gen.mega, isMega: true }, ...gen.top].filter(Boolean).slice(0, 6).map((r) => teamRow(r, ref)).join('')}</ol>`;
  }
  if (MONS.length) body += `<div class="refs">${[gen.mega, ...gen.top].filter(Boolean).map((r) => `<span class="ref">${esc(r.sp.n)}${r.sh ? ' oscuro' : ''}</span>`).join('')}</div>`;
  const u = C.usefulness(sp, b.shadow);
  body += `<h5 class="sub">¿Merece la pena conseguirlo?</h5>${verdicts(u)}${mine(sp, u, b.shadow)}`;
  return sec(`Jefe de incursión`, body);
}

function maxHtml(b) {
  const sp = b.sp;
  const weak = C.weaknesses(sp.t).map((w) => typeChip(w.t, `×${+w.x.toFixed(2)}`)).join('');
  return sec('Jefe Max', `<div class="boss">${monIcon(sp)}<div><div class="mon-name">${esc(sp.n)} ${types(sp)}</div><div class="weak">Débil a ${weak}</div></div></div>
    <p class="note">En los Combates Max solo pelean tus Pokémon con Dinamax o Gigamax, y el archivo de Poke Genie no indica cuáles lo son: elige entre los tuyos los de los tipos de arriba.</p>`);
}

function pvpHtml(e) {
  const leagues = C.LEAGUES.filter((l) => l.re.test(e.name));
  if (!leagues.length) return sec('Ligas', '<p class="note">Esta rotación usa copas con reglas propias; consulta los detalles para ver qué Pokémon se permiten.</p>');
  const cup = /\bcup\b/i.test(e.name) ? '<div class="sec"><p class="note">Esta rotación incluye una copa con restricciones propias: no todos estos Pokémon están permitidos en ella.</p></div>' : '';
  return cup + leagues
    .map((lg) => {
      if (!MONS.length)
        return sec(`${lg.n} <small>· lo más fuerte del meta</small>`, `<div class="refs">${C.topPvp(lg.cap, 8).map((r) => `<span class="ref">${r.rank}. ${esc(r.sp.n)}${r.sh ? ' oscuro' : ''}</span>`).join('')}</div>`);
      const mineBest = getAnalysis().pvpBest[lg.cap].slice(0, 6);
      if (!mineBest.length) return sec(lg.n, '<p class="note">No tienes ningún Pokémon del meta que entre en esta liga.</p>');
      return sec(`${lg.n} <small>· tus mejores opciones</small>`, `<ol class="team">${mineBest
        .map((x) => `<li class="tm" style="--w:${Math.round(x.fit.pct)}%">${monIcon(x.u.sp)}
          <div class="tm-name">${esc(x.u.sp.n)}${x.m.sh ? pill('Oscuro', 'sh') : ''}</div><span class="tm-pct">nº ${x.u.rank}</span>
          <div class="tm-sub">${x.sp !== x.u.sp ? `Tu ${esc(x.sp.n)} · ` : ''}${x.m.a}/${x.m.d}/${x.m.s} · IV al ${x.fit.pct.toFixed(1)} % del óptimo</div>
          <div class="tm-sub">Objetivo: nivel ${x.fit.lvl} (PC ${fmtN(x.fit.cp)})${x.fit.lvl > x.m.lvl ? ` · ${fmtN(C.dustCost(x.m, x.fit.lvl))} polvos` : ' · ya está listo'}</div>
          <span class="bar"><i></i></span></li>`)
        .join('')}</ol>`);
    })
    .join('');
}

function details(e) {
  const out = [`<div class="sec"><p class="what">${esc(WHAT[e.type] || WHAT.default)}</p></div>`];
  if (e.bonuses.length) out.push(sec('Bonus activos', `<ul class="bonus">${e.bonuses.map((b) => `<li>${ico('spark')}<span>${esc(bonusEs(b))}</span></li>`).join('')}</ul>`));
  if (e.spawns.length) out.push(sec(e.spawns.length > 1 ? 'Pokémon del evento' : 'Pokémon protagonista', e.spawns.map((s) => spawnHtml(s, e)).join('')));
  out.push(...e.bosses.map((b) => bossHtml(b, e)), ...e.maxBoss.map(maxHtml));
  if (e.cat.id === 'pvp') out.push(pvpHtml(e));
  const tips = TIPS[e.type] || [];
  if (tips.length) out.push(sec('Cómo aprovecharlo', `<ul class="tips">${tips.map((t) => `<li>${ico('bulb')}<span>${esc(t)}</span></li>`).join('')}</ul>`));
  if (!MONS.length && (e.spawns.length || e.bosses.length || e.cat.id === 'pvp'))
    out.push(`<div class="sec"><p class="note">Importa tu colección en <a href="#cuenta">Mi cuenta</a> y aquí verás tu equipo y qué te conviene buscar.</p></div>`);
  if (e.link) out.push(`<a class="more" href="${esc(e.link)}" target="_blank" rel="noopener">Ver todos los detalles en LeekDuck ${ico('external')}</a>`);
  return out.join('');
}

// ---------- Carga del calendario ----------
function setEvents(raw, t) {
  EVENTS = raw.map(prep);
  renderChips();
  renderEvents();
  const min = Math.round((Date.now() - t) / 60000);
  $('#status').textContent = min < 1 ? 'Actualizado ahora' : `Actualizado hace ${span(min * 60000)}`;
}

async function loadEvents() {
  const btn = $('#refresh');
  btn.classList.add('spin');
  const cached = store.get('ago.events');
  if (!EVENTS.length) {
    if (cached?.data) setEvents(cached.data, cached.t);
    else $('#list').innerHTML = '<div class="sk"></div>'.repeat(4);
  }
  try {
    const res = await fetch(FEED, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('formato');
    // Si no ha cambiado nada no se repinta, para no cerrar lo que esté desplegado.
    const same = JSON.stringify(cached?.data) === JSON.stringify(data);
    store.set('ago.events', { t: Date.now(), data });
    if (same && EVENTS.length) $('#status').textContent = 'Actualizado ahora';
    else setEvents(data, Date.now());
  } catch {
    if (EVENTS.length) $('#status').textContent = 'Sin conexión · datos guardados';
    else $('#list').innerHTML = `<div class="empty"><h3>No se han podido cargar los eventos</h3><p>Comprueba la conexión y vuelve a intentarlo.</p><button class="btn" type="button" data-retry>Reintentar</button></div>`;
  }
  btn.classList.remove('spin');
}

// ---------- Mi cuenta ----------
const monSub = (x) => `PC ${fmtN(x.m.cp)} · Nv ${x.m.lvl} · ${x.m.a}/${x.m.d}/${x.m.s} (${x.iv} %)`;
const rowHead = (x) => `${monIcon(x.sp)}<div class="row-name">${esc(x.sp.n)}${x.m.sh ? pill('Oscuro', 'sh') : ''}${x.m.lu ? pill('Suerte', 'lucky') : ''}</div>`;
const goalText = (k) => (k.kind === 'raid' ? `Incursiones: ${esc(k.sp.n)} es el nº ${k.rank} de tipo ${TYPE_ES[k.type]}` : `${k.n}: ${esc(k.sp.n)} es el nº ${k.rank} del meta · IV al ${k.fit.pct.toFixed(1)} %`);
const ROWS = {
  transfer: (x) => `${rowHead(x)}<div class="row-side" style="--c:var(--bad)">${x.iv} %<small>IV</small></div><div class="row-sub">${monSub(x)}</div><div class="row-why">${esc(x.why)}</div>`,
  power: (x) => `${rowHead(x)}<div class="row-side" style="--c:#fcd34d">${fmtN(x.dust)}<small>polvos → nv ${x.target}</small></div><div class="row-sub">${monSub(x)}</div>
    <div class="row-why">${goalText(x.k)}${x.k.sp.mg || x.k.sp !== x.sp ? '. Evoluciónalo antes de subirlo' : ''}${x.target > 40 ? '. Necesita caramelos XL' : ''}</div>`,
  evolve: (x) => `${rowHead(x)}<div class="row-side" style="--c:var(--good)">${x.candy || '—'}<small>caramelos</small></div><div class="row-sub">${monSub(x)}</div><div class="row-why">Evoluciona a ${esc(x.to.n)}. ${goalText(x.k)}</div>`,
};
const TABS = [
  { id: 'transfer', n: 'Transferir', c: 'var(--bad)', hint: 'No aportan a incursiones ni a PvP y tienes otro mejor. Nunca aparecen aquí legendarios, con suerte ni favoritos.' },
  { id: 'power', n: 'Subir', c: '#fcd34d', hint: 'Dónde rinden más tus polvos: los mejores de cada línea útil, ordenados por lo arriba que están en el meta.' },
  { id: 'evolve', n: 'Evolucionar', c: 'var(--good)', hint: 'Sin evolucionar todavía, y su forma final te serviría en incursiones o en PvP.' },
];

function renderAccount() {
  const has = MONS.length > 0;
  let html = `<div class="acc-head"><h2>Mi cuenta</h2><p>${has ? `${fmtN(MONS.length)} Pokémon importados${META.date ? ` el ${new Date(META.date).toLocaleDateString('es-ES')}` : ''}. Solo se guardan en este dispositivo.` : 'Importa tu colección y la app te dirá qué transferir, qué subir y qué equipo llevar a cada incursión.'}</p></div>
    <div class="card">
      <div class="btns">
        <label class="btn primary">${ico('upload')}${has ? 'Actualizar colección' : 'Importar de Poke Genie'}<input type="file" id="file" accept=".csv,text/csv,text/plain"></label>
        ${has ? '' : '<button class="btn" type="button" data-demo>Probar con un ejemplo</button>'}
      </div>
      ${msg ? `<p class="msg ${msg.cls}" role="status">${esc(msg.text)}</p>` : ''}
      ${META.demo ? '<p class="demo-note">Estás viendo una colección de ejemplo. Importa la tuya para sustituirla.</p>' : ''}
      <details class="how"><summary>Cómo sacar el archivo de Poke Genie</summary><ol>
        <li>Instala Poke Genie (gratis, iPhone y Android) y escanea tus Pokémon con su escaneo automático.</li>
        <li>En su lista de Pokémon escaneados, abre el menú y elige exportar a CSV.</li>
        <li>Guarda el archivo en el móvil y selecciónalo aquí con el botón de importar.</li>
        <li>Repítelo cuando tu colección cambie: la app no puede leer tu cuenta directamente.</li>
      </ol></details>
    </div>`;
  if (has) {
    const a = getAnalysis();
    const tab = TABS.find((t) => t.id === accTab);
    const list = a[accTab];
    html += `<div class="seg" role="tablist">${TABS.map((t) => `<button type="button" role="tab" data-tab="${t.id}" aria-selected="${t.id === accTab}" style="--c:${t.c}"><b>${a[t.id].length}</b><span>${t.n}</span></button>`).join('')}</div>
      <p class="hint">${tab.hint}${accTab === 'transfer' && !META.hasShiny ? ' El archivo no indica cuáles son shiny: compruébalo en el juego antes de transferir.' : ''}</p>
      <div class="rows">${list.slice(0, accLimit).map((x, n) => `<div class="row" style="--n:${n}">${ROWS[accTab](x)}</div>`).join('') || '<div class="empty"><p>Nada que hacer aquí por ahora.</p></div>'}</div>
      ${list.length > accLimit ? `<button class="btn" type="button" data-more>Ver ${Math.min(100, list.length - accLimit)} más</button>` : ''}
      <div class="wipe"><button class="btn danger" type="button" data-wipe>${ico('trash')}Borrar mi colección</button></div>`;
  }
  $('#cuenta').innerHTML = html;
}

function setMons(text, demo) {
  const { mons, skipped, hasShiny } = C.importMons(text);
  if (!mons.length) throw new Error('No he encontrado ningún Pokémon en el archivo.');
  const meta = { date: Date.now(), demo, hasShiny };
  if (!store.set('ago.mons', mons)) throw new Error('No hay espacio en el dispositivo para guardar la colección.');
  store.set('ago.meta', meta);
  MONS = mons;
  META = meta;
  analysis = null;
  accLimit = 40;
  msg = { cls: 'fine', text: `Importados ${fmtN(mons.length)} Pokémon.${skipped.length ? ` ${skipped.length} filas no se han reconocido (${skipped.slice(0, 3).join(', ')}${skipped.length > 3 ? '…' : ''}).` : ''}` };
  if (EVENTS.length) renderEvents(); // los detalles ya desplegados se recalculan con la colección nueva
}

async function onAccount(ev) {
  const t = ev.target;
  try {
    if (ev.type === 'change' && t.id === 'file' && t.files[0]) setMons(await t.files[0].text(), false);
    else if (ev.type !== 'click') return;
    else if (t.closest('[data-demo]')) setMons(await (await fetch('ejemplo.csv')).text(), true);
    else if (t.closest('[data-tab]')) { accTab = t.closest('[data-tab]').dataset.tab; accLimit = 40; msg = null; }
    else if (t.closest('[data-more]')) accLimit += 100;
    else if (t.closest('[data-wipe]')) {
      const btn = t.closest('[data-wipe]');
      if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.lastChild.textContent = 'Toca otra vez para borrarla'; return; }
      store.del('ago.mons'); store.del('ago.meta');
      MONS = []; META = {}; analysis = null; msg = { cls: 'fine', text: 'Colección borrada de este dispositivo.' };
      if (EVENTS.length) renderEvents();
    } else return;
  } catch (err) {
    // Los fallos de red llegan como TypeError con texto técnico en inglés.
    msg = { cls: 'err', text: err instanceof TypeError ? 'No he podido leer el archivo. Comprueba la conexión y vuelve a intentarlo.' : err.message };
  }
  renderAccount();
}

// ---------- Navegación y arranque ----------
function route(animate) {
  const view = location.hash === '#cuenta' ? 'cuenta' : 'eventos';
  const apply = () => {
    for (const s of $$('.view')) s.hidden = s.id !== view;
    $('#chips').hidden = view !== 'eventos';
    $('#tabbar').dataset.active = view;
    for (const a of $$('#tabbar a')) a.dataset.view === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    if (view === 'cuenta') renderAccount();
    scrollTo(0, 0);
  };
  // Si la transición no puede arrancar (pestaña oculta), apply se ejecuta igual; solo se silencia el aviso.
  if (animate && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply).ready.catch(() => {});
  else apply();
}

function toggle(card) {
  const e = EVENTS.find((x) => x.id === card.dataset.id);
  const body = $('.ev-body', card);
  const open = !card.classList.contains('open');
  if (open && !body.dataset.ready) {
    body.firstElementChild.innerHTML = details(e);
    body.dataset.ready = 1;
  }
  body.inert = !open;
  $('.ev-head', card).setAttribute('aria-expanded', open);
  requestAnimationFrame(() => card.classList.toggle('open', open)); // un fotograma después, para que el contenido nuevo anime
}

async function boot() {
  $('#refresh').innerHTML = ico('refresh');
  $('#tabbar a[data-view="eventos"]').innerHTML = `${ico('calendar')}Eventos`;
  $('#tabbar a[data-view="cuenta"]').innerHTML = `${ico('user')}Mi cuenta`;
  $('#list').innerHTML = '<div class="sk"></div>'.repeat(4);
  try {
    C.init(await (await fetch('data.json')).json());
  } catch {
    $('#list').innerHTML = '<div class="empty"><h3>No se han podido cargar los datos del juego</h3><p>Recarga la página con conexión.</p></div>';
    return;
  }
  MONS = MONS.filter((m) => C.species(m.sp)); // por si una actualización de datos retira una especie

  $('#list').addEventListener('click', (ev) => {
    if (ev.target.closest('[data-retry]')) return loadEvents();
    const head = ev.target.closest('.ev-head');
    if (head) toggle(head.parentElement);
  });
  $('#chips').addEventListener('click', (ev) => {
    const chip = ev.target.closest('.chip');
    if (!chip) return;
    filter = chip.dataset.f;
    store.set('ago.filter', filter);
    renderChips();
    renderEvents();
  });
  $('#refresh').addEventListener('click', loadEvents);
  $('#cuenta').addEventListener('click', onAccount);
  $('#cuenta').addEventListener('change', onAccount);
  // Icono que no existe para una forma concreta: se cae al de la especie y, si tampoco, se oculta.
  document.addEventListener('error', (ev) => {
    const img = ev.target;
    if (img.tagName !== 'IMG') return;
    if (img.dataset.fb && img.src !== img.dataset.fb) img.src = img.dataset.fb;
    else img.style.visibility = 'hidden';
  }, true);
  addEventListener('hashchange', () => route(true));
  setInterval(() => {
    const now = Date.now();
    for (const card of $$('.ev')) {
      const e = EVENTS.find((x) => x.id === card.dataset.id);
      if (e) $('.when', card).textContent = when(e, now);
    }
  }, 60000);

  route();
  loadEvents();
}

boot();
