// Pantallas de Agenda GO: cinco pestañas y las fichas que se abren sobre ellas. Datos y estado en core.js.
import { C, S, esc, fmtN, fmtK, store, TYPE_ES, TYPE_COLOR, typeIcon, spriteUrl, CATS, WHAT, TIPS, bonusParts, faces, title, kind, tierTag, bossKey, range, startText, span, isLive, isOpen, progress, weight, featured, longDay, dayKey, refresh, analysis, monIndex, setMons, addScans, wipe, dropUnknown, pct, bossInfo, typeInfo, verdict } from './core.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const view = $('#view');
const detail = $('#detail');
const ui = { filter: 'all', seg: 'power', type: '', q: '', sort: 'cp', ctype: '', flags: [], lim: 0, limAll: 30 }; // lim 0: la limpieza va en una fila; al pedir más pasa a cuadrícula

const PATHS = {
  hoy: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  eventos: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  incursiones: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  coleccion: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  gestion: '<path d="M4 6h9M19 6h1M4 12h1M11 12h9M4 18h7M17 18h3"/><circle cx="16" cy="6" r="2.5"/><circle cx="8" cy="12" r="2.5"/><circle cx="14" cy="18" r="2.5"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  install: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M8 12h8"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  power: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  evolve: '<path d="m7 11 5-5 5 5"/><path d="m7 18 5-5 5 5"/>',
  transfer: '<path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="m17 12 4 4-4 4"/><path d="M21 16H7"/>',
  keep: '<path d="m5 12 5 5 9-10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  clover: '<path d="M16.17 7.83 2 22"/><path d="M4.02 12a2.827 2.827 0 1 1 3.81-4.17A2.827 2.827 0 1 1 12 4.02a2.827 2.827 0 1 1 4.17 3.81A2.827 2.827 0 1 1 19.98 12a2.827 2.827 0 1 1-3.81 4.17A2.827 2.827 0 1 1 12 19.98a2.827 2.827 0 1 1-4.17-3.81A1 1 0 1 1 4 12"/><path d="m7.83 7.83 8.34 8.34"/>',
};
const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;
// Marca con significado (oscuro, shiny, con suerte): lleva nombre para los lectores de pantalla.
const mark = (n, label) => `<svg class="i" viewBox="0 0 24 24" role="img" aria-label="${label}">${PATHS[n]}</svg>`;
const DARK = mark('flame', 'Oscuro');
// `big`: carátulas y fichas piden la imagen grande; las caras y filas pequeñas, el icono.
const sprite = (sp, src, cls = 'sp', shiny, big) => {
  const u = spriteUrl(sp, src, shiny, big);
  return `<img class="${cls}" src="${esc(u.src)}" data-fb="${esc(u.fb)}" alt="" loading="lazy" decoding="async">`;
};
const tyIcon = (t, size = 20) => `<img src="${typeIcon(t)}" width="${size}" height="${size}" alt="${TYPE_ES[t]}" loading="lazy">`;
const typeChips = (sp) => sp.t.map((t) => `<span class="ty">${tyIcon(t)}${TYPE_ES[t]}</span>`).join('');
const sec = (h, body, side = '') => `<section class="sec"><div class="sl"><h2>${h}</h2>${side}</div>${body}</section>`;
const rail = (items) => `<div class="rail">${items.join('')}</div>`;
const tips = (list) => `<ul class="tips">${list.map(([i, t]) => `<li>${ico(i)}<span>${t}</span></li>`).join('')}</ul>`;
const moves = (r) => `${esc(C.move(r.f).n)} · ${esc(C.move(r.c).n)}`;
// Lo fuerte que es tu equipo contra un jefe, como en una clasificación: una nota en una ficha de color (S, A, B, C) y dos palabras.
// La nota es la media de los seis frente al mejor atacante posible: con 80 se va sobrado y por debajo de 50 se sufre.
// Palabras cortas: «Equipo normal» tiene que caber entero debajo del nombre en una carátula.
const RANK = [[80, 'S', 'élite'], [65, 'A', 'bueno'], [50, 'B', 'normal'], [0, 'C', 'débil']];
const rank = (score) => RANK.find(([min]) => score >= min);
// `short`: donde no cabe «Equipo» (junto al tipo, en Gestión) va solo la palabra.
const teamRank = (score, short) => {
  const [, g, w] = rank(score);
  return `<i class="gr ${g.toLowerCase()}">${g}</i>${short ? w[0].toUpperCase() + w.slice(1) : `Equipo ${w}`}`;
};

// ---------- Carátulas ----------
function tile(sp, o) {
  const mega = /^Mega /.test(sp.n); // «Mega» va de etiqueta para que el nombre quepa
  const tag = (mega ? 'Mega' : '') + (o.tag || '');
  return `<a class="tile${o.shiny ? ' shiny' : ''}" href="${o.href}" style="--tc:${TYPE_COLOR[o.type || sp.t[0]]}"${o.boss ? ` data-boss="${o.boss}"` : ''}>${sprite(sp, o.img, 'sp', o.shiny, true)}${tag ? `<span class="tg">${tag}</span>` : ''}<span class="r"${o.chip == null ? ' hidden' : ''}>${o.chip ?? ''}</span><span class="m"><b>${esc(mega ? sp.n.slice(5) : sp.n)}</b>${o.sub ? `<span>${o.sub}</span>` : ''}</span></a>`;
}
// Lo fuerte que es tu equipo contra cada jefe se calcula después de pintar (ver fillScores) y va en la línea de abajo.
const bossTile = (b) => tile(b.sp, { href: `#j/${bossKey(b)}`, img: b.img, tag: (b.tier === 'mega' ? '' : tierTag(b.tier)) + (b.shadow ? DARK : ''), boss: S.mons.length ? bossKey(b) : '', sub: S.mons.length ? '&nbsp;' : `Débil a ${C.weaknesses(b.sp.t).slice(0, 2).map((w) => tyIcon(w.t, 16)).join('')}` });
// Fila de la pestaña Incursiones: el jefe, lo fuerte que es tu equipo, a qué es débil y las caras de ese equipo (o de los mejores del juego), que se rellenan después.
const bossRow = (b) => `<a class="brow" href="#j/${bossKey(b)}" data-boss="${bossKey(b)}" style="--tc:${TYPE_COLOR[b.sp.t[0]]}"><span class="ps">${sprite(b.sp, b.img, 'sp', false, true)}</span>
  <span class="bi"><b>${esc(b.sp.n)}${b.shadow ? ' oscuro' : ''}</b>${S.mons.length ? '<span class="tr"></span>' : ''}<span class="ws">Débil a ${C.weaknesses(b.sp.t).slice(0, 5).map((w) => tyIcon(w.t, 18)).join('')}</span><span class="tm"></span></span></a>`;
function teamTile(r, ref) {
  const i = r.m ? monIndex().get(r.m) : null;
  const dark = r.m ? r.m.sh : r.sh;
  return tile(r.sp, { href: i != null ? `#p/${i}` : `#s/${r.sp.id}/${dark ? 's' : ''}`, type: C.move(r.c).t, chip: `${pct(r, ref)} %`, tag: dark ? DARK : '', shiny: r.m?.shiny, sub: esc(C.move(r.c).n) });
}
const upSub = (x) => `PC ${fmtN(x.m.cp)} · nv ${String(x.target).replace('.', ',')}`;
// Cada uno de los tuyos sale como es: el variocolor con su imagen y su marca, y el de fondo especial con la suya. Así no se confunden dos iguales.
const monTile = (m, o) => tile(o.sp || C.species(m.sp), { href: `#p/${monIndex().get(m)}`, shiny: m.shiny, tag: (m.sh ? DARK : '') + (m.shiny ? mark('sparkles', 'Variocolor') : '') + (m.lu ? mark('clover', 'Con suerte') : '') + (m.bg ? mark('image', 'Fondo especial') : ''), ...o });

