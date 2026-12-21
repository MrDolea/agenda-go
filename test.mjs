// Comprobación de los cálculos con valores conocidos del juego. Uso: node test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as C from './calc.js';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
C.init(JSON.parse(read('./data.json')));
const sp = C.species;
const near = (a, b) => assert(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);

// Tipos
near(C.eff('rock', ['fire', 'flying']), 2.56);
near(C.eff('electric', ['ground']), 0.390625);
near(C.eff('ground', ['flying', 'steel']), 0.625);
assert.deepEqual(C.weaknesses(['fire', 'flying']).map((w) => w.t), ['rock', 'water', 'electric']);

// PC y polvos: cifras públicas del juego
assert.equal(C.calcCP(sp('mewtwo'), 15, 15, 15, 40), 4178);
assert.equal(C.calcCP(sp('swampert'), 15, 15, 15, 40), 2974);
assert.equal(C.dustCost({ lvl: 1 }, 40), 270000);
assert.equal(C.dustCost({ lvl: 40 }, 50), 250000);
assert.equal(C.dustCost({ lvl: 39, lu: 1 }, 40), 10000);

// Nombres en títulos de eventos
const ids = (t) => C.findSpecies(t).map((s) => s.id);
assert.deepEqual(ids('Ho-Oh in 5-star Raid Battles'), ['ho_oh']);
assert.deepEqual(ids('Mega Charizard X in Mega Raids'), ['charizard_mega_x']);
assert.deepEqual(ids('Hisuian Growlithe'), ['growlithe_hisuian']);
assert.deepEqual(ids('Treecko Community Day Classic'), ['treecko']);
assert.deepEqual(ids('Lugia Raid Hour'), ['lugia']);
assert.deepEqual(ids('Mr. Mime and Porygon-Z'), ['mr_mime', 'porygon_z']);
assert.deepEqual(ids('GO Battle League: Great League and Holiday Cup'), []);

// Incursión contra Ho-Oh (Fuego/Volador): la debilidad doble a Roca manda
const boss = C.makeBoss(sp('ho_oh'));
const gen = C.genericCounters(boss);
assert(gen.top.every((r) => C.move(r.c).t === 'rock'), 'los mejores contra Ho-Oh usan Roca');
assert(gen.mega?.sp.mg);

// Importación del CSV de ejemplo (formato Poke Genie)
const { mons, skipped, hasShiny } = C.importMons(read('./ejemplo.csv'));
assert.equal(skipped.length, 0);
assert.equal(mons.length, 38);
assert.equal(hasShiny, false);
const swampert = mons.find((m) => m.sp === 'swampert');
assert.deepEqual([swampert.f, swampert.c1, swampert.c2, swampert.fav, swampert.lvl], ['MUD_SHOT', 'HYDRO_CANNON', 'EARTHQUAKE', 1, 40]);
assert(mons.find((m) => m.sp === 'mewtwo').sh && mons.find((m) => m.sp === 'zubat').lu);
assert(mons.some((m) => m.sp === 'meowth_alolan') && mons.some((m) => m.sp === 'growlithe_hisuian'));
// separador ; y comillas, y nivel deducido del PC
const alt = C.importMons('Name;Atk IV;Def IV;Sta IV;CP\n"Swampert";15;15;15;2974\n');
assert.deepEqual([alt.mons[0].sp, alt.mons[0].lvl], ['swampert', 40]);
assert.throws(() => C.importMons('foo,bar\n1,2\n'), /columnas/);

// Equipo ideal: 6, una mega como mucho, Roca arriba y Cranidos como evolución que entraría
const { team, mega, evolve } = C.raidTeam(boss, mons);
assert.equal(team.length, 6);
assert(team.filter((r) => r.isMega).length <= 1 && mega);
assert.equal(C.move(team[0].c).t, 'rock');
assert(new Set(team.map((r) => r.m)).size === 6, 'sin repetir Pokémon');
assert(evolve.some((r) => r.evo.sp.id === 'rampardos'));
// Con miles de Pokémon flojos alrededor (los que el cálculo descarta sin mirar) el equipo es el mismo.
const crowd = Array.from({ length: 3000 }, (_, i) => ({ ...mons[i % mons.length], lvl: 1 + (i % 10), cp: 10 + i }));
assert.deepEqual(C.raidTeam(boss, [...crowd, ...mons]).team.map((r) => [r.m, r.er]), team.map((r) => [r.m, r.er]));

