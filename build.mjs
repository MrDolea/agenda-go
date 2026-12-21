// Genera data.json (especies, ataques, meta PvP, costes) desde fuentes públicas.
// Uso: node build.mjs   — la app lo lee tal cual; los eventos se cargan en directo.
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const PVPOKE = 'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/';
const PM = 'https://raw.githubusercontent.com/PokeMiners/';
const CAPS = [1500, 2500, 10000];

const get = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r.json();
};

// Imágenes grandes (renders de Pokémon HOME, 512 px) que publica PokeAPI: su lista dice qué número lleva cada forma.
const homeCsv = (await (await fetch('https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon.csv')).text()).trim().split('\n').slice(1).map((l) => l.split(','));
const homeBy = Object.fromEntries(homeCsv.map(([id, name, dex]) => [name, { id: +id, dex: +dex }]));
const HOME_NAME = [['_alolan', '-alola'], ['_galarian', '-galar'], ['_hisuian', '-hisui'], ['_paldean', '-paldea'], ['_crowned_sword', '-crowned'], ['_crowned_shield', '-crowned'], ['_hero', '']];
// Número de la imagen de una especie: el de su forma si la lista la tiene; el de su número de Pokédex si no es una forma; 0 si no hay (disfraces y formas raras).
const homeId = (p) => {
  const hit = homeBy[HOME_NAME.reduce((n, [a, b]) => n.replace(a, b), p.speciesId).replace(/_/g, '-')];
  return hit?.dex === p.dex ? hit.id : p.speciesName.includes('(') ? 0 : p.dex;
};

const [gm, pk, i18n, ...rankings] = await Promise.all([
  get(PM + 'game_masters/master/latest/latest.json'),
  get(PVPOKE + 'gamemaster.json'),
  get(PM + 'pogo_assets/master/Texts/Latest%20APK/JSON/i18n_spanish.json'),
  ...CAPS.map((c) => get(`${PVPOKE}rankings/all/overall/rankings-${c}.json`)),
]);

// Textos del juego en español: lista plana clave, valor, clave, valor…
const es = {};
for (let i = 0; i < i18n.data.length; i += 2) es[i18n.data[i]] = i18n.data[i + 1];

const tpl = (k) => gm.filter((t) => t.data?.[k]).map((t) => ({ id: t.templateId, ...t.data[k] }));

// --- Ataques: estadísticas de incursión (PokeMiners) con los ids de PvPoke ---
const pve = {};
for (const m of tpl('moveSettings')) {
  const [, num, key] = m.id.match(/^V(\d+)_MOVE_(.+)$/) || [];
  if (key) pve[key] = { p: m.power || 0, d: (m.durationMs || 0) / 1000, e: Math.abs(m.energyDelta || 0), es: es['move_name_' + num] };
}
const flat = Object.fromEntries(Object.entries(pve).map(([k, v]) => [k.replace(/_/g, ''), v]));
const moves = {};
const missing = [];
for (const m of pk.moves) {
  const fast = m.energy === 0;
  // Poder Oculto es un solo ataque en el juego; PvPoke lo separa por tipo.
  const base = m.moveId.startsWith('HIDDEN_POWER_') ? 'HIDDEN_POWER' : m.moveId;
  // Los nombres no siempre coinciden (FUTURE_SIGHT ↔ FUTURESIGHT): se compara también sin guiones bajos.
  const v = [base + (fast ? '_FAST' : ''), base, base + '_FAST'].map((k) => pve[k] || flat[k.replace(/_/g, '')]).find(Boolean);
  if (!v || !v.d) { missing.push(m.moveId); continue; }
  moves[m.moveId] = { n: v.es || m.name, en: m.name, t: m.type, f: fast ? 1 : 0, p: v.p, d: v.d, e: v.e };
}

// --- Especies: base de PvPoke + polvos y caramelos del juego ---
const pmBy = {};
for (const p of tpl('pokemonSettings')) {
  const dex = +(p.id.match(/^V(\d+)_POKEMON_/)?.[1] || 0);
  if (dex) pmBy[`${dex}|${p.form || ''}`] = p;
}
const pmFor = (s) => {
  const base = pmBy[`${s.dex}|`];
  const form = s.speciesId.toUpperCase().replace('_ALOLAN', '_ALOLA').replace('_PALDEAN', '_PALDEA');
  return pmBy[`${s.dex}|${form}`] || pmBy[`${s.dex}|${base?.pokemonId}_NORMAL`] || base;
};