// El tiempo que le queda a un evento en directo: un anillo que se vacía, con la cifra dentro. Con `label` se lee en voz alta (si el texto de al lado no lo dice ya).
function ring(e, now, label) {
  if (!(e.start && e.end) || !isLive(e, now)) return '';
  const rem = 1 - progress(e, now);
  const [n, u] = span(e.end - now).split(' ');
  return `<span class="rg${rem < 0.15 ? ' low' : ''}" style="--rem:${rem.toFixed(3)}" ${label ? `role="img" aria-label="Quedan ${n} ${u}"` : 'aria-hidden="true"'}><b>${n}</b><small>${u}</small></span>`;
}
// `gl` es el mismo arte, desenfocado detrás de la tarjeta: su luz de alrededor.
function card(e, now) {
  const live = isLive(e, now);
  const f = faces(e).slice(0, 3);
  const art = (cls) => (e.img ? `<img class="${cls}" src="${esc(e.img)}" alt="" loading="lazy" decoding="async">` : '');
  return `<a class="card" href="#e/${esc(e.id)}">${art('gl')}<span class="cv">${art('art')}
    <span class="top">${live ? '<b class="live">En directo</b>' : `<span class="cat">${kind(e)}</span>`}${f.length ? `<span class="faces">${f.map((x) => sprite(x.sp, x.img)).join('')}</span>` : ''}</span>
    <span class="bt"><b>${esc(title(e))}</b><span>${live ? `${kind(e)} · ${e.end ? `quedan ${span(e.end - now)}` : 'en curso'}` : esc(startText(e))}</span></span>
    ${ring(e, now)}</span></a>`;
}

// ---------- Instalar ----------
let installEvt = null; // la invitación a instalar que guarda el navegador (Chrome y parecidos)
addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); installEvt = ev; });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!window.Android;
const installRow = () => (installed() ? '' : `<button class="promo" type="button" data-install><b>Instala la app</b><span>Ábrela desde tu pantalla de inicio, también sin conexión.</span>${ico('install')}</button>`);

// ---------- Hoy ----------
const bossOf = (e) => {
  const b = e.bosses.find((x) => x.sp);
  return b && (S.raids.find((r) => r.sp === b.sp && r.shadow === !!b.shadow) || b);
};
const skeleton = '<div class="sk hero"></div><div class="sk line"></div><div class="sk rail"></div><div class="sk line"></div><div class="sk rail"></div>';
const failed = '<div class="empty"><h2>No se han podido cargar los eventos</h2><p>Comprueba la conexión y vuelve a intentarlo.</p><button class="btn p" type="button" data-refresh>Reintentar</button></div>';

function hoy(now) {
  const e = featured(now);
  if (!e) return S.offline ? failed : skeleton;
  const live = isLive(e, now);
  const boss = bossOf(e);
  const t = title(e);
  const shiny = faces(e).some((x) => x.shiny) || boss?.shiny;
  const face = faces(e)[0];
  // Sin arte del evento, la cabecera la ocupa su protagonista sobre el color de su tipo.
  const rg = live ? ring(e, now, true) : '';
  // `amb`: el arte del evento, desenfocado detrás de todo; de ahí sale la luz de la pantalla.
  let h = `${e.img ? `<div class="amb" aria-hidden="true"><img src="${esc(e.img)}" alt=""></div>` : ''}<header class="hero"${face ? ` style="--tc:${TYPE_COLOR[face.sp.t[0]]}"` : ''}>${e.img ? `<img class="art" src="${esc(e.img)}" alt="">` : face ? sprite(face.sp, face.img, 'art lone', false, true) : ''}
    <div class="top"><span class="brand">Agenda GO</span><button class="ib" type="button" data-refresh aria-label="Actualizar">${ico('refresh')}</button></div>
    <div class="hx"><p class="on">${live ? `<b class="live">En directo</b>${!rg && e.end ? ` quedan ${span(e.end - now)}` : ''}` : `<b class="soon">Próximo</b> empieza en ${span(e.start - now)}`}</p>
      <div class="ht"><div><h1${t.length > 14 ? ' class="long"' : ''}>${esc(t)}</h1><p class="kd">${kind(e)}${shiny ? ' · shiny posible' : ''}</p></div>${rg}</div>
      <div class="cta">${boss ? `<a class="btn p" href="#j/${bossKey(boss)}"${S.mons.length ? ` data-boss="${bossKey(boss)}"` : ''}>${S.mons.length ? 'Tu equipo' : 'Mejores atacantes'}</a>` : ''}<a class="btn${boss ? '' : ' p'}" href="#e/${esc(e.id)}">${boss ? 'Detalles' : 'Ver evento'}</a></div></div></header>`;

  // Solo tres cosas: los jefes de ahora, los eventos en curso y los que vienen.
  if (S.raids.length) h += sec('Jefes ahora', rail(S.raids.map(bossTile)), `<a href="#incursiones">${S.raids.length} ${ico('chevron')}</a>`);
  const open = S.events.filter((x) => x !== e && isOpen(x, now));
  const others = open.filter((x) => isLive(x, now)).sort((a, b) => weight(b, now) - weight(a, now));
  const next = open.filter((x) => !isLive(x, now)).sort((a, b) => a.start - b.start).slice(0, 10);
  if (others.length) h += sec('En curso', rail(others.map((x) => card(x, now))), `<a href="#eventos">${others.length + (live ? 1 : 0)} ${ico('chevron')}</a>`);
  if (next.length) h += sec('Próximos', rail(next.map((x) => card(x, now))), `<a href="#eventos">Calendario ${ico('chevron')}</a>`);
  if (!S.mons.length) h += `<a class="promo" href="#coleccion"><b>Añade tu colección</b><span>Verás lo fuerte que es tu equipo contra cada jefe.</span>${ico('chevron')}</a>`;
  // Al pie no va nada, salvo el aviso de que lo que se ve es lo guardado. Los créditos están en Eventos y en Colección.
  return `${h}${installRow()}${S.offline ? '<p class="foot">Sin conexión · datos guardados</p>' : ''}`;
}

// ---------- Eventos ----------
let later = null; // el resto del calendario: se pinta cuando la pantalla ya está a la vista (ver render)
function eventos(now) {
  later = null;
  if (!S.events.length) return `<div class="bar"><h1>Eventos</h1></div>${S.offline ? failed : skeleton}`;
  const open = S.events.filter((e) => isOpen(e, now));
  const chips = [{ id: 'all', n: 'Todos' }, ...CATS.filter((c) => open.some((e) => e.cat === c))];
  if (!chips.some((c) => c.id === ui.filter)) ui.filter = 'all';
  const list = open.filter((e) => ui.filter === 'all' || e.cat.id === ui.filter);
  const live = list.filter((e) => isLive(e, now)).sort((a, b) => (a.end ?? Infinity) - (b.end ?? Infinity));
  const next = list.filter((e) => !isLive(e, now)).sort((a, b) => a.start - b.start);
  let h = `<div class="bar"><h1>Eventos</h1><button class="ib" type="button" data-refresh aria-label="Actualizar">${ico('refresh')}</button></div>
    <div class="chips" role="group" aria-label="Filtrar por tipo">${chips.map((c) => `<button class="chip" type="button" data-f="${c.id}" aria-pressed="${c.id === ui.filter}">${c.n}</button>`).join('')}</div>`;
  if (live.length) h += sec('En curso', rail(live.map((e) => card(e, now))), `<span>${live.length}</span>`);
  const rows = (items, last) => {
    let s = '';
    for (const e of items) {
      const key = dayKey(e.start);
      if (key !== last) {
        const days = Math.round((new Date(key) - new Date(dayKey(now))) / 864e5);
        s += `<h2 class="day">${days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : esc(longDay.format(e.start))}</h2>`;
        last = key;
      }
      s += card(e, now);
    }
    return s;
  };
  // Los primeros se pintan ya; los demás, un momento después, para que entrar en la pestaña no espere por todo el calendario.
  const first = next.slice(0, 10);
  if (next.length > 10) later = () => rows(next.slice(10), dayKey(first[9].start));
  return `${h}<div class="list">${rows(first, '')}${list.length ? '' : '<div class="empty"><p>No hay eventos de este tipo a la vista.</p></div>'}</div>${credits}`;
}