// Mejores por tipo: solo entran los que atacan con un cargado de ese tipo, megas y evoluciones incluidas
for (const type of C.TYPES) {
  const best = C.raidTeam(C.typeBoss(type), mons);
  assert([...best.team, ...best.evolve.map((r) => r.evo)].every((r) => C.move(r.c).t === type), `equipo de tipo ${type}`);
}
assert(C.raidTeam(C.typeBoss('rock'), mons).team.length > 0);
assert(C.allSpecies().length > 1000);

// PvP: el encaje nunca pasa del 100 % y algún IV lo alcanza
const azu = sp('azumarill');
let max = 0;
for (let a = 0; a < 16; a++) for (let d = 0; d < 16; d++) for (let s = 0; s < 16; s++) max = Math.max(max, C.pvpFit(azu, { a, d, s, lvl: 1 }, 1500).pct);
near(max, 100);
assert.equal(C.pvpFit(azu, { a: 15, d: 15, s: 15, lvl: 50 }, 1500), null); // ya supera 1500 PC

// Gestión de cuenta
const an = C.analyze(mons);
const names = (list) => list.map((x) => `${x.sp.id}:${x.m.a}/${x.m.d}/${x.m.s}`);
assert(names(an.transfer).includes('pidgey:0/2/1'), 'el Pidgey malo se transfiere');
assert(!an.transfer.some((x) => x.m.lu || x.m.fav || x.sp.k), 'nunca con suerte, favoritos ni legendarios');
assert(!names(an.transfer).includes('treecko:15/15/14'), 'el mejor de su especie se queda');
assert(an.evolve.some((x) => x.sp.id === 'cranidos' && x.to.id === 'rampardos' && x.candy > 0));
assert(an.power.every((x) => x.dust >= 0 && x.target >= x.m.lvl));

