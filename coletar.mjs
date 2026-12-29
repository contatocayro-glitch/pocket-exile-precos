// Busca os preços do Path of Exile 2 no poe.ninja e grava um arquivo único, precos.json, do mais caro para o mais barato.
// Regras do poe.ninja (https://poe.ninja/docs/api): só os endereços de economia, identificação com contato, poucas
// chamadas e um servidor próprio entre eles e os aparelhos. Este arquivo é esse intermediário.
import { readFile, writeFile } from 'node:fs/promises';

const BASE = process.env.NINJA || 'https://poe.ninja', SAIDA = process.env.SAIDA || 'precos.json', PAUSA = +(process.env.PAUSA ?? 1500);
const REPO = process.env.GITHUB_REPOSITORY || 'local/teste';
const UA = `pocket-exile-precos/1.0 (contact: https://github.com/${REPO}/issues)`; // só ASCII: com acento eles recusam
const MOEDAS = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium', 'Forgemarks'];
const ITENS = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];
const dorme = ms => new Promise(r => setTimeout(r, ms));

async function pega(caminho) {
  for (let t = 0; ; t++) {
    const r = await fetch(BASE + caminho, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (r.ok) return r.json();
    if (t >= 2 || (r.status < 500 && r.status !== 429)) throw new Error(`${r.status} em ${caminho}`);
    await dorme(Math.min(60, +r.headers.get('retry-after') || 10 * (t + 1)) * 1000);
  }
}
const n3 = x => +Number(x).toPrecision(4);
// Leva qualquer moeda de referência para Divine
const paraDiv = c => c.primary === 'divine' ? 1 : c.rates?.divine;

const ligas = await pega('/poe2/api/economy/leagues'), liga = process.env.LIGA || ligas[0].id; // a primeira é a liga atual
const q = encodeURIComponent(liga), i = [], falhas = [];
let ex = 0, caos = 0;
for (const tipo of MOEDAS) {
  try {
    const d = await pega(`/poe2/api/economy/exchange/current/overview?league=${q}&type=${tipo}`), k = paraDiv(d.core), nome = new Map((d.items || []).map(x => [x.id, x.name]));
    if (tipo === 'Currency') for (const l of d.lines) { if (l.id === 'exalted') ex = 1 / (l.primaryValue * k); if (l.id === 'chaos') caos = 1 / (l.primaryValue * k) }
    for (const l of d.lines) { const n = nome.get(l.id), v = l.primaryValue * k; if (n && v > 0) i.push([n, tipo, n3(v), Math.round((l.volumePrimaryValue || 0) / l.primaryValue), 0, 0, Math.round(l.sparkline?.totalChange ?? 0)]) }
  } catch (e) { falhas.push(tipo + ': ' + e.message) }
  await dorme(PAUSA);
}
for (const tipo of ITENS) {
  try {
    const d = await pega(`/poe2/api/economy/stash/current/item/overview?league=${q}&type=${tipo}`), k = paraDiv(d.core);
    for (const l of d.lines) { const v = l.primaryValue * k; if (l.name && v > 0) i.push([l.name, tipo, n3(v), l.listingCount || 0, l.variant || 0, l.corrupted ? 1 : 0, Math.round(l.sparkLine?.totalChange ?? 0)]) }
  } catch (e) { falhas.push(tipo + ': ' + e.message) }
  await dorme(PAUSA);
}
if (falhas.length) console.log('Categorias com falha:\n' + falhas.join('\n'));
// Sem a cotação básica, ou com metade das categorias fora, mantém o arquivo anterior
if (!ex || !caos || falhas.length > (MOEDAS.length + ITENS.length) / 2) { console.error('Coleta incompleta: mantive o arquivo anterior.'); process.exit(1) }
// Categoria que falhou agora continua com o último preço conhecido, se for da mesma liga
try {
  const a = JSON.parse(await readFile(SAIDA, 'utf8')), f = new Set(falhas.map(x => x.split(':')[0]));
  if (a.liga === liga) i.push(...a.i.filter(x => f.has(x[1])));
} catch { /* primeira coleta */ }
i.sort((a, b) => b[2] - a[2]);
await writeFile(SAIDA, JSON.stringify({ v: 1, liga, t: new Date().toISOString(), ex: n3(ex), caos: n3(caos), i }));
console.log(`${i.length} preços da liga ${liga}. 1 Divine = ${n3(ex)} Exalted = ${n3(caos)} Chaos.`);