// ---------- Incursiones ----------
function bossResults(q) {
  const n = C.norm(q);
  if (n.length < 2) return '';
  const hits = C.allSpecies().filter((sp) => sp.fm.length && sp.cm.length && (C.norm(sp.n).includes(n) || C.norm(sp.en).includes(n))).slice(0, 8);
  return hits.map((sp) => `<a class="row" href="#j/${sp.id}/">${sprite(sp, '', 'sp sm')}<b>${esc(sp.n)}</b><span class="tys">${sp.t.map((t) => tyIcon(t)).join('')}</span></a>`).join('') || '<p class="note">Ningún Pokémon con ese nombre.</p>';
}
function incursiones() {
  let h = `<div class="bar"><h1>Incursiones</h1></div>
    <label class="field">${ico('search')}<input id="q" type="search" placeholder="Busca cualquier jefe" autocomplete="off" enterkeyhint="search" aria-label="Buscar un jefe"></label><div id="hits" class="hits"></div>`;
  if (S.raids.length && !S.mons.length) h += '<a class="promo" href="#coleccion"><b>Importa tu colección</b><span>Ahora ves los mejores del juego contra cada jefe; con ella verás tu equipo.</span>' + ico('chevron') + '</a>';
  // Un grupo por nivel, en el orden en que llegan los jefes: 5★, 5★ oscuras, megas, 3★, 3★ oscuras…
  const group = (b) => (b.tier === 'mega' ? 'Mega' : `${b.tier} ${b.tier === 1 ? 'estrella' : 'estrellas'}${b.shadow ? (b.tier === 1 ? ' oscura' : ' oscuras') : ''}`);
  for (const name of new Set(S.raids.map(group))) {
    const list = S.raids.filter((b) => group(b) === name);
    h += sec(name, list.map(bossRow).join(''), list.length > 1 ? `<span>${list.length}</span>` : '');
  }
  if (!S.raids.length) h += S.events.length ? '<div class="empty"><p>No hay lista de jefes ahora mismo. Busca uno arriba.</p></div>' : skeleton;
  return h;
}

// ---------- Colección y Gestión ----------
const SEG = [['transfer', 'Transferir'], ['power', 'Subir'], ['evolve', 'Evolucionar']];
const ivPct = (m) => Math.round(((m.a + m.d + m.s) / 45) * 100);
const how = `<details class="how"><summary>Cómo sacar el archivo de Poke Genie</summary><ol>
  <li>Instala Poke Genie (gratis) y escanea tus Pokémon con su escaneo automático.</li>
  <li>En su lista de escaneados, abre el menú y exporta a CSV.</li>
  <li>Guarda el archivo en el móvil y elígelo aquí.</li></ol></details>`;
const credits = '<p class="foot">Eventos y jefes: LeekDuck (ScrapedDuck). Meta PvP: PvPoke. Datos del juego: PokeMiners.<br>App de fan, sin relación con Niantic ni The Pokémon Company.</p>';

// ---------- Escáner (solo dentro de la app Android, que expone window.Android) ----------
const fileBtn = (text, cls = '') => `<label class="btn${cls}">${ico('upload')}${text}<input type="file" accept=".csv,text/csv,text/plain"></label>`;
const scanBtn = (text) => `<button class="btn p" type="button" data-scan>${ico('scan')}${text}</button>`;
const APK = 'https://github.com/MrDolea/agenda-go/releases/latest/download/agenda-go.apk';
let scanLast = null; // lo último que devolvió el escáner, para explicar por qué no ha leído nada
function scanPage(what) {
  if (!window.Android) return null;
  const go = (text, cls = ' p') => `<button class="btn${cls} wide" type="button" data-scan-go>${text}</button>`;
  if (what === 'fallo' && scanLast)
    return `<header class="dh"><h1>No he leído ninguno</h1></header>
      <p class="what">${scanLast.unknown.length ? `He visto ${scanLast.unknown.length}, pero sus datos no cuadraban. Si llevan mote, quítaselo o no los reconoceré.` : 'La valoración tiene que estar abierta, con las tres barras a la vista.'}</p>
      ${go('Volver a intentarlo')}<button class="btn wide" type="button" data-diag>Enviar diagnóstico</button>`;
  // Lo que se pinta sobre el juego depende de la app instalada y de un permiso de Android: la página dice en qué caso estás.
  const app = window.Android.info ? JSON.parse(window.Android.info()) : null; // sin info(): una versión que no pinta nada sobre el juego
  // Los ajustes de Android, con el nombre que tienen en el móvil: en inglés si el móvil está en inglés.
  const [allow, restricted, unlock] = navigator.language.startsWith('es')
    ? ['Permitir mostrar sobre otras apps', 'Ajuste restringido', 'Permitir ajustes restringidos']
    : ['Allow display over other apps', 'Restricted setting', 'Allow restricted settings'];
  const about = app ? `<p class="note">Agenda GO ${esc(app.version)} · Android ${esc(app.android)}</p>` : '';
  // Falta el permiso: la página se dedica solo a conseguirlo. Es un ajuste especial de Android, que no sale entre los permisos normales de la app.
  if (app && !app.overlay)
    return `<header class="dh"><h1>Escanear</h1></header>
      <p class="what">Para pintar sobre el juego, Android pide un permiso.</p>
      <ol class="steps"><li><b>Toca «Dar el permiso»</b><span>Se abre una lista de apps.</span></li>
      <li><b>Busca Agenda GO, no Pokémon GO</b><span>El permiso es para esta app. Activa «${allow}» y vuelve aquí.</span></li>
      <li><b>¿Sale en gris o avisa «${restricted}»?</b><span><button class="lnk" type="button" data-overlay="app">Abre la ficha de la app</button>, toca los tres puntos de arriba y elige «${unlock}». Después repite el paso 2.</span></li></ol>
      <button class="btn p wide" type="button" data-overlay>Dar el permiso</button>${go('Escanear sin él', '')}${about}`;
  // La app instalada es anterior al marco y a las marcas del almacén (o a todo lo que se pinta sobre el juego): se ofrece la nueva.
  if (!app?.marks)
    return `<header class="dh"><h1>Escanear</h1></header>
      <p class="what">Hay versión nueva: marco de color en cada Pokémon y marcas en tu almacén.</p>
      <a class="btn p wide" href="${APK}">${ico('install')}Descargar la versión nueva</a>${go('Escanear con la que tengo', '')}
      <p class="note">Antes de instalarla, desinstala la que tienes. Se borra lo escaneado hasta ahora.</p>${about}`;
  return `<header class="dh"><h1>Escanear</h1></header>
    <p class="what">Sobre el juego verás cuáles tienes ya guardados.</p>
    <ol class="steps"><li><b>Acepta la captura</b><span>Android lo pide cada vez.</span></li>
    <li><b>Abre tu almacén</b><span class="mks"><i class="mk yes">${ico('keep')}</i>guardado<i class="mk no">${ico('x')}</i>sin guardar</span></li>
    <li><b>Abre uno sin guardar</b><span>El marco sale rojo.</span></li>
    <li><b>Valóralo</b><span>Vibra y el marco pasa a verde.</span></li>
    <li><b>Vuelve a Agenda GO</b><span>Tu colección se actualiza sola.</span></li></ol>
    ${go('Empezar')}${about}`;
}
function onScans() {
  const r = JSON.parse(window.Android.takeScans());
  if (!r.frames) return; // no llegó a capturar nada: se canceló el permiso
  let m;
  try { m = addScans(r.scans); } catch (err) { return toast(err.message, true); }
  const read = m.added + m.updated + m.same;
  scanLast = { ...r, unknown: m.unknown };
  if (!read) return location.hash === '#x/fallo' ? route() : (location.hash = '#x/fallo');
  render();
  location.hash = '#coleccion';
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  toast(`${pl(read, 'leído', 'leídos')}: ${pl(m.added, 'nuevo', 'nuevos')}, ${pl(m.updated, 'actualizado', 'actualizados')}${m.unknown.length ? ` · ${m.unknown.length} sin reconocer` : ''}.`);
}