if (process.argv.includes('-v')) {
  console.log('Contra Ho-Oh, genérico:', gen.mega.sp.n, '|', gen.top.map((r) => r.sp.n + (r.sh ? ' oscuro' : '')).join(', '));
  console.log('Tu equipo:', team.map((r) => `${r.sp.n} ${r.er.toFixed(1)}${r.tm ? ' (MT ' + C.move(r.tm.c).n + ')' : ''}`).join(', '));
  console.log('Evolucionar:', evolve.map((r) => `${r.sp.n}→${r.evo.sp.n}`).join(', '));
  for (const id of ['treecko', 'delibird', 'ho_oh', 'pidgey', 'beldum', 'marill', 'chingling', 'lugia', 'magikarp']) {
    const u = C.usefulness(sp(id));
    console.log(id, '| raid:', u.raid && `${u.raid.sp.n} nº${u.raid.rank} ${u.raid.type} rel ${u.raid.rel.toFixed(2)} → ${C.raidGrade(u.raid)}`, '| pvp:', u.pvp.map((p) => `${p.n} ${p.sp.n} nº${p.rank}`).join('; '));
  }
  console.log('Transferir:', names(an.transfer).join(', '));
  console.log('Subir:', an.power.map((x) => `${x.sp.n} ${x.goal} →${x.target} ${x.dust}`).join(', '));
  console.log('Evolucionar:', an.evolve.map((x) => `${x.sp.n}→${x.to.n} (${x.candy})`).join(', '));
}
// Lectura de pantalla: lo que ve la app Android se convierte en un Pokémon solo si PC y PS cuadran.
{
  const hpOf = (s, m) => Math.max(10, Math.floor((s.s + m.s) * C.cpmAt(m.lvl)));
  const raw = (name, s, m) => ({ name, cp: C.calcCP(s, m.a, m.d, m.s, m.lvl), hp: hpOf(s, m), a: m.a, d: m.d, s: m.s });
  const tk = { a: 15, d: 15, s: 14, lvl: 28 };
  assert.deepEqual(C.fromScan({ name: 'Treecko', cp: 839, hp: 94, ...tk }), { sp: 'treecko', cp: 839, lvl: 28, a: 15, d: 15, s: 14, lu: undefined });
  assert.equal(C.fromScan({ name: 'Treecko /', cp: 839, hp: 94, a: 15, d: 15, s: 14, lucky: true }).lu, 1, 'ruido del lápiz junto al nombre');
  assert.equal(C.fromScan({ name: 'Treecko', cp: 839, hp: 0, ...tk }).lvl, 28, 'sin PS leídos basta el PC');
  assert.equal(C.fromScan({ name: 'Treecko', cp: 840, hp: 94, ...tk }), null, 'un PC imposible se descarta');
  assert.equal(C.fromScan({ name: 'Treecko', cp: 839, hp: 95, ...tk }), null, 'unos PS que no cuadran se descartan');
  assert.equal(C.fromScan({ name: 'Treecko', cp: 839, hp: 94, a: 14, d: 15, s: 14 }), null, 'unas barras mal leídas se descartan');
  assert.equal(C.fromScan({ name: 'Bichito', cp: 839, hp: 94, ...tk }), null, 'un mote no se reconoce');
  // De una captura real: a Zacian (PC 5165, 168 PS, 11/11/15) su espada le tapa el 5 y en pantalla se lee «165».
  const zc = { name: 'Zacian', hp: 168, a: 11, d: 11, s: 15 };
  assert.deepEqual(C.fromScan({ ...zc, cp: 165 }), { sp: 'zacian_crowned_sword', cp: 5165, lvl: 44.5, a: 11, d: 11, s: 15, lu: undefined }, 'el PC tapado se completa con los PS y la valoración');
  assert.equal(C.fromScan({ ...zc, cp: 5165 }).lvl, 44.5, 'y entero se lee igual');
  assert.equal(C.fromScan({ ...zc, cp: 166 }), null, 'unas cifras que no caben en ningún PC posible se descartan');
  assert.equal(C.fromScan({ ...zc, cp: 51 }), null, 'si las cifras caben en más de un PC posible, no se adivina');
  assert.equal(C.knownLines([C.fromScan({ ...zc, cp: 165 })]), '5165|168|Zacian (Crowned Sword)');
  assert.equal(C.knownLines([C.fromScan({ name: 'Treecko', cp: 839, hp: 94, ...tk }), { sp: 'no_existe', cp: 1 }]), '839|94|Treecko', 'lo guardado, como lo verá el círculo sobre el juego');
  // El juego llama «Sandshrew» también al de Alola: lo distinguen el PC y los PS.
  const al = { a: 10, d: 11, s: 12, lvl: 20 };
  assert.equal(C.fromScan(raw('Sandshrew', sp('sandshrew_alolan'), al)).sp, 'sandshrew_alolan');
  assert.equal(C.fromScan(raw('Sandshrew', sp('sandshrew'), al)).sp, 'sandshrew');

  const base = [{ sp: 'treecko', cp: 839, lvl: 28, ...tk, f: 'x', fav: 1 }];
  const up = { ...tk, lvl: 30 };
  const r = C.mergeScans(base, [
    { name: 'Treecko', cp: 839, hp: 94, ...tk }, // sigue igual
    raw('Sandshrew', sp('sandshrew'), al), // nuevo
    { name: 'Bichito', cp: 100, hp: 30, a: 1, d: 2, s: 3 }, // mote
  ]);
  assert.deepEqual([r.added, r.updated, r.same, r.unknown], [1, 0, 1, ['Bichito']]);
  assert.equal(r.mons.length, 2);
  assert.equal(base.length, 1, 'la colección original no se toca');
  const rough = C.mergeScans([{ ...base[0], lvl: 27.5 }], [{ name: 'Treecko', cp: 839, hp: 94, ...tk }, { name: 'Treecko', cp: 839, hp: 0, ...tk }]);
  assert.deepEqual([rough.updated, rough.same, rough.mons[0].lvl, C.knownLines(rough.mons)], [1, 1, 28, '839|94|Treecko'], 'nivel aproximado de un archivo: lo fijan los PS leídos');
  const powered = C.mergeScans(base, [raw('Treecko', sp('treecko'), up)]);
  assert.deepEqual([powered.added, powered.updated], [0, 1]);
  assert.deepEqual([powered.mons[0].lvl, powered.mons[0].f, powered.mons[0].fav], [30, 'x', 1], 'subido: conserva ataques y marcas');
  const evolved = C.mergeScans(base, [raw('Grovyle', sp('grovyle'), up)]);
  assert.deepEqual([evolved.added, evolved.updated, evolved.mons[0].sp, evolved.mons[0].f, evolved.mons[0].fav], [0, 1, 'grovyle', undefined, 1], 'evolucionado: mismo Pokémon, ataques sin saber');

  // Lo que la ficha enseña sin palabras (variocolor, favorito, fondo especial, fecha): se guarda y separa a dos Pokémon iguales en todo lo demás.
  // Un Zamazenta real de incursión: PC 2167 y 123 PS.
  const z = { name: 'Zamazenta', cp: 2167, hp: 123, a: 1, d: 2, s: 5 };
  const all = { shiny: true, fav: true, bg: true, date: '2025 06/28' };
  const zm = C.fromScan({ ...z, ...all });
  assert.deepEqual([zm.sp, zm.lvl, zm.shiny, zm.fav, zm.bg, zm.date], ['zamazenta_hero', 22, 1, 1, 1, '2025 06/28']);
  const bare = C.fromScan({ ...z, shiny: null, fav: false, bg: false, date: '' });
  assert.deepEqual(['shiny' in bare, 'date' in bare, bare.fav, bare.bg], [false, false, undefined, undefined], '«no se sabe» no se guarda como «no»');
  assert.equal(C.knownLines([zm, bare, C.fromScan({ ...z, shiny: false })]), ['|1', '', '|0'].map((x) => `2167|123|${sp('zamazenta_hero').n}${x}`).join('\n'), 'el almacén los separa por el color, cuando se sabe');
  const merge = (scan, base = [zm]) => C.mergeScans(base, [{ ...z, ...scan }]);
  assert.deepEqual([merge(all).same, merge(all).mons.length], [1, 1], 'el mismo, visto otra vez');
  assert.deepEqual([merge({ ...all, shiny: false }).added, merge({ ...all, date: '2025 07/01' }).added], [1, 1], 'mismos IV pero otro color u otro día: es otro Pokémon');
  const again = merge({ shiny: null, fav: false, bg: true, date: '06/28' });
  assert.deepEqual([again.updated, again.mons.length, again.mons[0].shiny, again.mons[0].fav, again.mons[0].date], [1, 1, 1, undefined, '2025 06/28'], 'le has quitado el favorito: se actualiza, y no pierde lo que ya se sabía');
  const old = merge(all, [{ sp: 'zamazenta_hero', cp: 2167, lvl: 22, a: 1, d: 2, s: 5, f: 'x' }]);
  assert.deepEqual([old.updated, old.mons.length, old.mons[0].shiny, old.mons[0].f], [1, 1, 1, 'x'], 'uno guardado sin detalles los gana al volver a verlo');
  // Sin pasar por el almacén, los destellos de la ficha solo dan una pista: se enseña como variocolor, pero no separa a nadie y lo seguro la corrige.
  const hint = C.fromScan({ ...z, shiny: null, glint: true });
  assert.deepEqual([hint.shiny, C.knownLines([hint]).split('|').length, C.fromScan({ ...z, shiny: false, glint: true }).shiny], [2, 3, 0]);
  const fixed = C.mergeScans([hint], [{ ...z, shiny: false }]);
  assert.deepEqual([fixed.updated, fixed.mons.length, fixed.mons[0].shiny], [1, 1, 0], 'la pista se corrige con lo que dice el almacén');
  assert.deepEqual([merge({ ...all, shiny: null, glint: true }).same, merge({ ...all, shiny: null, glint: true }).mons[0].shiny], [1, 1], 'y no pisa lo seguro');
  const pair = merge(all, [{ ...zm, shiny: undefined, fav: undefined }, zm]);
  assert.deepEqual([pair.same, pair.mons[0].fav], [1, undefined], 'entre dos gemelos, el que se sabe del mismo color');
}

