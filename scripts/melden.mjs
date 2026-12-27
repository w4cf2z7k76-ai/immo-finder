// Sucht einmal am Tag nach neuen Angeboten und schickt eine Mitteilung aufs iPhone.
// Das Protokoll ist öffentlich: hier nie Suche, Angebote, Adressen oder Schlüssel ausgeben.
import crypto from 'node:crypto';
import fs from 'node:fs';

const b64 = b => Buffer.from(b).toString('base64url'), un = s => Buffer.from(s, 'base64url');
const TITEL = 'Immo-Suche', STAND = 'stand/stand.json';

export function entschluesseln(text, schluessel) {
  const d = un(text), g = crypto.createDecipheriv('aes-256-gcm', un(schluessel), d.subarray(0, 12));
  g.setAuthTag(d.subarray(-16));
  return JSON.parse(Buffer.concat([g.update(d.subarray(12, -16)), g.final()]).toString());
}

// Web Push nach RFC 8291 (aes128gcm)
export function pushInhalt(text, abo, salz = crypto.randomBytes(16), privat = null) {
  const e = crypto.createECDH('prime256v1');
  if (privat) e.setPrivateKey(privat); else e.generateKeys();
  const ua = un(abo.keys.p256dh), as = e.getPublicKey(), h = (ikm, s, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, n));
  const ikm = h(e.computeSecret(ua), un(abo.keys.auth), Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', h(ikm, salz, Buffer.from('Content-Encoding: aes128gcm\0'), 16), h(ikm, salz, Buffer.from('Content-Encoding: nonce\0'), 12));
  const kopf = Buffer.alloc(5); kopf.writeUInt32BE(4096, 0); kopf[4] = as.length;
  return Buffer.concat([salz, kopf, as, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
export function vapid(endpoint, g, jetzt = Date.now()) {
  const pub = un(g.u), jwk = { kty: 'EC', crv: 'P-256', x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)), d: g.p };
  const t = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(jetzt / 1000) + 43200, sub: 'https://github.com/' + (process.env.GITHUB_REPOSITORY || '') }));
  return `vapid t=${t}.${b64(crypto.sign('sha256', Buffer.from(t), { key: crypto.createPrivateKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }))}, k=${g.u}`;
}
async function senden(abo, g, nachricht) {
  // Nur die Push-Dienste der Browserhersteller
  if (!/(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(new URL(abo.endpoint).hostname)) throw new Error('Unbekannter Push-Dienst');
  const r = await fetch(abo.endpoint, { method: 'POST', headers: { Authorization: vapid(abo.endpoint, g), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' }, body: pushInhalt(JSON.stringify(nachricht), abo) });
  if (!r.ok) throw new Error(`Push abgelehnt (${r.status})`);
}

const slug = l => ['Berlin', 'Hamburg', 'Bremen'].includes(l) ? l.toLowerCase() : 'bl-' + l.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
// Versteigerungen nicht melden, auch wenn sie wie normale Angebote werben (gleiche Regel wie in app.js)
const istZv = n => n.is_foreclosure || (!n.is_private && /provisions?frei|ohne\s+(makler)?(provision|courtage)/i.test(n.title || '') && /gelegenheit|chance|immobilienkauf|neue wohnadresse|\+\+\+/i.test(n.title || ''));
const eur = n => Math.round(n).toLocaleString('de-DE') + ' €';
const arten = s => s.typ === 'beide' ? ['wohnung', 'haus'] : [s.typ === 'haus' ? 'haus' : 'wohnung'];
const wort = (s, n) => s.typ === 'beide' ? (n === 1 ? 'neues Angebot' : 'neue Angebote') : s.typ === 'haus' ? (n === 1 ? 'neues Haus' : 'neue Häuser') : (n === 1 ? 'neue Wohnung' : 'neue Wohnungen');
const ort = s => s.stadt || s.land;

async function suchen(s, key) {
  const f = ['action:"kaufen"', 'is_prefab_ad_ne:true', 'location:' + JSON.stringify(slug(s.land))];
  if (s.stadt) f.push('city:' + JSON.stringify(s.stadt));
  if (s.max) f.push('price_lte:' + Math.round(s.max));
  const q = '{' + arten(s).map(a => `${a}:${a === 'haus' ? 'all_houses' : 'all_appartments'}(order_by:"-uptime_date",per_page:100,page:1,filters:{${f.join(',')}}){edges{node{immo_id title zipcode price square_meter rooms is_foreclosure is_private${a === 'haus' ? ' property_square_meter' : ''}}}}`).join(' ') + '}';
  const r = await fetch('https://www.somantic.net/api/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': key }, body: JSON.stringify({ query: q }), signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw Object.assign(new Error(`Somantic antwortet mit ${r.status}`), { status: r.status });
  const j = await r.json();
  if (!j.data || arten(s).some(a => !j.data[a])) throw new Error('Somantic liefert keine Daten');
  return arten(s).flatMap(a => (j.data[a].edges || []).map(e => ({ ...e.node, art: a, square_meter: a === 'haus' && e.node?.square_meter === e.node?.property_square_meter ? null : e.node?.square_meter }))).filter(n => n?.immo_id && n.price > 0);
}
const github = (pfad, opt = {}) => fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/${pfad}`, { ...opt, headers: { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } });

export async function main() {
  if (!process.env.IMMO_FINDER) return console.log('Mitteilungen sind nicht eingerichtet.');
  const g = JSON.parse(un(process.env.IMMO_FINDER.trim()).toString());
  for (const x of [g.k, g.p, g.a]) console.log('::add-mask::' + x);
  const besitzer = process.env.GITHUB_REPOSITORY.split('/')[0];
  const r = await github(`issues?state=all&creator=${besitzer}&per_page=30&sort=created&direction=desc`);
  if (!r.ok) throw new Error(`GitHub antwortet mit ${r.status}`);
  const issues = (await r.json()).filter(i => i.title === TITEL && i.user?.login === besitzer && !i.pull_request);
  if (!issues.length) return console.log('Noch keine Suche gespeichert.');
  let c;
  try { c = entschluesseln((issues[0].body || '').match(/[\w-]{45,}/)[0], g.a); } catch { throw new Error('Suche passt nicht zum gespeicherten Code. Bitte beides in der App neu einrichten.'); }
  for (const i of issues) if (i.state === 'open') await github('issues/' + i.number, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });
  
  const sichern = x => { fs.mkdirSync('stand', { recursive: true }); fs.writeFileSync(STAND, JSON.stringify(x)); };
  if (c.aus) { sichern({}); return console.log('Mitteilungen sind ausgeschaltet.'); }
  const s = c.s, kennung = crypto.createHash('sha256').update(JSON.stringify(s) + g.a).digest('hex'), geheim = t => crypto.createHmac('sha256', g.a).update(t).digest('base64url').slice(0, 16);
  let alt = {}; try { alt = JSON.parse(fs.readFileSync(STAND, 'utf8')); } catch {}
  const neueSuche = alt.kennung !== kennung, neuesAbo = alt.abo !== geheim(c.abo.endpoint);
  // Mehrere Startversuche am Tag, aber nur eine Suche
  if (process.env.GITHUB_EVENT_NAME === 'schedule' && !neueSuche && !neuesAbo && Date.now() - alt.zeit < 18 * 36e5) { sichern(alt); return console.log('Heute schon gesucht.'); }
  // „Beides“ kostet zwei Anfragen, deshalb nur jeden zweiten Tag
  if (!neueSuche && s.typ === 'beide' && Date.now() - alt.zeit < 40 * 36e5) { if (neuesAbo) { await senden(c.abo, g, { titel: 'Mitteilungen sind an', text: ort(s) }); sichern({ ...alt, abo: geheim(c.abo.endpoint) }); } return console.log('Heute keine Prüfung nötig.'); }
  let L;
  try { L = await suchen(s, g.k); } catch (e) {
    const monat = new Date().toISOString().slice(0, 7);
    if ([401, 403, 429].includes(e.status)) {
      if (alt.warnung === monat + e.status) return console.log('Suche weiter nicht möglich.');
      await senden(c.abo, g, { titel: 'Suche nicht möglich', text: e.status === 429 ? 'Deine Somantic-Anfragen sind für diesen Monat aufgebraucht.' : 'Somantic nimmt deinen Schlüssel nicht mehr an.' });
      sichern({ ...alt, warnung: monat + e.status });
      return console.log('Suche nicht möglich, Hinweis verschickt.');
    }
    throw e;
  }
  // Dasselbe Objekt: gleicher Ort, Preis und Zimmerzahl, Fläche fehlt oder weicht bei Häusern höchstens 3 % ab
  const basis = (n, x) => geheim([x, n.art, n.zipcode, n.rooms, n.price].join('|')), flaeche = (n, f) => basis(n, 'f' + f);
  const merkmale = n => [geheim('i' + n.immo_id), ...(n.rooms ? [basis(n, 'p'), n.square_meter ? flaeche(n, Math.round(n.square_meter)) : basis(n, 'q')] : [])];
  const bekannt = n => {
    if (gesehen.has(geheim('i' + n.immo_id))) return true;
    if (!n.rooms) return false;
    if (!n.square_meter) return gesehen.has(basis(n, 'p'));
    const f = Math.round(n.square_meter), t = n.art === 'haus' ? Math.ceil(f * 0.03) : 0;
    for (let x = f - t; x <= f + t; x++) if (gesehen.has(flaeche(n, x))) return true;
    return gesehen.has(basis(n, 'q'));
  };
  const gesehen = new Set(neueSuche ? [] : alt.gesehen), neu = [], merken = n => { for (const x of merkmale(n)) { gesehen.delete(x); gesehen.add(x); } };
  // Zuerst die schon gemeldeten Anzeigen, damit neue mit ihnen verglichen werden
  const alte = L.filter(n => gesehen.has(geheim('i' + n.immo_id))); alte.forEach(merken);
  for (const n of L) { if (!bekannt(n) && !istZv(n)) neu.push(n); merken(n); }
  if (neueSuche || neuesAbo) await senden(c.abo, g, { titel: 'Mitteilungen sind an', text: `${s.typ === 'beide' ? 'Häuser und Wohnungen' : s.typ === 'haus' ? 'Häuser' : 'Wohnungen'} in ${ort(s)}${s.max ? ' bis ' + eur(s.max) : ''}. ${s.typ === 'beide' ? 'Geprüft wird jeden zweiten Tag.' : 'Geprüft wird jeden Tag.'}` });
  if (!neueSuche && neu.length) await senden(c.abo, g, { titel: `${neu.length} ${wort(s, neu.length)} in ${ort(s)}`, text: neu.slice(0, 3).map(n => [eur(n.price), n.square_meter ? `${Math.round(n.square_meter)} m²` : ''].filter(Boolean).join(', ')).join('\n') + (neu.length > 3 ? `\nund ${neu.length - 3} weitere` : '') });
  sichern({ kennung, abo: geheim(c.abo.endpoint), zeit: Date.now(), gesehen: [...gesehen].slice(-6000) });
  console.log('Fertig.');
}
if (process.argv[1]?.endsWith('melden.mjs')) main().catch(e => { console.log('::error::' + e.message); process.exit(1); });