// Colección: todos tus Pokémon, por PC si no se pide otra cosa, con orden y filtros.
const SORTS = [['cp', 'Por PC'], ['iv', 'Por IV'], ['lvl', 'Por nivel'], ['date', 'Por fecha'], ['name', 'Por nombre'], ['dex', 'Por Pokédex']];
const FLAGS = [['shiny', 'Variocolor', (m) => m.shiny], ['lu', 'Con suerte', (m) => m.lu], ['sh', 'Oscuros', (m) => m.sh], ['pu', 'Purificados', (m) => m.pu], ['fav', 'Favoritos', (m) => m.fav], ['bg', 'Fondo especial', (m) => m.bg]];
const abc = new Intl.Collator('es');
// La fecha de captura llega como la pinta el juego, «2025 02/07» (año, y día/mes): se ordena por año, mes y día.
const dateKey = (m) => {
  const p = /(\d{4}) (\d+)\/(\d+)/.exec(m.date || '');
  if (!p) return 0;
  const [d, mo] = +p[3] > 12 ? [+p[3], +p[2]] : [+p[2], +p[3]];
  return +p[1] * 10000 + mo * 100 + d;
};
const dateText = (m) => esc(m.date.split(' ').reverse().join('/'));
function allGrid() {
  const q = C.norm(ui.q);
  const on = FLAGS.filter(([id]) => ui.flags.includes(id));
  const rows = S.mons.map((m) => ({ m, sp: C.species(m.sp) })).filter((x) => (!q || C.norm(x.sp.n).includes(q) || C.norm(x.sp.en).includes(q)) && (!ui.ctype || x.sp.t.includes(ui.ctype)) && on.every(([, , test]) => test(x.m)));
  const by = { iv: (a, b) => ivPct(b.m) - ivPct(a.m), lvl: (a, b) => b.m.lvl - a.m.lvl, date: (a, b) => dateKey(b.m) - dateKey(a.m), name: (a, b) => abc.compare(a.sp.n, b.sp.n), dex: (a, b) => a.sp.dex - b.sp.dex }[ui.sort];
  rows.sort((a, b) => (by ? by(a, b) : 0) || b.m.cp - a.m.cp);
  // Debajo del nombre va el dato por el que se ordena.
  const sub = { lvl: (m) => `Nivel ${String(m.lvl).replace('.', ',')}`, date: (m) => (m.date ? dateText(m) : 'Sin fecha') }[ui.sort] || ((m) => `PC ${fmtN(m.cp)}`);
  return `${rows.length < S.mons.length ? `<p class="note">${fmtN(rows.length)} de ${fmtN(S.mons.length)}</p>` : ''}<div class="grid">${rows.slice(0, ui.limAll).map((x) => monTile(x.m, { sp: x.sp, chip: `${ivPct(x.m)} %`, sub: sub(x.m) })).join('')}</div>
    ${rows.length > ui.limAll ? `<button class="btn wide" type="button" data-more="limAll">Ver más · quedan ${fmtN(rows.length - ui.limAll)}</button>` : ''}`;
}

