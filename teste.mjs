// Confere o coletor com respostas no formato documentado pelo poe.ninja. Uso: node teste.mjs
import http from 'node:http'; import { spawn } from 'node:child_process'; import { readFileSync, rmSync, mkdtempSync } from 'node:fs'; import assert from 'node:assert'; import { tmpdir } from 'node:os';
const dir = mkdtempSync(tmpdir() + '/precos-'), S = dir + '/precos.json'; let modo = 'ok', chamadas = 0, ua = '';
const core = (p = 'divine') => p === 'divine' ? { primary: 'divine', secondary: 'chaos', rates: { exalted: 300, chaos: 25 }, items: [] } : { primary: 'exalted', secondary: 'divine', rates: { divine: 1 / 300 }, items: [] };
const EX = { Currency: [['divine', 'Divine Orb', 1, 5000], ['exalted', 'Exalted Orb', 1 / 300, 9000], ['chaos', 'Chaos Orb', .04, 4000]], Ritual: [['omen-of-light', 'Omen of Light', 12.7, 254]] };
const IT = { UniqueAccessories: [['Mageblood', 377, 3623], ['Headhunter', 300.9, 333]] };
const sv = http.createServer((q, r) => { chamadas++; ua = q.headers['user-agent']; const u = new URL(q.url, 'http://x'), t = u.searchParams.get('type'), j = o => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(o)) };
  if (u.pathname.endsWith('/leagues')) return j([{ id: 'Liga Atual', name: 'Liga Atual' }, { id: 'Standard', name: 'Standard' }]);
  if (modo === 'fora' || (modo === 'parcial' && t === 'Ritual')) { r.statusCode = 404; return r.end() }
  assert.equal(u.searchParams.get('league'), 'Liga Atual');
  if (u.pathname.includes('/exchange/')) { const e = modo === 'exalted' && t === 'Ritual', k = e ? 300 : 1; return j({ core: core(e ? 'exalted' : 'divine'), items: (EX[t] || []).map(x => ({ id: x[0], name: x[1] })), lines: (EX[t] || []).map(x => ({ id: x[0], primaryValue: x[2] * k, volumePrimaryValue: x[3] * k, sparkline: { totalChange: 3.4 } })) }) }
  j({ core: core(), lines: (IT[t] || []).map(x => ({ name: x[0], primaryValue: x[1], listingCount: x[2], corrupted: false, sparkLine: { totalChange: -2 } })) }) }).listen(0, async () => {
  const roda = () => new Promise(ok => { const p = spawn('node', ['coletar.mjs'], { env: { ...process.env, NINJA: 'http://127.0.0.1:' + sv.address().port, SAIDA: S, PAUSA: '0' }, stdio: 'inherit' }); p.on('close', ok) }), le = () => JSON.parse(readFileSync(S));
  assert.equal(await roda(), 0); let d = le(); assert.equal(d.liga, 'Liga Atual'); assert.equal(d.ex, 300); assert.equal(d.caos, 25); assert.deepEqual(d.i.map(x => x[0]), ['Mageblood', 'Headhunter', 'Omen of Light', 'Divine Orb', 'Chaos Orb', 'Exalted Orb']); assert.equal(d.i[2][3], 20); assert.equal(chamadas, 25); assert.match(ua, /^[\x20-\x7e]+$/);
  modo = 'exalted'; assert.equal(await roda(), 0); assert.equal(le().i.find(x => x[0] === 'Omen of Light')[2], 12.7);
  modo = 'parcial'; assert.equal(await roda(), 0); assert(le().i.some(x => x[0] === 'Omen of Light'), 'mantém a categoria que falhou');
  modo = 'fora'; const antes = readFileSync(S, 'utf8'); assert.equal(await roda(), 1); assert.equal(readFileSync(S, 'utf8'), antes);
  console.log('Coletor conferido'); rmSync(dir, { recursive: true }); sv.close() });