const FORM_ES = { Alolan: 'de Alola', Galarian: 'de Galar', Hisuian: 'de Hisui', Paldean: 'de Paldea', Primal: 'Primigenio', Origin: 'Origen', Altered: 'Modificada' };
const nameEs = (s) => {
  const [, base, form] = s.speciesName.match(/^(.*?)(?: \((.+)\))?$/);
  const n = es['pokemon_name_' + String(s.dex).padStart(4, '0')] || base;
  if (!form) return n;
  if (form.startsWith('Mega')) return `${form.replace(/^Mega ?/, 'Mega ' + n + ' ')}`.trim();
  return `${n} ${FORM_ES[form] || '(' + form + ')'}`;
};

const released = pk.pokemon.filter((p) => p.released);
const ids = new Set(released.map((p) => p.speciesId));
const cls = (tags) => (tags.includes('legendary') ? 'l' : tags.includes('mythical') ? 'y' : tags.includes('ultrabeast') ? 'u' : undefined);

const species = released
  .filter((p) => !(p.tags || []).includes('shadow'))
  .map((p) => {
    const tags = p.tags || [];
    const pm = pmFor(p);
    const known = (list) => (list || []).filter((m) => moves[m]);
    return {
      id: p.speciesId,
      n: nameEs(p),
      en: p.speciesName,
      dex: p.dex,
      h: homeId(p) === p.dex ? undefined : homeId(p), // solo si no coincide con su número
      t: p.types.filter((t) => t !== 'none'),
      a: p.baseStats.atk,
      d: p.baseStats.def,
      s: p.baseStats.hp,
      fm: known(p.fastMoves),
      cm: known(p.chargedMoves),
      el: known(p.eliteMoves),
      mg: tags.includes('mega') || tags.includes('supermega') ? 1 : undefined,
      k: cls(tags),
      sh: ids.has(p.speciesId + '_shadow') ? 1 : undefined,
      ev: (p.family?.evolutions || []).filter((e) => ids.has(e)),
      pa: p.family?.parent,
      cd: pm?.evolutionBranch?.find((b) => b.evolution)?.candyCost,
      sd: 100 + (pm?.encounter?.bonusStardustCaptureReward || 0),
    };
  });

// --- Meta PvP: puesto, puntuación y ataques recomendados por liga ---
const pvp = {};
CAPS.forEach((cap, i) => {
  pvp[cap] = {};
  [...rankings[i]].sort((a, b) => b.score - a.score).forEach((r, n) => (pvp[cap][r.speciesId] = [n + 1, r.score, r.moveset]));
});

// --- Multiplicadores de PC por medio nivel (1..51) y coste en polvos por subida ---
const whole = tpl('playerLevel')[0].cpMultiplier;
const cpm = [];
for (let l = 0; l < 51; l++) {
  cpm.push(whole[l]);
  if (l < 50) cpm.push(Math.sqrt((whole[l] ** 2 + whole[l + 1] ** 2) / 2));
}
const up = tpl('pokemonUpgrades')[0];

// Sin fecha dentro: así el archivo solo cambia (y solo se publica) cuando cambian los datos.
const data = { cpm, dust: up.stardustCost, moves, species, pvp };

// Comprobaciones: si el formato de alguna fuente cambia, que falle aquí y no en el móvil.
const by = Object.fromEntries(species.map((s) => [s.id, s]));
assert(species.length > 800, 'pocas especies');
assert(Object.keys(moves).length > 250, 'pocos ataques');
assert.equal(by.delibird.sd, 500, 'polvos de Delibird');
assert.equal(by.audino.sd, 2100, 'polvos de Audino');
assert(by.swampert.cm.includes('HYDRO_CANNON') && by.swampert.el.includes('HYDRO_CANNON'));
assert(by.swampert_mega?.mg && by.treecko.ev.includes('grovyle') && by.treecko.cd === 25);
assert(moves.HYDRO_CANNON.p > 0 && moves.HYDRO_CANNON.d > 0 && moves.HYDRO_CANNON.e > 0 && !moves.HYDRO_CANNON.f);
assert(moves.MUD_SHOT.f === 1 && moves.MUD_SHOT.e > 0);
assert(Math.abs(cpm[78] - 0.7903) < 1e-4 && cpm.length === 101, 'cpm nivel 40');
assert(Object.keys(pvp[1500]).length > 500);
assert(by.bulbasaur.h === undefined && by.sandshrew_alolan.h > 10000 && by.zamazenta_crowned_shield.h > 10000 && by.zamazenta_hero.h === undefined && by.mewtwo_armored.h === 0, 'imágenes grandes');

writeFileSync(new URL('./data.json', import.meta.url), JSON.stringify(data));
console.log(`data.json: ${species.length} especies, ${Object.keys(moves).length} ataques, ${(JSON.stringify(data).length / 1024) | 0} KB`);
if (missing.length) console.log(`Ataques sin datos de incursión (ignorados): ${missing.join(', ')}`);