function coleccion() {
  if (!S.mons.length)
    // Tres carátulas de muestra, con lo mismo que llevará cada una de las tuyas: IV, nombre y PC (a nivel 40).
    return `<div class="onb"><div class="fan" aria-hidden="true">${[['kyogre', 15, 14, 15], ['rayquaza', 15, 15, 15], ['mewtwo', 15, 15, 13]].map(([id, a, d, s]) => ({ sp: C.species(id), a, d, s })).filter((m) => m.sp).map((m) => `<span class="tile" style="--tc:${TYPE_COLOR[m.sp.t[0]]}">${sprite(m.sp, '', 'sp', false, true)}<span class="r">${ivPct(m)} %</span><span class="m"><b>${esc(m.sp.n)}</b><span>PC ${fmtN(C.calcCP(m.sp, m.a, m.d, m.s, 40))}</span></span></span>`).join('')}</div><h1>Tu colección</h1><p>Importa tus Pokémon y la app te dirá qué transferir, qué subir y qué equipo llevar a cada incursión. Se guardan solo en este dispositivo.</p>
      ${window.Android ? scanBtn('Escanear mis Pokémon') : ''}${fileBtn('Importar de Poke Genie', window.Android ? '' : ' p')}
      <button class="btn" type="button" data-demo>Probar con un ejemplo</button>${how}</div>${credits}`;
  const age = Date.now() - S.meta.date;
  const flags = FLAGS.filter(([, , test]) => S.mons.some(test)); // solo los rasgos que tiene alguno de los tuyos
  ui.flags = ui.flags.filter((id) => flags.some(([f]) => f === id));
  return `<div class="bar"><h1>Colección</h1><span class="count">${fmtN(S.mons.length)}</span></div>
    <div class="fresh"><span>${S.meta.demo ? 'Colección de ejemplo' : S.meta.date ? `Actualizada ${age < 60000 ? 'ahora' : `hace ${span(age)}`}` : 'Tu colección'}</span>${window.Android ? scanBtn('Escanear') : fileBtn(S.meta.demo ? 'Importar la mía' : 'Actualizar')}</div>
    <div class="tools"><label class="field">${ico('search')}<input id="cq" type="search" placeholder="Buscar" autocomplete="off" value="${esc(ui.q)}" aria-label="Buscar en tu colección"></label>
    <select id="sort" aria-label="Ordenar">${SORTS.map(([v, n]) => `<option value="${v}"${v === ui.sort ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="tp" role="group" aria-label="Filtrar por tipo">${C.TYPES.map((t) => `<button type="button" data-ctype="${t}" aria-pressed="${t === ui.ctype}" aria-label="${TYPE_ES[t]}">${tyIcon(t, 36)}</button>`).join('')}</div>
    ${flags.length ? `<div class="chips" role="group" aria-label="Filtrar por rasgo">${flags.map(([id, n]) => `<button class="chip" type="button" data-flag="${id}" aria-pressed="${ui.flags.includes(id)}">${n}</button>`).join('')}</div>` : ''}
    <div id="all">${allGrid()}</div>
    <div class="acts">${window.Android ? fileBtn('Importar de Poke Genie') : ''}<button class="btn danger" type="button" data-wipe>${ico('trash')}<span>Borrar mi colección</span></button></div>${how}${credits}`;
}

// Gestión: qué hacer con lo que tienes (transferir, subir, evolucionar), tus mejores por tipo y por liga.
function gestion() {
  if (!S.mons.length) return `<div class="bar"><h1>Gestión</h1></div><div class="empty"><h2>Aún no hay colección</h2><p>Con tus Pokémon, aquí verás cuáles transferir, subir o evolucionar.</p><a class="btn p" href="#coleccion">Ir a Colección</a></div>`;
  const a = analysis();
  ui.type ||= a.power.find((x) => x.k.type)?.k.type || 'dragon';
  const seg = a[ui.seg];
  const segTile = { transfer: (x) => ({ chip: `${x.iv} %`, sub: `PC ${fmtN(x.m.cp)}` }), power: (x) => ({ chip: fmtK(x.dust), sub: upSub(x) }), evolve: (x) => ({ chip: x.candy || '—', sub: `a ${esc(x.to.n)}` }) }[ui.seg];
  const hint = { transfer: `IV de cada uno. Nunca aparecen legendarios, con suerte ni favoritos.${S.meta.hasShiny ? '' : ' El archivo no marca los shiny: compruébalo en el juego.'}`, power: 'Polvos para subir cada uno al nivel indicado, del más alto en el meta al más bajo.', evolve: 'Caramelos que cuesta cada evolución.' }[ui.seg];
  const ti = typeInfo(ui.type);
  const shown = ui.lim || 12;
  const segTiles = seg.slice(0, shown).map((x) => monTile(x.m, { sp: x.sp, ...segTile(x) }));
  let h = `<div class="bar"><h1>Gestión</h1></div>
    <div class="seg" role="tablist">${SEG.map(([id, n]) => `<button type="button" role="tab" data-seg="${id}" aria-selected="${id === ui.seg}"><b>${a[id].length}</b><span>${n}</span></button>`).join('')}</div>
    <p class="hint">${hint}</p>
    ${ui.lim ? `<div class="grid">${segTiles.join('')}</div>` : rail(segTiles)}
    ${seg.length ? '' : '<p class="note">Nada que hacer aquí por ahora.</p>'}${seg.length > shown ? `<button class="btn wide" type="button" data-more="lim">${ui.lim ? `Ver más · quedan ${seg.length - shown}` : `Ver los ${seg.length}`}</button>` : ''}`;
  h += sec('Tus mejores por tipo', `<div class="tp" role="group" aria-label="Tipo de ataque">${C.TYPES.map((t) => `<button type="button" data-type="${t}" aria-pressed="${t === ui.type}" aria-label="${TYPE_ES[t]}">${tyIcon(t, 36)}</button>`).join('')}</div>
    ${ti.team.length ? rail(ti.team.map((r) => teamTile(r, ti.ref))) : `<p class="note">No tienes atacantes de tipo ${TYPE_ES[ui.type]}.</p>`}`, `<span class="tr"><span>${TYPE_ES[ui.type]}</span>${ti.team.length ? teamRank(ti.score, true) : ''}</span>`);
  for (const lg of C.LEAGUES) {
    const best = a.pvpBest[lg.cap].slice(0, 10);
    if (best.length) h += sec(lg.n, rail(best.map((x) => monTile(x.m, { sp: x.u.sp, chip: `nº ${x.u.rank}`, sub: `IV al ${x.fit.pct.toFixed(0)} %` }))), `<span>${best.length}</span>`);
  }
  return h + credits;
}

// ---------- Fichas ----------
const weakRow = (sp) => `<div class="wk">${C.weaknesses(sp.t).map((w) => `<span>${tyIcon(w.t, 40)}<b>×${String(+w.x.toFixed(2)).replace('.', ',')}</b>${TYPE_ES[w.t]}</span>`).join('')}</div>`;

function ratings(sp, u) {
  const rg = C.raidGrade(u.raid);
  if (!rg && !u.pvp.some(C.pvpGrade)) return '<span class="rks"><span class="rk none">No destaca en incursiones ni PvP</span></span>';
  const out = [rg ? `<span class="rk ${rg}">${tyIcon(u.raid.type, 22)}Incursiones · nº ${u.raid.rank}${u.raid.sp !== sp ? ` como ${esc(u.raid.sp.n)}` : ''}</span>` : '<span class="rk none">Incursiones · no destaca</span>'];
  const lg = u.pvp.filter(C.pvpGrade);
  out.push(...lg.map((p) => `<span class="rk ${C.pvpGrade(p)}">${p.n} · nº ${p.rank}${p.sp !== sp ? ` como ${esc(p.sp.n)}` : ''}</span>`));
  if (!lg.length) out.push('<span class="rk none">PvP · no destaca</span>');
  return `<span class="rks">${out.join('')}</span>`;
}

function bossBody(sp, tier, shadow) {
  const info = bossInfo(sp, tier);
  const gen = [info.gen.mega, ...info.gen.top].filter(Boolean);
  let h = sec('Débil a', weakRow(sp));
  if (info.team.length) {
    const notes = [];
    if (info.mega) notes.push(['evolve', `Megaevoluciona a tu ${esc(info.mega.base.n)}: potencia los ataques de ${info.mega.sp.t.map((t) => TYPE_ES[t]).join(' y ')} de todo el grupo.`]);
    for (const r of info.team) if (r.tm) notes.push(['bulb', `${esc(r.sp.n)} rendiría más con ${moves(r.tm)} (${r.tm.elite ? 'MT élite' : 'MT'}).`]);
    for (const r of info.evolve) {
      const candy = C.evoCandy(r.sp, r.evo.sp);
      notes.push(['power', `Evoluciona tu <a href="#p/${monIndex().get(r.m)}">${esc(r.sp.n)} ${r.m.a}/${r.m.d}/${r.m.s}</a> a ${esc(r.evo.sp.n)} y entra en el equipo${candy ? ` · ${candy} caramelos` : ''}.`]);
    }
    h += sec('Tu equipo', `<p class="hint">Cada % es el daño de ese Pokémon frente al mejor atacante posible.</p><div class="grid">${info.team.map((r) => teamTile(r, info.ref)).join('')}</div>${notes.length ? tips(notes) : ''}`, `<span class="tr">${teamRank(info.score)}</span>`);
    h += sec('Los mejores del juego', rail(gen.map((r) => teamTile(r, info.ref))), '<span>nivel 40 · IV perfectos</span>');
  } else {
    h += sec('Los mejores atacantes', `<div class="grid">${gen.slice(0, 6).map((r) => teamTile(r, info.ref)).join('')}</div>`, '<span>nivel 40 · IV perfectos</span>');
    h += '<a class="promo" href="#coleccion"><b>Importa tu colección</b><span>Aquí saldrá tu equipo con tus Pokémon.</span>' + ico('chevron') + '</a>';
  }
  return h + sec('¿Merece la pena conseguirlo?', ratings(sp, C.usefulness(sp, shadow)) + owned(sp, shadow));
}

// Lo que el jugador ya tiene de la línea evolutiva de una especie, y qué le falta.
function owned(sp, shadow) {
  if (!S.mons.length) return '';
  const line = C.sameLine(sp);
  const own = S.mons.filter((m) => line.has(m.sp) && !m.sh === !shadow).sort((a, b) => b.a + b.d + b.s - (a.a + a.d + a.s));
  const u = C.usefulness(sp, shadow);
  const notes = [];
  if (!own.length) notes.push(['bulb', 'No tienes ninguno de esta línea.']);
  if (C.raidGrade(u.raid)) notes.push(own[0] && own[0].a + own[0].d + own[0].s >= 41 ? ['keep', 'Para incursiones ya tienes uno bueno.'] : ['bulb', 'Para incursiones busca uno 14/14/14 o mejor.']);
  for (const p of u.pvp.filter((l) => C.pvpGrade(l) && l.cap < 10000)) {
    const best = Math.max(0, ...own.map((m) => C.pvpFit(p.sp, m, p.cap)?.pct || 0));
    notes.push(best >= 97 ? ['keep', `${p.n}: ya tienes uno al ${best.toFixed(0)} % del óptimo.`] : ['bulb', `${p.n}: te falta uno bueno; busca ataque bajo con defensa y PS altos.`]);
  }
  if (!C.raidGrade(u.raid) && !u.pvp.some(C.pvpGrade)) notes.push(['bulb', 'No mejora tu equipo: interesa por los polvos y el shiny.']);
  return `${own.length ? `<h3 class="sub">Los tuyos · ${own.length}</h3>${rail(own.slice(0, 12).map((m) => monTile(m, { chip: `${ivPct(m)} %`, sub: `PC ${fmtN(m.cp)}` })))}` : ''}${tips(notes)}`;
}

function bossPage(id, flags = '') {
  const sp = C.species(id);
  if (!sp) return null;
  const shadow = flags.includes('s');
  const tier = +flags.replace(/\D/g, '') || undefined;
  const fd = S.raids.find((b) => b.sp === sp && b.shadow === shadow);
  return `<header class="dh" style="--tc:${TYPE_COLOR[sp.t[0]]}">${sprite(sp, fd?.img, 'big', false, true)}
    <h1>${esc(sp.n)}${shadow ? ' oscuro' : ''}</h1><p class="meta">${typeChips(sp)}${fd ? `<span class="tag">${tierTag(fd.tier)}</span>` : ''}${fd?.shiny ? '<span class="tag">Shiny posible</span>' : ''}</p></header>
    ${fd?.cp ? `<div class="kv"><div><b>${fmtN(fd.cp)}</b><span>PC con IV perfectos</span></div><div><b>${fmtN(fd.cpBoost)}</b><span>con clima a favor</span></div></div>` : ''}${bossBody(sp, tier, shadow)}`;
}

function speciesPage(id, flags = '') {
  const sp = C.species(id);
  if (!sp) return null;
  const shadow = flags.includes('s');
  return `<header class="dh" style="--tc:${TYPE_COLOR[sp.t[0]]}">${sprite(sp, '', 'big', false, true)}<h1>${esc(sp.n)}${shadow ? ' oscuro' : ''}</h1><p class="meta">${typeChips(sp)}</p></header>
    <div class="kv"><div><b>${fmtN(sp.sd)}</b><span>polvos por captura</span></div>${sp.cd ? `<div><b>${sp.cd}</b><span>caramelos para evolucionar</span></div>` : ''}</div>
    ${sec('Para qué sirve', ratings(sp, C.usefulness(sp, shadow)) + owned(sp, shadow))}`;
}

const VERDICT = { transfer: 'Transferir', power: 'Subir', evolve: 'Evolucionar', keep: 'Conservar' };
// La ficha de uno de los tuyos: arriba él y sus tres cifras, luego qué hacer con él, y debajo un panel por tema.
function monPage(i) {
  const m = S.mons[i];
  const sp = m && C.species(m.sp);
  if (!sp) return null;
  const u = C.usefulness(sp, m.sh);
  const v = verdict(m);
  const goal = (k) => (k.kind === 'raid' ? `${esc(k.sp.n)} es el nº ${k.rank} de tipo ${TYPE_ES[k.type]}` : `${esc(k.sp.n)} es el nº ${k.rank} en ${k.n}`);
  const why = { transfer: () => esc(v.row.why), power: () => `${goal(v.row.k)} · ${fmtN(v.row.dust)} polvos hasta nivel ${v.row.target}${v.row.target > 40 ? ' (caramelos XL)' : ''}`, evolve: () => `A ${esc(v.row.to.n)}${v.row.candy ? ` por ${v.row.candy} caramelos` : ''}: ${goal(v.row.k)}`, keep: () => 'Nada que hacer con él ahora.' }[v.kind]();
  const bar = (n, val) => `<span>${n}</span><i style="--p:${val / 15}"></i><b>${val}</b>`;
  const pn = (name, body, side = '') => `<section class="pn"><div class="ph"><h2>${name}</h2>${side}</div>${body}</section>`;
  const mv = [m.f, m.c1, m.c2].map((x) => x && C.move(x)).filter(Boolean);
  const traits = [m.sh && 'Oscuro', m.pu && 'Purificado', m.shiny && 'Variocolor', m.bg && 'Fondo especial', m.lu && 'Con suerte', m.fav && 'Favorito'].filter(Boolean);
  let h = `<header class="dh" style="--tc:${TYPE_COLOR[sp.t[0]]}">${sprite(sp, '', 'big', m.shiny, true)}<h1>${esc(sp.n)}</h1>
    <p class="meta">${typeChips(sp)}${traits.map((t) => `<span class="tag">${t}</span>`).join('')}</p></header>
    <div class="st"><div><b>${fmtN(m.cp)}</b><span>PC</span></div><div><b>${String(m.lvl).replace('.', ',')}</b><span>Nivel</span></div><div><b>${ivPct(m)} %</b><span>IV</span></div></div>
    <div class="vd ${v.kind}">${ico(v.kind)}<div><b>${VERDICT[v.kind]}</b><span>${why}</span></div></div>
    ${pn('IV', `<div class="iv">${bar('Ataque', m.a)}${bar('Defensa', m.d)}${bar('PS', m.s)}</div>`)}`;
  if (mv.length) h += pn('Ataques', `<div class="rks">${mv.map((x) => `<span class="rk">${tyIcon(x.t, 22)}${esc(x.n)}</span>`).join('')}</div>`);
  h += pn('Para qué sirve', ratings(sp, u));
  const costs = [40, 50].filter((l) => m.lvl < l).map((l) => `<div><b>${fmtK(C.dustCost(m, l))}</b><span>polvos hasta nivel ${l}</span></div>`).join('');
  if (costs) h += pn('Subirlo cuesta', `<div class="kv">${costs}</div>`);
  const fits = u.pvp.filter(C.pvpGrade).map((p) => ({ p, fit: C.pvpFit(p.sp, m, p.cap) }));
  if (fits.length)
    h += pn('En PvP', `<div class="lgs">${fits.map(({ p, fit }) => `<div class="lg"><b>${p.n}</b><span class="n">nº ${p.rank}</span>${fit
      ? `<i style="--p:${fit.pct / 100}"></i><span>IV al ${fit.pct.toFixed(1).replace('.', ',')} % · nivel ${fit.lvl} · PC ${fmtN(fit.cp)}${fit.lvl > m.lvl ? ` · ${fmtK(C.dustCost(m, fit.lvl))} polvos` : ' · listo'}</span>`
      : '<span>Ya se pasa del límite de PC.</span>'}</div>`).join('')}</div>`);
  const evos = sp.ev.map((e) => C.species(e)).filter(Boolean);
  if (evos.length) h += pn('Evoluciona a', evos.map((e) => `<a class="row" href="#s/${e.id}/${m.sh ? 's' : ''}">${sprite(e, '', 'sp sm')}<b>${esc(e.n)}</b><span class="val">${C.evoCandy(sp, e) || '—'} caramelos</span></a>`).join(''));
  return h + (m.date ? `<p class="foot">Capturado el ${dateText(m)}</p>` : '');
}

function eventPage(id) {
  const e = S.events.find((x) => x.id === id);
  if (!e) return null;
  const now = Date.now();
  const live = isLive(e, now) && isOpen(e, now);
  let h = `<header class="dh${e.img ? ' art' : ''}">${e.img ? `<img class="bg" src="${esc(e.img)}" alt="">` : ''}
    <p class="on">${live ? `<b class="live">En directo</b>${e.end ? ` quedan ${span(e.end - now)}` : ''}` : e.start > now ? `<b class="soon">Próximo</b> empieza en ${span(e.start - now)}` : ''}</p>
    <h1>${esc(title(e))}</h1><p class="kd">${kind(e)} · ${esc(range(e))}</p></header><p class="what">${WHAT[e.type] || WHAT.default}</p>`;
  if (e.bonuses.length) h += sec('Bonus', rail(e.bonuses.map((b) => { const p = bonusParts(b); return `<div class="bn">${p.big ? `<b>${esc(p.big)}</b>` : ''}<span>${esc(p.text)}</span></div>`; })));
  const known = e.spawns.filter((s) => s.sp);
  const dust = (s) => fmtN(s.sp.sd * e.dustX);
  // Uno o dos protagonistas: cada uno con para qué sirve a la vista. Si son muchos, carátulas con los polvos.
  if (known.length && known.length <= 2)
    h += sec(known.length > 1 ? 'Protagonistas' : 'Protagonista', known.map((s) => `<a class="brow" href="#s/${s.sp.id}/${s.shadow ? 's' : ''}" style="--tc:${TYPE_COLOR[s.sp.t[0]]}"><span class="ps">${sprite(s.sp, s.img, 'sp', false, true)}</span>
      <span class="bi"><b>${esc(s.sp.n)}${s.shadow ? ' oscuro' : ''}</b><span class="ws">${dust(s)} polvos por captura${s.shiny ? ' · shiny posible' : ''}</span>${ratings(s.sp, C.usefulness(s.sp, s.shadow))}</span></a>`).join(''));
  else if (known.length)
    h += sec('Protagonistas', rail(known.map((s) => {
      const u = C.usefulness(s.sp, s.shadow);
      const use = C.raidGrade(u.raid) === 'good' ? 'Top en incursiones' : u.pvp.some((p) => C.pvpGrade(p) === 'good') ? 'Meta en PvP' : C.raidGrade(u.raid) || u.pvp.some(C.pvpGrade) ? 'Útil' : 'No destaca';
      return tile(s.sp, { href: `#s/${s.sp.id}/${s.shadow ? 's' : ''}`, img: s.img, chip: dust(s), tag: (s.shadow ? DARK : '') + (s.shiny ? mark('sparkles', 'Shiny posible') : ''), sub: use });
    })), '<span>polvos por captura</span>');
  for (const b of e.bosses) {
    if (!b.sp) continue;
    const tier = b.tier === 'mega' ? undefined : b.tier;
    const info = bossInfo(b.sp, tier);
    const rows = info.team.length ? info.team : [info.gen.mega, ...info.gen.top].filter(Boolean).slice(0, 6);
    h += sec(`${info.team.length ? 'Tu equipo contra' : 'Los mejores contra'} ${esc(b.sp.n)}`, weakRow(b.sp) + rail(rows.map((r) => teamTile(r, info.ref))), `<a href="#j/${bossKey(b)}">Ficha ${ico('chevron')}</a>`);
  }
  for (const b of e.maxBoss) h += sec(`Jefe Max: ${esc(b.sp.n)}`, weakRow(b.sp) + tips([['bulb', 'Solo luchan tus Pokémon con Dinamax; el archivo de Poke Genie no dice cuáles lo son.']]));
  if (e.cat.id === 'pvp') {
    for (const lg of C.LEAGUES.filter((l) => l.re.test(e.name))) {
      const best = S.mons.length ? analysis().pvpBest[lg.cap].slice(0, 10) : [];
      h += best.length
        ? sec(`${lg.n}: tus mejores`, rail(best.map((x) => monTile(x.m, { sp: x.u.sp, chip: `nº ${x.u.rank}`, sub: `IV al ${x.fit.pct.toFixed(0)} %` }))))
        : sec(`${lg.n}: lo más fuerte`, rail(C.topPvp(lg.cap, 10).map((r) => tile(r.sp, { href: `#s/${r.sp.id}/${r.sh ? 's' : ''}`, chip: `nº ${r.rank}`, tag: r.sh ? 'Oscuro' : '' }))));
    }
    if (/\bcup\b/i.test(e.name)) h += tips([['bulb', 'Incluye una copa con reglas propias: no todos estos Pokémon valen en ella.']]);
  }
  const tp = (TIPS[e.type] || []).map((t) => ['bulb', t]);
  if (tp.length) h += sec('Cómo aprovecharlo', tips(tp));
  if (e.link) h += `<a class="btn wide" href="${esc(e.link)}" target="_blank" rel="noopener">Todos los detalles en LeekDuck ${ico('external')}</a>`;
  return h;
}

