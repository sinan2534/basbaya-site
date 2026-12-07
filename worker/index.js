/**
 * Basbaya — site Worker
 *  - /api/siparis (POST): sepetten gelen siparişi Telegram'a bildirim olarak yollar
 *  - diğer her şey: sitenin dosyaları (assets) aynen eskisi gibi
 *
 * Cloudflare panelinde bu Worker'a iki gizli değişken (Secret) eklenmeli:
 *   TG_TOKEN    → @BotFather'ın verdiği bot token'ı
 *   TG_CHAT_ID  → bildirimin geleceği sohbet/kişi ID'si
 * Bu değerler kodda ve repoda YOK; sadece Cloudflare'de durur.
 */

// Fiyatlar sunucuda da tutulur: tarayıcıdan gelen fiyata güvenmeyiz, toplamı burada hesaplarız.
// (bb-cart.js'teki kataloğun aynısı; fiyat değişirse iki yerde de güncelle)
const CATALOG = {
  'kaktus-kulaklik-standi': { name: 'Kaktüs Kulaklık Standı', price: 899.90 },
  'bardak-tutucu': { name: 'Masa Kenarı Bardak Tutucu', price: 799.90 },
  'telefon-tablet-standi': { name: 'Telefon ve Tablet Standı', price: 149.90 },
  'oyun-kolu-standi': { name: "Oyun Kolu Standı (2'li)", price: 699.90 },
  'black-hole-tutsuluk': { name: 'Black Hole Tütsülük', price: 399.90 },
  'kargo-ucagi-kiti': { name: 'Kargo Uçağı Maket Kiti', price: 899.99 },
  'doner-kalp-anahtarlik': { name: '360° Döner Kalp Anahtarlık', price: 99.90, deal: { buy: 3, pay: 2 } },
  'planetary-gear-fidget': { name: 'Planetary Gear Dişli Fidget', price: 299.90 },
  'katlanabilir-stand': { name: 'Katlanabilir Masaüstü Telefon Standı', price: 249.90 }
};
const FREE_SHIPPING = 750, SHIPPING_FEE = 119;
const ALLOWED_ORIGINS = ['https://basbaya.com', 'https://www.basbaya.com'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/siparis') return handleOrder(request, env);
    if (url.pathname === '/api/siparis/test') return handleTest(env);
    return env.ASSETS.fetch(request);
  }
};

function json(body, status = 200, origin) {
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (origin) { h['Access-Control-Allow-Origin'] = origin; h['Vary'] = 'Origin'; }
  return new Response(JSON.stringify(body), { status, headers: h });
}

// Ayar testi: basbaya.com/api/siparis/test — mesaj göndermez, token'ı göstermez; sadece ayarların doğru olup olmadığını söyler.
async function handleTest(env) {
  const out = { worker: true, TG_TOKEN: env.TG_TOKEN ? 'var' : 'YOK', TG_CHAT_ID: env.TG_CHAT_ID ? 'var' : 'YOK' };
  if (env.TG_TOKEN) {
    const tok = String(env.TG_TOKEN).trim();
    if (tok !== env.TG_TOKEN) out.uyari = 'TG_TOKEN başında/sonunda boşluk var';
    try {
      const me = await (await fetch(`https://api.telegram.org/bot${tok}/getMe`)).json();
      out.bot = me.ok ? '@' + ((me.result && me.result.username) || '?') + ' (token doğru)' : 'TOKEN HATALI: ' + (me.description || 'bilinmiyor');
      if (me.ok && env.TG_CHAT_ID) {
        const ch = await (await fetch(`https://api.telegram.org/bot${tok}/getChat?chat_id=${encodeURIComponent(String(env.TG_CHAT_ID).trim())}`)).json();
        out.sohbet = ch.ok ? 'bulundu, bildirim gidebilir' : 'BULUNAMADI: ' + (ch.description || '') + ' → TG_CHAT_ID yanlış olabilir ya da bota Start/mesaj yazılmamış';
      }
    } catch (e) { out.bot = 'Telegram\'a ulaşılamadı'; }
  }
  return json(out, 200);
}