// sw.js: la red va primero y la copia guardada solo sirve cuando no hay conexión.
{
  const kept = new Map();
  const on = {};
  let online = true;
  const env = {
    self: { addEventListener: (n, f) => { on[n] = f; }, skipWaiting() {}, clients: { claim() {} } },
    location: { origin: 'https://app.test' },
    caches: { open: async () => ({ put: async (req, res) => { kept.set(new URL(req.url).pathname, res); } }), match: async (req) => kept.get(new URL(req.url).pathname) },
    fetch: async (req) => { if (!online) throw new TypeError('sin red'); return { ok: true, body: `red:${req.url}`, clone: () => ({ body: `copia:${req.url}` }) }; },
    Response: { error: () => 'error' },
    URL,
  };
  new Function(...Object.keys(env), read('./sw.js'))(...Object.values(env));
  const ask = async (url, method = 'GET') => {
    let out;
    const waits = [];
    on.fetch({ request: { url, method }, respondWith: (p) => { out = p; }, waitUntil: (p) => waits.push(p) });
    const res = await out;
    await Promise.all(waits);
    return res;
  };
  assert.equal((await ask('https://app.test/app.js')).body, 'red:https://app.test/app.js');
  assert.equal(await ask('https://otra.test/icono.png'), undefined, 'lo ajeno no se toca');
  assert.equal(await ask('https://app.test/app.js', 'POST'), undefined);
  online = false;
  assert.equal((await ask('https://app.test/app.js?v=2')).body, 'copia:https://app.test/app.js');
  assert.equal(await ask('https://app.test/nunca-visto.js'), 'error');
}
console.log('OK: todas las comprobaciones pasan');