// ---------- Navegación ----------
const TABS = { hoy, eventos, incursiones, coleccion, gestion };
let tab = 'hoy';
let hops = 0; // saltos dentro de la app: decide si «volver» retrocede o va a la pestaña
const scrolls = {};

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const idle = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 600 }) : (fn) => setTimeout(fn, 0);
// Lo que queda por debajo de la pantalla sube y aparece una sola vez, al llegar a él.
const io = 'IntersectionObserver' in window && !calm.matches
  ? new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.classList.remove('rv'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -30px' })
  : null;
// La valoración de tu equipo contra un jefe solo se calcula cuando su ficha o su fila anda cerca de la pantalla.
const near = 'IntersectionObserver' in window
  ? new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.dataset.due = 1; near.unobserve(e.target); } fillScores(); }, { rootMargin: '300px' })
  : null;
function wire(root) {
  near?.disconnect();
  for (const el of $$('[data-boss]:not([data-due])')) near ? near.observe(el) : (el.dataset.due = 1);
  if (io) {
    io.disconnect(); // suelta lo que hubiera de la pantalla anterior
    for (const el of $$('.sec, .brow, .list > .card, .pn', root).filter((x) => x.getBoundingClientRect().top > innerHeight)) el.classList.add('rv');
    for (const el of $$('.rv')) io.observe(el);
  }
  fillScores();
}
let filling = false;
let moved = 0; // última vez que se deslizó algo: mientras la pantalla se mueve no se calcula ningún equipo
addEventListener('scroll', () => { moved = performance.now(); }, { capture: true, passive: true });
// Un jefe por turno y solo cuando el móvil está libre, para no frenar la pantalla: lo fuerte que es tu equipo y, en las filas, sus caras.
function fillScores() {
  if (filling) return;
  filling = true;
  idle(function step() {
    if (performance.now() - moved < 160) return void setTimeout(() => idle(step), 160);
    const el = $('[data-boss][data-due]:not([data-ok])');
    if (!el) { filling = false; return; }
    el.dataset.ok = 1;
    idle(step); // el siguiente queda pedido antes de calcular: si este fallase, los demás siguen
    const [id, flags] = el.dataset.boss.split('/');
    const sp = C.species(id);
    if (!sp) return;
    const info = bossInfo(sp, +flags.replace(/\D/g, '') || undefined);
    if (info.score == null) return;
    // En el botón de la cabecera va con palabras; en fichas y filas, con la nota.
    if (el.classList.contains('btn')) el.textContent = `Tu equipo: ${rank(info.score)[2]}`;
    else {
      const slot = $('.tr', el) || $('.m > span', el);
      if (slot) slot.innerHTML = teamRank(info.score);
    }
    const tm = $('.tm', el);
    if (tm) fillFaces(tm, info);
  });
}
// Las caras del equipo en una fila de jefe. Son imágenes sin texto: los nombres van en la etiqueta.
function fillFaces(tm, info) {
  const rows = (info.team.length ? info.team : info.gen.top).slice(0, 6);
  tm.innerHTML = rows.map((r) => sprite(r.sp)).join('');
  tm.setAttribute('role', 'img');
  tm.setAttribute('aria-label', `${info.team.length ? 'Tu equipo' : 'Los mejores'}: ${rows.map((r) => r.sp.n).join(', ')}`);
}