const r2 = n => Math.round(n * 100) / 100;
const tl = n => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

async function handleOrder(request, env) {
  const origin = request.headers.get('Origin') || '';
  // Aynı siteden gelen istek (basbaya.com, www, workers.dev önizlemesi) kabul; başka sitelerden gelen reddedilir
  const okOrigin = origin === new URL(request.url).origin || ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(origin);
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: okOrigin ? {
      'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' } : {} });
  }
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  if (origin && !okOrigin) return json({ ok: false, error: 'origin' }, 403);
  if (!env.TG_TOKEN || !env.TG_CHAT_ID) return json({ ok: false, error: 'not-configured' }, 503, origin);

  let d;
  try {
    const raw = await request.text();
    if (raw.length > 8000) return json({ ok: false, error: 'too-large' }, 413, origin);
    d = JSON.parse(raw);
  } catch (e) { return json({ ok: false, error: 'bad-json' }, 400, origin); }
  if (d.website) return json({ ok: true }, 200, origin);   // bot tuzağı (gizli alan doluysa sessizce yut)

  // Ürünler: sadece katalogdakiler, adetler 1–99
  const items = (Array.isArray(d.items) ? d.items : []).slice(0, 30)
    .map(i => ({ id: String(i.id || ''), variant: clean(i.variant, 30), qty: Math.min(99, Math.max(1, parseInt(i.qty, 10) || 0)) }))
    .filter(i => CATALOG[i.id]);
  const name = clean(d.name, 80), phone = clean(d.phone, 30), city = clean(d.city, 40), district = clean(d.district, 60);
  const address = clean(d.address, 400), note = clean(d.note, 400), no = clean(d.no, 24), lang = d.lang === 'en' ? 'en' : 'tr';
  if (!items.length || name.length < 3 || phone.replace(/\D/g, '').length < 8 || !city || !district || address.length < 10) {
    return json({ ok: false, error: 'invalid' }, 400, origin);
  }

  // Toplamı sunucuda hesapla
  let sub = 0, disc = 0; const qtyById = {};
  const lines = items.map(i => {
    const p = CATALOG[i.id]; sub += p.price * i.qty; qtyById[i.id] = (qtyById[i.id] || 0) + i.qty;
    return `• ${p.name}${i.variant ? ' (' + i.variant + ')' : ''} x${i.qty} — ${tl(r2(p.price * i.qty))}`;
  });
  const dealLines = [];
  for (const id in qtyById) {
    const p = CATALOG[id]; if (!p.deal) continue;
    const free = Math.floor(qtyById[id] / p.deal.buy) * (p.deal.buy - p.deal.pay);
    if (free > 0) { disc += free * p.price; dealLines.push(`Kampanya (${p.deal.buy} al ${p.deal.pay} öde): -${tl(r2(free * p.price))}`); }
  }
  sub = r2(sub); disc = r2(disc);
  const net = r2(sub - disc), ship = net >= FREE_SHIPPING ? 0 : SHIPPING_FEE, total = r2(net + ship);

  const text = [
    `🛒 Yeni site siparişi ${no}${lang === 'en' ? ' (İngilizce sayfa)' : ''}`,
    '',
    ...lines,
    '',
    `Ara toplam: ${tl(sub)}`,
    ...dealLines,
    `Kargo: ${ship ? tl(ship) : 'Ücretsiz'}`,
    `Toplam: ${tl(total)}`,
    '',
    `👤 ${name}`,
    `📞 ${phone}`,
    `📍 ${address}, ${district} / ${city}`,
    note ? `📝 ${note}` : null
  ].filter(l => l !== null).join('\n');

  const tg = await fetch(`https://api.telegram.org/bot${String(env.TG_TOKEN).trim()}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: String(env.TG_CHAT_ID).trim(), text, disable_web_page_preview: true })
  }).catch(() => null);
  if (!tg || !tg.ok) return json({ ok: false, error: 'telegram' }, 502, origin);
  return json({ ok: true, total }, 200, origin);
}