let paints = 0;
function render() {
  const n = ++paints;
  view.innerHTML = TABS[tab](Date.now());
  view.dataset.tab = tab;
  wire(view);
  if (tab === 'eventos' && later) idle(() => {
    if (n !== paints || !later) return; // ya se ha pintado otra cosa
    $('.list', view).insertAdjacentHTML('beforeend', later());
    later = null;
    wire(view);
  });
  const cur = $(".tp [aria-pressed=\"true\"]", view); // el tipo elegido, a la vista
  if (cur) cur.parentElement.scrollLeft = cur.offsetLeft - 160;
  if (S.mons.length) idle(analysis); // el análisis de la colección, hecho de antemano para cuando se abra una ficha o Gestión
}
// Entradas cortas, solo con opacidad y desplazamiento: el móvil las mueve sin volver a pintar la pantalla.
const enter = (el, x, y) => { if (!calm.matches) el.animate([{ opacity: 0, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.16, 1, .3, 1)' }); };
let turn = 0; // el último cambio de pestaña pedido: si llega otro antes de pintar, el anterior se descarta
let opener = null; // lo que tenía el foco al abrir la ficha, para devolvérselo al cerrar
const behind = (off) => { view.inert = $('#tabs').inert = off; };
function showDetail(html) {
  detail.innerHTML = `<button class="back" type="button" data-back aria-label="Volver">${ico('back')}</button>${html}`;
  if (detail.hidden) {
    opener = document.activeElement;
    detail.hidden = false;
    $('#scrim').hidden = false;
    document.documentElement.classList.add('dt');
    behind(true);
  }
  detail.scrollTop = 0;
  wire(detail);
  enter(detail, 0, 22);
  $('.back', detail)?.focus({ preventScroll: true });
}
function hideDetail() {
  if (detail.hidden) return;
  detail.hidden = true;
  $('#scrim').hidden = true;
  document.documentElement.classList.remove('dt');
  behind(false);
  opener?.focus?.({ preventScroll: true });
}
function route() {
  const [head, a, b] = decodeURIComponent(location.hash.slice(1)).split('/');
  const page = { e: eventPage, j: bossPage, p: (i) => monPage(+i), s: speciesPage, x: scanPage }[head];
  if (page) {
    const html = page(a, b);
    if (html) return showDetail(html);
    if (!S.t) return; // el calendario aún no ha llegado: se reintenta al pintarlo
    return location.replace(`#${tab}`);
  }
  hideDetail();
  const next = TABS[head] ? head : 'hoy';
  const order = Object.keys(TABS);
  if (next !== tab || !view.firstChild) {
    const first = !view.firstChild;
    const dir = Math.sign(order.indexOf(next) - order.indexOf(tab));
    scrolls[tab] = scrollY;
    tab = next;
    const paint = () => {
      render();
      scrollTo(0, scrolls[tab] || 0);
      if (!first) enter(view, dir * 16, 0); // la pantalla nueva entra desde el lado de su pestaña
    };
    // La marca de la pestaña se mueve en el acto y la pantalla nueva se pinta un fotograma después: el toque no espera por ella.
    const n = ++turn;
    if (first) paint();
    else requestAnimationFrame(() => setTimeout(() => { if (n === turn) paint(); }));
  }
  for (const el of $$('#tabs a')) el.dataset.tab === tab ? el.setAttribute('aria-current', 'page') : el.removeAttribute('aria-current');
  $('#tabs').style.setProperty('--i', order.indexOf(tab)); // la marca de la pestaña elegida se desliza hasta ella
}
const goBack = () => (hops > 0 ? history.back() : (location.hash = `#${tab}`));

let toastTimer = 0;
function toast(text, bad) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.toggle('bad', !!bad);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
}
async function importFrom(getText, demo) {
  try {
    toast(setMons(await getText(), demo));
    render();
  } catch (err) {
    // Los fallos de red llegan como TypeError con texto técnico en inglés.
    toast(err instanceof TypeError ? 'No he podido leer el archivo. Comprueba la conexión y vuelve a intentarlo.' : err.message, true);
  }
}
const repaint = (same) => {
  for (const b of $$('[data-refresh]')) b.classList.remove('spin');
  if (same && view.firstChild) {
    if (tab === 'hoy' && !S.offline) $('.foot', view)?.remove(); // ha vuelto la conexión
    return;
  }
  const first = !view.firstChild || $('.sk', view);
  if ((detail.hidden && tab !== 'coleccion' && tab !== 'gestion') || first) render(); // Colección y Gestión no dependen del calendario
  if (first && S.events.length) {
    view.classList.add('intro');
    setTimeout(() => view.classList.remove('intro'), 1800);
    if (detail.hidden) route(); // por si se abrió directamente en la ficha de un evento
  }
};

function onClick(ev) {
  const t = ev.target;
  const hit = (s) => t.closest(s);
  let el;
  // Repinta sin que las filas de filtros pierdan su desplazamiento.
  const redraw = () => {
    const keep = ['.chips', '.tp'].map((s) => [s, $(s, view)?.scrollLeft]);
    render();
    for (const [s, x] of keep) if (x != null && $(s, view)) $(s, view).scrollLeft = x;
  };
  if (hit('[data-back]') || t.id === 'scrim') goBack();
  else if ((el = hit('[data-refresh]'))) { el.classList.add('spin'); refresh(repaint); }
  else if ((el = hit('[data-f]'))) { ui.filter = el.dataset.f; redraw(); } // no se guarda: Eventos abre siempre en «Todos»
  else if ((el = hit('[data-seg]'))) { ui.seg = el.dataset.seg; ui.lim = 0; redraw(); }
  else if ((el = hit('[data-type]'))) { ui.type = el.dataset.type; redraw(); }
  else if ((el = hit('[data-ctype]'))) { ui.ctype = ui.ctype === el.dataset.ctype ? '' : el.dataset.ctype; ui.limAll = 30; redraw(); } // tocar el tipo elegido lo quita
  else if ((el = hit('[data-flag]'))) { ui.flags = ui.flags.includes(el.dataset.flag) ? ui.flags.filter((f) => f !== el.dataset.flag) : [...ui.flags, el.dataset.flag]; ui.limAll = 30; redraw(); }
  else if ((el = hit('[data-more]'))) { ui[el.dataset.more] += 60; if (el.dataset.more === 'limAll') $('#all').innerHTML = allGrid(); else render(); }
  else if (hit('[data-scan]')) location.hash = '#x';
  else if (hit('[data-scan-go]')) {
    window.Android.setKnown?.(S.meta.demo ? '' : C.knownLines(S.mons)); // las versiones anteriores de la app no pintan nada sobre el juego
    window.Android.startScan();
  }
  else if ((el = hit('[data-overlay]'))) window.Android.askOverlay(el.dataset.overlay === 'app');
  else if (hit('[data-diag]')) window.Android.share(JSON.stringify({ ...scanLast, app: window.Android.info && JSON.parse(window.Android.info()) }));
  else if (hit('[data-install]')) {
    if (installEvt) { installEvt.prompt(); installEvt = null; }
    else toast(/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'En Safari: toca Compartir y luego «Añadir a pantalla de inicio».' : 'Abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');
  }
  else if (hit('[data-demo]')) importFrom(async () => (await fetch('ejemplo.csv')).text(), true);
  else if ((el = hit('[data-wipe]'))) {
    if (!el.dataset.sure) { el.dataset.sure = 1; el.lastElementChild.textContent = 'Toca otra vez para borrarla'; return; }
    wipe();
    toast('Colección borrada de este dispositivo.');
    render();
    scrollTo(0, 0);
  }
}

async function boot() {
  for (const a of $$('#tabs a')) a.insertAdjacentHTML('afterbegin', ico(a.dataset.tab));
  view.innerHTML = skeleton;
  try {
    C.init(await (await fetch('data.json')).json());
  } catch {
    view.innerHTML = '<div class="empty"><h2>No se han podido cargar los datos del juego</h2><p>Recarga la página con conexión.</p></div>';
    return;
  }
  dropUnknown();
  document.addEventListener('click', onClick);
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'q') $('#hits').innerHTML = bossResults(ev.target.value);
    else if (ev.target.id === 'cq') { ui.q = ev.target.value; ui.limAll = 30; $('#all').innerHTML = allGrid(); }
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.type === 'file' && t.files[0]) importFrom(() => t.files[0].text(), false);
    else if (t.id === 'sort') { ui.sort = t.value; $('#all').innerHTML = allGrid(); }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !detail.hidden) goBack(); });
  // Al tocar, la pieza se hunde hacia el dedo y se enciende; los botones sueltan además una onda desde el punto de contacto.
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest?.('.btn, .tile, .card, .brow, .chip, .promo, .row, .seg button, .tp button, #tabs a, .ib, .back');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width;
    const y = (ev.clientY - r.top) / r.height;
    el.style.setProperty('--px', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--py', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--ry', `${((x - 0.5) * 16).toFixed(1)}deg`);
    el.style.setProperty('--rx', `${((0.5 - y) * 16).toFixed(1)}deg`);
    el.classList.add('pr');
    if (el.classList.contains('btn')) { el.classList.remove('rp'); void el.offsetWidth; el.classList.add('rp'); }
    const off = () => { el.classList.remove('pr'); removeEventListener('pointerup', off, true); removeEventListener('pointercancel', off, true); };
    addEventListener('pointerup', off, true);
    addEventListener('pointercancel', off, true);
  }, { passive: true });
  // Un icono que no existe pasa al siguiente repuesto y, si no queda ninguno, se oculta.
  document.addEventListener('error', (ev) => {
    const img = ev.target;
    if (img.tagName !== 'IMG') return;
    const rest = (img.dataset.fb || '').split(' ').filter(Boolean);
    if (rest.length) { img.dataset.fb = rest.slice(1).join(' '); img.src = rest[0]; } else img.style.visibility = 'hidden';
  }, true);
  addEventListener('hashchange', () => { hops++; route(); });
  // Cada minuto se refrescan cuentas atrás y barras, sin tocar lo que el usuario tenga abierto o deslizado.
  const loaded = Date.now();
  let asked = loaded;
  // Al volver a la app se piden otra vez eventos y jefes. Si lleva medio día abierta se recarga entera, para traer también los datos del juego y la versión nueva.
  const again = (resume) => {
    const now = Date.now();
    if (document.hidden) return;
    if (resume && now - loaded > 12 * 3600e3 && navigator.onLine) location.reload();
    else if (now - asked > 30 * 60e3) { asked = now; refresh(repaint); }
  };
  document.addEventListener('visibilitychange', () => again(true));
  addEventListener('scans', onScans); // la app Android avisa al volver del juego
  addEventListener('app', () => { if (location.hash === '#x') route(); }); // y cada vez que vuelves a ella: el permiso de pintar sobre el juego puede haber cambiado
  addEventListener('appinstalled', () => { installEvt = null; if (tab === 'hoy' && detail.hidden) render(); });
  navigator.serviceWorker?.register('sw.js').catch(() => {}); // sin él la app funciona igual, solo que no abre sin conexión
  setInterval(() => { again(); if (detail.hidden && scrollY < 40 && tab === 'hoy' && S.events.length && !$$('.rail', view).some((r) => r.scrollLeft > 0)) render(); }, 60000);
  route();
  refresh(repaint);
  if (window.Android) onScans(); // por si la página se ha recargado con un escaneo sin recoger
}

boot();
