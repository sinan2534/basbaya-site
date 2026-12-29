/*!
 * bb-cart.js — Basbaya sepet + sipariş (Telegram + e-posta)
 * bb-catalog.js yüklüyse Trendyol'daki tüm ürünler sepete eklenebilir (renge göre fiyat: vprice).
 * Bağımsız çalışır (React build'ine dokunmaz). Kullanım:
 *   index.html'de </body>'den önce: script etiketi, src="/assets/js/bb-cart.js", defer
 *   Basbaya 3D sayfasındaki Trendyol ürün kartlarına fiyat + "Sepete ekle" otomatik eklenir
 *   (kart linki, katalogdaki "match" ile eşleşir; fiyatı boş olan ürüne buton konmaz).
 *   Elle kullanım: data-bb-add="urun-id" [data-bb-variant="Renk"] · data-bb-open-cart
 * Ayarlar sayfada window.BB_CART_CONFIG ile ezilebilir.
 */
(function () {
  'use strict';
  if (window.BBCart) return;

  /* ---------- AYARLAR ---------- */
  var DEFAULTS = {
    whatsapp: ['90', '53', '15', '64', '56', '23'].join(''),   // ülke kodu ile; sayfada açık yazmasın diye parçalı
    email: 'info@basbaya.com',           // FormSubmit yedek kaydı
    sendEmail: true,                     // demo'da false
    orderApi: '/api/siparis',            // Telegram bildirimi (Cloudflare Worker); null = sadece WhatsApp
    freeShippingThreshold: 750,          // bu tutar ve üstü ücretsiz kargo
    shippingFee: 119,                    // altındaki siparişlerde kargo
    storageKey: 'bb_cart_v1',
    trendyolUrl: 'https://www.trendyol.com/magaza/basbaya-m-1345724',
    legal: { sales: '/mesafeli-satis-sozlesmesi', info: '/on-bilgilendirme-formu', returns: '/iade-kosullari' },
    // Ürün kataloğu. Fiyatlar TL, KDV dahil. price: null olan ürüne buton konmaz.
    // deal: { buy: 3, pay: 2 } = 3 al 2 öde (her 3 adette 1 tanesi bedava)
    // match: Trendyol linkinde geçen benzersiz parça (kartı tanımak için).
    products: {
      'kaktus-kulaklik-standi': { name: 'Kaktüs Kulaklık Standı', en: 'Cactus Headphone Stand',      price: 899.90, match: 'kakt%C3%BCs%20kulakl', img: '/assets/img/kaktus_hq.jpg' },
      'bardak-tutucu':          { name: 'Masa Kenarı Bardak Tutucu', en: 'Desk Edge Cup Holder',   price: 799.90, match: 'p-1221560133', img: '/assets/img/bardak_hq.jpg' },
      'telefon-tablet-standi':  { name: 'Telefon ve Tablet Standı', en: 'Phone & Tablet Stand',    price: 149.90, match: 'p-1208507303', img: '/assets/img/telefon_hq.jpg',
                                  variants: ['Siyah', 'Beyaz', 'Lacivert', 'Turuncu', 'Yeşil', 'Mor'] },
      'oyun-kolu-standi':       { name: "Oyun Kolu Standı (2'li)", en: 'Controller Stand (2-pack)',     price: 699.90, match: 'p-1208346046', img: '/assets/img/ps5_hq.jpg' },
      'black-hole-tutsuluk':    { name: 'Black Hole Tütsülük', en: 'Black Hole Incense Holder',         price: 399.90, match: 'p-1219904332', img: '/assets/img/blackhole_hq.jpg' },
      'kargo-ucagi-kiti':       { name: 'Kargo Uçağı Maket Kiti', en: 'Cargo Plane Model Kit',      price: 899.99, match: 'p-1234331599', img: '/assets/img/c17_hq.jpg' },
      'doner-kalp-anahtarlik':  { name: '360° Döner Kalp Anahtarlık', en: '360° Spinning Heart Keychain',  price: 99.90, deal: { buy: 3, pay: 2, label: '3 al 2 öde', en: 'Buy 3, pay 2' }, match: 'p-1208249005', img: '/assets/img/kalp_hq.jpg' },
      'planetary-gear-fidget':  { name: 'Planetary Gear Dişli Fidget', en: 'Planetary Gear Fidget', price: 299.90, match: 'p-1208549220', img: '/assets/img/mandala.jpg' },
      // 360° bölümündeki galeriden (bb-360.js) seçilen renkle eklenir.
      'katlanabilir-stand':     { name: 'Katlanabilir Masaüstü Telefon Standı', en: 'Foldable Desk Phone Stand', price: 249.90, img: '/assets/img/katlanabilir-turuncu.webp',
                                  variants: ['Turuncu', 'Lacivert', 'Mor', 'Siyah', 'Yeşil'],
                                  variantImg: { 'Turuncu': '/assets/img/katlanabilir-turuncu.webp', 'Lacivert': '/assets/img/katlanabilir-lacivert.webp',
                                                'Mor': '/assets/img/katlanabilir-mor.webp', 'Siyah': '/assets/img/katlanabilir-siyah.webp', 'Yeşil': '/assets/img/katlanabilir-yesil.webp' } }
    }
  };
  var CFG = merge(DEFAULTS, window.BB_CART_CONFIG || {});
  // bb-catalog.js (Trendyol'dan üretilen tüm ürünler) yüklüyse ürün listesine eklenir.
  (function (cat) {
    if (!cat || !cat.products) return;
    var base = cat.img || 'https://cdn.dsmcdn.com/';
    function url(p, size) {
      var full = p.replace('/P/', '/prod/QC_PREP/').replace('/E/', '/prod/QC_ENRICHMENT/').replace('/Q/', '/prod/QC/') + '/1_org_zoom.jpg';
      return base + (size ? 'mnresize/' + size + '/' : '') + full;
    }
    CFG.imgUrl = url;
    Object.keys(cat.products).forEach(function (id) {
      var c = cat.products[id], cur = CFG.products[id] || {}, p = merge(cur, {});
      ['name', 'en', 'cat', 'price', 'vprice', 'tprice', 'tvprice', 'cid', 'vcid', 'stock', 'vstock', 'cardVariant'].forEach(function (k) { if (c[k] != null) p[k] = c[k]; });
      if (c.variants && !(cur.variants && cur.variantImg)) p.variants = c.variants;
      p.imgs = c.imgs; p.vimg = c.vimg;
      if (!p.img) p.img = url((c.imgs || c.vimg[c.variants[0]])[0], '400/600');
      if (c.vimg && !cur.variantImg) { p.variantImg = {}; c.variants.forEach(function (v) { p.variantImg[v] = url(c.vimg[v][0], '400/600'); }); }
      CFG.products[id] = p;
    });
  })(window.BB_CATALOG);

  function merge(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in b) o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') ? merge(a[k], b[k]) : b[k];
    return o;
  }

  /* ---------- YARDIMCILAR ---------- */
  var money = (function () {
    var f = {};
    try { f.tr = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); f.en = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); } catch (e) {}
    return function (n, l) { l = l || lang(); return (f[l] ? f[l].format(n) : n.toFixed(2)) + ' TL'; };
  })();
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* ---------- DİL (sayfanın <html lang> değerine göre: tr / en) ---------- */
  var COLOR_EN = { 'Siyah': 'Black', 'Beyaz': 'White', 'Lacivert': 'Navy', 'Turuncu': 'Orange', 'Yeşil': 'Green', 'Mor': 'Purple',
    'Kahverengi': 'Brown', 'Gri': 'Grey', 'Haki': 'Khaki', 'Bej': 'Beige', 'Pembe': 'Pink', 'Krem': 'Cream', 'Kırmızı': 'Red', 'Sarı': 'Yellow',
    'Mavi': 'Blue', 'Turkuaz': 'Turquoise', 'Çok Renkli': 'Multicolour', 'Antrasit': 'Anthracite', 'Kobalt Mavi': 'Cobalt Blue' };
  var STR = {
    tr: { cart: 'Sepetim', add: 'Sepete ekle', added: ' sepete eklendi', addedBtn: 'Eklendi ✓', pcs: function (n) { return n + ' Adet'; },
          remove1: 'Sepetten çıkar', dec: 'Bir azalt', inc: 'Bir arttır', items: ' ürün', delivery: 'Teslimat bilgileri', empty: 'Sepetin boş',
          emptyHint: 'Beğendiğin ürünlerde “Sepete ekle”ye bas.', back2shop: 'Alışverişe dön', colour: ' rengi', less: 'Azalt', more: 'Arttır',
          rm: 'Kaldır', checkout: 'Siparişi tamamla', total: 'Toplam', disc: 'indirim', shipIncl: function (m) { return 'kargo ' + m + ' dahil'; },
          shipFreeLc: 'kargo bedava', addMore: function (m) { return '<strong>' + m + '</strong> daha ekle, kargo bedava!'; }, shipFree: 'Kargo bedava',
          sub: 'Ara toplam', ship: 'Kargo', free: 'Ücretsiz', backCart: '← Sepete dön', name: 'Ad Soyad', phone: 'Telefon', phonePh: '05xx xxx xx xx',
          city: 'İl', district: 'İlçe', pickCity: 'İl seç', pickDistrict: 'İlçe seç', pickCityFirst: 'Önce il seç', namePh: 'Ad Soyad', address: 'Açık adres', note: 'Sipariş notu', optional: '(isteğe bağlı)', notePh: 'Örn. hediye paketi, özel renk isteği',
          legal: function (a, b) { return a + '’nu ve ' + b + '’ni okudum, kabul ediyorum.'; }, legalA: 'Ön Bilgilendirme Formu', legalB: 'Mesafeli Satış Sözleşmesi',
          payT: 'Ödeme nasıl yapılır?', pay: 'Siparişin WhatsApp’tan bize ulaşınca ödeme bilgilerini sana yazacağız. Ödeme onaylanınca kargoya veriyoruz.',
          place: 'Siparişi oluştur', eName: 'ad ve soyad (en az iki kelime, sadece harf)', ePhone: 'cep telefonu (05xx xxx xx xx)', eCity: 'il', eDistrict: 'ilçe', eAddr: 'açık adres (en az 10 karakter)',
          eWrap: function (l) { return 'Lütfen ' + l + ' bilgisini kontrol et.'; }, eLegal: 'Devam etmek için sözleşmeleri onaylaman gerekiyor.',
          mHello: 'Merhaba Basbaya! Siteden sipariş vermek istiyorum 🛒', mNo: 'Sipariş No: ', mSub: 'Ara toplam: ', mDeal: 'Kampanya', mShip: 'Kargo: ',
          mTotal: 'Toplam: ', mName: 'Ad Soyad: ', mPhone: 'Telefon: ', mAddr: 'Adres: ', mNote: 'Not: ', mBye: 'Ödeme bilgilerini bekliyorum.',
          ready: 'Sipariş hazır', last: 'Son adım: WhatsApp’tan gönder', lastHint: 'Mesajın hazır, sadece “Gönder”e basman yeterli. Ödeme bilgilerini WhatsApp’tan ileteceğiz.',
          wa: 'WhatsApp’ta gönder', waFail: 'WhatsApp açılmazsa bize yaz: info@basbaya.com', close: 'Kapat', closeX: 'Kapat',
          sending: 'Gönderiliyor…', sentT: 'Siparişin alındı', sent: 'Siparişin bize ulaştı. Ödeme bilgilerini kısa süre içinde WhatsApp’tan sana yazacağız.',
          sentTo: function (t) { return 'Yazacağımız numara: ' + t; }, summary: 'Sipariş özeti',
          failed: 'Sipariş gönderilemedi. Lütfen tekrar dene; sorun sürerse info@basbaya.com adresine yaz.',
          payT2: 'Ödeme nasıl yapılır?', pay2: 'Siparişini gönder; ödeme bilgilerini WhatsApp’tan sana yazalım. Ödeme onaylanınca kargoya veriyoruz.' },
    en: { cart: 'Cart', add: 'Add to cart', added: ' added to cart', addedBtn: 'Added ✓', pcs: function (n) { return n + (n === 1 ? ' pc' : ' pcs'); },
          remove1: 'Remove from cart', dec: 'One less', inc: 'One more', items: ' items', delivery: 'Delivery details', empty: 'Your cart is empty',
          emptyHint: 'Tap “Add to cart” on the products you like.', back2shop: 'Back to shopping', colour: ' colour', less: 'Decrease', more: 'Increase',
          rm: 'Remove', checkout: 'Checkout', total: 'Total', disc: 'discount', shipIncl: function (m) { return 'incl. ' + m + ' shipping'; },
          shipFreeLc: 'free shipping', addMore: function (m) { return 'Add <strong>' + m + '</strong> more for free shipping!'; }, shipFree: 'Free shipping',
          sub: 'Subtotal', ship: 'Shipping', free: 'Free', backCart: '← Back to cart', name: 'Full name', phone: 'Phone', phonePh: '+90 5xx xxx xx xx',
          city: 'Province', district: 'District', pickCity: 'Choose province', pickDistrict: 'Choose district', pickCityFirst: 'Choose a province first', namePh: 'First and last name', address: 'Full address', note: 'Order note', optional: '(optional)', notePh: 'e.g. gift wrap, a special colour',
          legal: function (a, b) { return 'I have read and accept the ' + a + ' and the ' + b + '.'; }, legalA: 'Preliminary Information Form', legalB: 'Distance Sales Agreement',
          payT: 'How do I pay?', pay: 'Once your order reaches us on WhatsApp, we’ll send you the payment details and ship after payment is confirmed. We deliver within Türkiye only.',
          place: 'Place order', eName: 'your first and last name (letters only)', ePhone: 'a valid phone number (05xx xxx xx xx or +country code)', eCity: 'province', eDistrict: 'district', eAddr: 'full address (at least 10 characters)',
          eWrap: function (l) { return 'Please check ' + l + '.'; }, eLegal: 'Please accept the agreements to continue.',
          mHello: 'Hello Basbaya! I’d like to order from your website 🛒', mNo: 'Order no: ', mSub: 'Subtotal: ', mDeal: 'Offer', mShip: 'Shipping: ',
          mTotal: 'Total: ', mName: 'Name: ', mPhone: 'Phone: ', mAddr: 'Address: ', mNote: 'Note: ', mBye: 'Please send me the payment details.',
          ready: 'Order ready', last: 'Last step: send it on WhatsApp', lastHint: 'Your message is ready, just tap “Send”. We’ll reply with the payment details on WhatsApp.',
          wa: 'Send on WhatsApp', waFail: 'If WhatsApp doesn’t open, email us: info@basbaya.com', close: 'Close', closeX: 'Close',
          sending: 'Sending…', sentT: 'Order received', sent: 'Your order has reached us. We’ll message you the payment details on WhatsApp shortly.',
          sentTo: function (t) { return 'We’ll message: ' + t; }, summary: 'Order summary',
          failed: 'We couldn’t send your order. Please try again; if it keeps failing, email info@basbaya.com.',
          payT2: 'How do I pay?', pay2: 'Send your order and we’ll message you the payment details on WhatsApp. We ship after payment is confirmed. We deliver within Türkiye only.' }
  };
  function lang() { return /^en/i.test(document.documentElement.lang || '') ? 'en' : 'tr'; }
  function T(k) { return STR[lang()][k]; }
  function pname(p) { return lang() === 'en' && p.en ? p.en : p.name; }
  function vname(v) { return lang() === 'en' ? (COLOR_EN[v] || String(v).split(/([\/-])/).map(function (x) { return COLOR_EN[x] || x; }).join('')) : v; }
  function dlabel(d) { return lang() === 'en' && d.en ? d.en : d.label; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function lineKey(id, v) { return id + '|' + (v || ''); }
  function orderNo() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    var r = Math.random().toString(36).slice(2, 6).toUpperCase();
    return 'BB-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + r;
  }

  /* ---------- DURUM ---------- */
  var items = load();
  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(CFG.storageKey) || '[]');
      return Array.isArray(raw) ? raw.filter(function (i) { return CFG.products[i.id] && CFG.products[i.id].price != null && i.qty > 0; }).map(function (i) {
        var p = CFG.products[i.id];
        if (p.variants && p.variants.length && p.variants.indexOf(i.variant) < 0) i.variant = p.cardVariant || p.variants[0];
        if (!p.variants) i.variant = '';
        return i;
      }) : [];
    } catch (e) { return []; }
  }
  function save() { try { localStorage.setItem(CFG.storageKey, JSON.stringify(items)); } catch (e) {} render(); }

  function add(id, variant, qty) {
    var p = CFG.products[id];
    if (!p || p.price == null) { console.warn('[bb-cart] Ürün yok ya da fiyatı girilmemiş:', id); return false; }
    if (p.variants && p.variants.length && p.variants.indexOf(variant) < 0) variant = p.cardVariant && p.variants.indexOf(p.cardVariant) > -1 ? p.cardVariant : p.variants[0];
    if (!p.variants) variant = '';
    qty = Math.max(1, parseInt(qty, 10) || 1);
    var k = lineKey(id, variant), line = items.filter(function (i) { return lineKey(i.id, i.variant) === k; })[0];
    if (line) line.qty = Math.min(99, line.qty + qty); else items.push({ id: id, variant: variant, qty: qty });
    save();
    toast(pname(p) + (variant ? ' (' + vname(variant) + ')' : '') + T('added'));
    bump();
    return true;
  }
  function setQty(k, q) {
    items = items.map(function (i) { if (lineKey(i.id, i.variant) === k) i.qty = Math.max(0, Math.min(99, q)); return i; })
                 .filter(function (i) { return i.qty > 0; });
    save();
  }
  function setVariant(k, v) {
    var line = items.filter(function (i) { return lineKey(i.id, i.variant) === k; })[0]; if (!line) return;
    var same = items.filter(function (i) { return i !== line && i.id === line.id && i.variant === v; })[0];
    if (same) { same.qty = Math.min(99, same.qty + line.qty); items = items.filter(function (i) { return i !== line; }); }
    else line.variant = v;
    save();
  }
  function r2(n) { return Math.round(n * 100) / 100; }
  // Renge göre fiyat farkı varsa (vprice) o fiyat, yoksa ürünün fiyatı
  function priceOf(p, v) { return p.vprice && v && p.vprice[v] != null ? p.vprice[v] : p.price; }
  // Kampanya indirimi (ör. 3 al 2 öde): ürün bazında, tüm renkler birlikte sayılır
  function deals() {
    var qty = {}, out = [];
    items.forEach(function (i) { qty[i.id] = (qty[i.id] || 0) + i.qty; });
    Object.keys(qty).forEach(function (id) {
      var p = CFG.products[id], d = p.deal; if (!d) return;
      var free = Math.floor(qty[id] / d.buy) * (d.buy - d.pay);
      if (free > 0) out.push({ id: id, p: p, d: d, free: free, amount: r2(free * p.price) });
    });
    return out;
  }
  function totals() {
    var sub = r2(items.reduce(function (s, i) { return s + priceOf(CFG.products[i.id], i.variant) * i.qty; }, 0));
    var ds = deals(), disc = r2(ds.reduce(function (s, d) { return s + d.amount; }, 0));
    var net = r2(sub - disc);
    var ship = net === 0 || net >= CFG.freeShippingThreshold ? 0 : CFG.shippingFee;
    return { sub: sub, disc: disc, deals: ds, net: net, ship: ship, total: r2(net + ship), count: items.reduce(function (s, i) { return s + i.qty; }, 0) };
  }

  /* ---------- STİL ---------- */
  var css = '' +
    '.bbk,.bbk *{box-sizing:border-box;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '.bbk-nav{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 14px 0 12px;border-radius:999px;border:1px solid rgba(127,140,180,.4);background:transparent;color:inherit;font:600 15px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap;flex:none}' +
    '.bbk-nav:focus-visible{outline:3px solid #4C7BF4;outline-offset:3px}' +
    '.bbk-nav svg{width:19px;height:19px;flex:none}' +
    '.bbk-nb{min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#F27A1A;color:#fff;font-size:12px;font-weight:700;line-height:22px;text-align:center}' +
    '.bbk-nb[hidden]{display:none}' +
    '.bbk-nav.d{margin-left:4px}' +
    '.bbk-nav.m{display:none;margin-left:auto;margin-right:8px;height:44px;padding:0 12px}' +
    '.bbk-nav.f{position:fixed;top:14px;right:14px;z-index:9998;background:#fff;color:#0A1433;box-shadow:0 8px 24px rgba(10,20,51,.18)}' +
    '.bbk.hasnav .bbk-nav.f{display:none}' +
    // Üst menüdeki "Trendyol Mağazamız" butonu kaldırıldı (ürünlerin Trendyol linkleri yerinde duruyor)
    '#app nav a[href*="trendyol.com/magaza"]{display:none!important}' +
    // Studio sayfasının menüsünde "Teklif Al" butonu da var: orada Sepetim sadece ikon + sayı
    '@media (min-width:1221px){#app[data-page^="Studio"] .bbk-nav.d{padding:0 10px;gap:6px}#app[data-page^="Studio"] .bbk-nav.d .bbk-tx{display:none}' +
    '#app[data-page^="Studio"] nav > div{gap:2px!important}#app[data-page^="Studio"] nav > div > a{padding-left:11px!important;padding-right:11px!important}}' +
    '@media (max-width:1220px){.bbk-nav.d{display:none}.bbk-nav.m{display:inline-flex}}' +
    '@media (max-width:480px){.bbk-nav.m{padding:0 10px;gap:6px}.bbk-nav.m .bbk-tx{display:none}}' +
    '@media (max-width:400px){.bbk-nav.m{position:relative;width:44px;padding:0;justify-content:center;margin-right:6px}.bbk-nav.m .bbk-nb{position:absolute;top:-6px;right:-6px;box-shadow:0 0 0 2px #fff}}' +
    '.bbk button:focus-visible,.bbk a:focus-visible,.bbk input:focus-visible,.bbk textarea:focus-visible,.bbk select:focus-visible{outline:3px solid #F27A1A;outline-offset:2px}' +
    '.bbk-ov{position:fixed;inset:0;background:rgba(10,20,51,.45);z-index:9999;opacity:0;pointer-events:none;transition:opacity .2s}' +
    '.bbk-ov.on{opacity:1;pointer-events:auto}' +
    '.bbk-dr{position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);background:#fff;color:#0A1433;z-index:10000;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .25s ease;box-shadow:-12px 0 40px rgba(10,20,51,.2)}' +
    '.bbk-dr.on{transform:none}' +
    '.bbk-hd{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid #E6E9F2}' +
    '.bbk-hd h2{margin:0;font-size:19px;font-weight:700}' +
    '.bbk-x{width:44px;height:44px;border:0;background:#F4F6FA;border-radius:12px;font-size:22px;cursor:pointer;color:#0A1433}' +
    '.bbk-bd{flex:1;overflow-y:auto;padding:16px 20px}' +
    '.bbk-ft{padding:16px 20px;border-top:1px solid #E6E9F2;background:#F4F6FA}' +
    '.bbk-ln{display:grid;grid-template-columns:1fr auto;gap:6px 12px;padding:14px 0;border-bottom:1px solid #EEF0F6}' +
    '.bbk-ln b{font-weight:600;font-size:15px}.bbk-ln small{color:#5A6380;font-size:13px}' +
    '.bbk-pr{text-align:right;font-weight:600;white-space:nowrap}' +
    '.bbk-q{display:flex;align-items:center;gap:6px}' +
    '.bbk-q button{width:36px;height:36px;border-radius:10px;border:1px solid #D9DEEA;background:#fff;font-size:18px;cursor:pointer;color:#0A1433}' +
    '.bbk-q span{min-width:26px;text-align:center;font-weight:600}' +
    '.bbk-rm{border:0;background:none;color:#B42318;font-size:13px;cursor:pointer;justify-self:end;align-self:center;padding:8px 0}' +
    '.bbk-row{display:flex;justify-content:space-between;margin:4px 0;font-size:15px}.bbk-row.t{font-size:18px;font-weight:700;margin-top:8px}' +
    '.bbk-hint{font-size:13px;color:#5A6380;margin:6px 0 10px}.bbk-hint strong{color:#F27A1A}' +
    '.bbk-bar{height:6px;border-radius:3px;background:#E1E5EF;overflow:hidden;margin-bottom:12px}.bbk-bar i{display:block;height:100%;background:#F27A1A}' +
    '.bbk-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;border:0;border-radius:14px;background:#F27A1A;color:#fff;font-size:16px;font-weight:700;cursor:pointer;text-decoration:none}' +
    '.bbk-btn.wa{background:#1FA855}.bbk-btn.ghost{background:transparent;color:#0A1433;border:1px solid #CBD2E1;margin-top:8px}' +
    '.bbk-btn[disabled]{opacity:.5;cursor:not-allowed}' +
    '.bbk-empty{text-align:center;padding:48px 10px;color:#5A6380}.bbk-empty p{margin:8px 0 18px}' +
    '.bbk-f label{display:block;font-size:13px;font-weight:600;margin:12px 0 4px}' +
    '.bbk-f input,.bbk-f textarea{width:100%;font:16px Inter,sans-serif;padding:11px 12px;border:1px solid #CBD2E1;border-radius:10px;color:#0A1433;background:#fff}' +
    '.bbk-f textarea{min-height:76px;resize:vertical}' +
    '.bbk-f select{width:100%;font:16px Inter,sans-serif;padding:11px 34px 11px 12px;border:1px solid #CBD2E1;border-radius:10px;color:#0A1433;background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%278%27%3E%3Cpath d=%27M1 1l5 5 5-5%27 fill=%27none%27 stroke=%27%230A1433%27 stroke-width=%272%27/%3E%3C/svg%3E") no-repeat right 12px center;-webkit-appearance:none;appearance:none}' +
    '.bbk-f select:disabled{background-color:#F4F6FA;color:#8A93AD}' +
    '.bbk-f [aria-invalid=true]{border-color:#B42318;box-shadow:0 0 0 3px rgba(180,35,24,.12)}' +
    '.bbk-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}' +
    '.bbk-ck{display:flex;gap:10px;align-items:flex-start;font-size:13px;font-weight:400!important;margin-top:14px;line-height:1.45}.bbk-ck input{width:20px;height:20px;flex:none;margin-top:1px}' +
    '.bbk-ck a{color:#0A1433}' +
    '.bbk-err{color:#B42318;font-size:13px;margin-top:4px;min-height:1em}' +
    '.bbk-note{background:#FFF4EA;border:1px solid #FBD9BB;border-radius:12px;padding:12px;font-size:14px;margin-top:14px}' +
    '.bbk-ok{text-align:center;padding:10px 0}.bbk-ok .no{display:inline-block;background:#F4F6FA;border-radius:10px;padding:6px 12px;font-weight:700;margin:6px 0 14px}' +
    '.bbk-pre{white-space:pre-wrap;background:#F4F6FA;border-radius:12px;padding:12px;font-size:13px;text-align:left;max-height:220px;overflow:auto;margin:12px 0}' +
    '.bbk-back{border:0;background:none;color:#5A6380;cursor:pointer;font-size:14px;padding:8px 0;margin-bottom:4px}' +
    '.bbk-toast{position:fixed;left:50%;bottom:90px;transform:translate(-50%,20px);background:#0A1433;color:#fff;padding:12px 18px;border-radius:12px;font-size:14px;z-index:10001;box-shadow:0 10px 30px rgba(10,20,51,.35),0 0 0 1px rgba(255,255,255,.18);font-family:Inter,system-ui,sans-serif;opacity:0;transition:all .25s;pointer-events:none;max-width:90vw}' +
    '.bbk-toast.on{opacity:1;transform:translate(-50%,0)}' +
    '.bbk-it{display:flex;gap:10px;align-items:flex-start}.bbk-it img{width:48px;height:60px;object-fit:cover;border-radius:10px;flex:none}' +
    '.bbk-var{font:13px Inter,sans-serif;color:#0A1433;border:1px solid #CBD2E1;border-radius:8px;padding:3px 6px;background:#fff;margin:2px 0}' +
    '.bbk-buy{display:flex;flex-direction:column;align-items:stretch;gap:10px;margin-top:2px;font-family:Inter,system-ui,sans-serif}' +
    '.bbk-step{display:block;font-family:Inter,system-ui,sans-serif}' +
    '.bbk-stp{display:flex;align-items:center;justify-content:space-between;height:46px;border:1.5px solid #F27A1A;border-radius:10px;background:#fff;padding:0 4px;box-sizing:border-box}' +
    '.bbk-stp [data-bbk-act]{width:40px;height:40px;display:grid;place-items:center;color:#F27A1A;cursor:pointer;border-radius:8px;flex:none}' +
    '.bbk-stp [data-bbk-act]:hover{background:#FFF1E6}.bbk-stp [data-bbk-act]:focus-visible{outline:3px solid #0A1433;outline-offset:1px}' +
    '.bbk-stp svg{width:22px;height:22px}' +
    '.bbk-stp b{font-weight:600;font-size:15px;color:#0A1433;white-space:nowrap}' +
    '.bbk-price{font-weight:700;font-size:18px;color:#0A1433;white-space:nowrap}' +
    '.bbk-addbtn{display:flex;align-items:center;justify-content:center;gap:6px;height:46px;padding:0 18px;border-radius:10px;background:#F27A1A;color:#fff;font-weight:600;font-size:15px;cursor:pointer;white-space:nowrap;transition:background-color .2s;box-sizing:border-box}' +
    '.bbk-addbtn:hover{background:#D9650C}.bbk-addbtn:focus-visible{outline:3px solid #0A1433;outline-offset:2px}' +
    '.bbk-okic{width:56px;height:56px;border-radius:50%;background:#1FA855;color:#fff;font-size:28px;display:grid;place-items:center;margin:8px auto 10px}' +
    '.bbk-sum{text-align:left;margin-top:8px}.bbk-sum summary{cursor:pointer;font-size:14px;font-weight:600;color:#0A1433;padding:6px 0}' +
    '.bbk-btn[disabled]{opacity:.7;cursor:progress}' +
    '.bbk-deal{display:inline-block;vertical-align:middle;font-size:12px;font-weight:700;color:#fff;background:#F27A1A;border-radius:999px;padding:2px 8px;margin-left:4px;white-space:nowrap}' +
    '.bbk-ok-flash{background:#1FA855!important;color:#fff!important}' +
    '@keyframes bbkBump{0%{transform:scale(1)}30%{transform:scale(1.18)}60%{transform:scale(.96)}100%{transform:scale(1)}}' +
    '.bbk-bump{animation:bbkBump .5s ease}.bbk-bump .bbk-nb{background:#D9650C}' +
    '@media (prefers-reduced-motion:reduce){.bbk-bump{animation:none}.bbk-dr,.bbk-ov,.bbk-toast{transition:none}}';

  /* ---------- DOM ---------- */
  var root, dr, ov, bd, ft, toastEl, step = 'cart', lastFocus, lastOrder = null;
  var CART_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1.5"/><circle cx="19" cy="21" r="1.5"/><path d="M2.5 3h2.6l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.5L22 8H6"/></svg>';

  function mount() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    root = document.createElement('div'); root.className = 'bbk';
    root.innerHTML =
      navBtn('f') +
      '<div class="bbk-ov"></div>' +
      '<aside class="bbk-dr" role="dialog" aria-modal="true" aria-labelledby="bbk-title" aria-hidden="true">' +
        '<div class="bbk-hd"><h2 id="bbk-title">Sepetim</h2><button class="bbk-x" type="button" aria-label="Kapat">×</button></div>' +
        '<div class="bbk-bd"></div><div class="bbk-ft"></div>' +
      '</aside>' +
      '<div class="bbk-toast" role="status" aria-live="polite"></div>';
    document.body.appendChild(root);
    dr = $('.bbk-dr', root); ov = $('.bbk-ov', root); bd = $('.bbk-bd', root); ft = $('.bbk-ft', root);
    toastEl = $('.bbk-toast', root);

    // "Sepetim" butonları (menüdekiler dahil) — delegasyon
    document.addEventListener('click', function (e) {
      var nb = e.target.closest && e.target.closest('.bbk-nav'); if (!nb) return;
      e.preventDefault(); open();
    });
    $('.bbk-x', root).addEventListener('click', close);
    ov.addEventListener('click', close);
    // Butona basıldığı anda kartın Trendyol linkini geçici olarak kapat: böylece hiçbir
    // tarayıcı/görüntüleyici linki açamaz. Tıklama bitince link geri gelir.
    function restoreHref(a) {
      var h = a.getAttribute('data-bbk-href');
      if (h != null) { if (!a.hasAttribute('href')) a.setAttribute('href', h); a.removeAttribute('data-bbk-href'); }
    }
    document.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('.bbk-step [data-bbk-act], .bbk-addbtn'); if (!b) return;
      var a = b.closest('a[href]'); if (!a) return;
      a.setAttribute('data-bbk-href', a.getAttribute('href')); a.removeAttribute('href');
      var done = function () { setTimeout(function () { restoreHref(a); }, 0); document.removeEventListener('click', done, true); };
      document.addEventListener('click', done, true);
      b.addEventListener('pointercancel', function () { restoreHref(a); }, { once: true });
      setTimeout(function () { restoreHref(a); }, 3000);   // ne olursa olsun geri koy
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dr.classList.contains('on')) close(); });

    // Sayfadaki "Sepete ekle" ve "Sepetim" butonları (dinamik içerik için delegasyon)
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-bb-add],[data-bb-open-cart]');
      if (!t || root.contains(t)) return;
      e.preventDefault(); e.stopPropagation();
      if (t.hasAttribute('data-bb-open-cart')) return open();
      var id = t.getAttribute('data-bb-add');
      var variant = t.getAttribute('data-bb-variant');
      var card = t.closest('[data-bb-product]');
      if (!variant && card) {
        var sel = card.querySelector('[data-bb-variant-select]:checked, select[data-bb-variant-select]');
        if (sel) variant = sel.value;
      }
      var qtyEl = card && card.querySelector('[data-bb-qty]');
      if (add(id, variant, qtyEl ? qtyEl.value : 1)) { flash(t); step = 'cart'; open(); }
    });

    // Kart/360 adet kutusu: Sepete ekle → [çöp/− · N Adet · +]
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.bbk-step [data-bbk-act]'); if (!b) return;
      e.preventDefault(); e.stopPropagation(); stepAct(b);
    });
    document.addEventListener('keydown', function (e) {
      var t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute && t.getAttribute('data-bbk-act') && t.closest('.bbk-step')) { e.preventDefault(); e.stopPropagation(); stepAct(t); }
    }, true);
    enhance();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return; pending = true;
      requestAnimationFrame(function () { pending = false; enhance(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });

    bd.addEventListener('change', function (e) {
      var sel = e.target.closest && e.target.closest('.bbk-var'); if (!sel) return;
      setVariant(sel.getAttribute('data-k'), sel.value);
    });
    bd.addEventListener('click', onBodyClick);
    ft.addEventListener('click', onBodyClick);
    render();
  }

  function onBodyClick(e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act'), k = b.getAttribute('data-k');
    var line = items.filter(function (i) { return lineKey(i.id, i.variant) === k; })[0];
    if (act === 'inc' && line) setQty(k, line.qty + 1);
    else if (act === 'dec' && line) setQty(k, line.qty - 1);
    else if (act === 'rm') setQty(k, 0);
    else if (act === 'checkout') { step = 'form'; render(); focusFirst(); }
    else if (act === 'back') { step = 'cart'; render(); }
    else if (act === 'close') close();
    else if (act === 'submit') submit();
  }

  function open() {
    lastFocus = document.activeElement;
    if (toastEl) toastEl.classList.remove('on');
    if (step === 'done' && !lastOrder) step = 'cart';
    render();
    ov.classList.add('on'); dr.classList.add('on'); dr.setAttribute('aria-hidden', 'false');
    focusFirst();
  }
  function close() {
    ov.classList.remove('on'); dr.classList.remove('on'); dr.setAttribute('aria-hidden', 'true');
    if (step === 'done') { step = 'cart'; lastOrder = null; }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function focusFirst() { setTimeout(function () { var f = dr.querySelector('input,button:not(.bbk-x),a'); if (f) f.focus(); }, 60); }

  // Eklenince: buton kısa süre "Eklendi ✓" olur, menüdeki Sepetim butonu zıplar
  function flash(el) {
    if (!el || el.getAttribute('data-bbk-old') != null) return;
    el.setAttribute('data-bbk-old', el.innerHTML);
    el.classList.add('bbk-ok-flash'); el.textContent = T('addedBtn');
    setTimeout(function () { el.innerHTML = el.getAttribute('data-bbk-old'); el.removeAttribute('data-bbk-old'); el.classList.remove('bbk-ok-flash'); }, 1400);
  }
  function bump() {
    Array.prototype.forEach.call(document.querySelectorAll('.bbk-nav'), function (b) {
      b.classList.remove('bbk-bump'); void b.offsetWidth; b.classList.add('bbk-bump');
    });
  }
  var toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }

  /* ---------- ÇİZİM ---------- */
  function render() {
    renderSteps();
    if (!root) return;
    var t = totals();
    Array.prototype.forEach.call(document.querySelectorAll('.bbk-nav'), function (b) {
      var nb = b.querySelector('.bbk-nb'); nb.hidden = t.count === 0; nb.textContent = t.count;
      b.setAttribute('aria-label', T('cart') + ', ' + t.count + T('items'));
      var tx = b.querySelector('.bbk-tx'); if (tx) tx.textContent = T('cart');
    });
    $('.bbk-x', root).setAttribute('aria-label', T('closeX'));
    var title = $('#bbk-title', root);
    if (step === 'done') return renderDone();
    if (!items.length) { step = 'cart'; }
    if (step === 'form') { title.textContent = T('delivery'); return renderForm(t); }
    title.textContent = T('cart');
    if (!items.length) {
      bd.innerHTML = '<div class="bbk-empty"><b>' + T('empty') + '</b><p>' + T('emptyHint') + '</p></div>';
      ft.innerHTML = '<button class="bbk-btn ghost" type="button" data-act="close">' + T('back2shop') + '</button>';
      return;
    }
    bd.innerHTML = items.map(function (i) {
      var p = CFG.products[i.id], k = esc(lineKey(i.id, i.variant));
      var img = (p.variantImg && p.variantImg[i.variant]) || p.img;
      var vsel = p.variants && p.variants.length
        ? '<select class="bbk-var" data-k="' + k + '" aria-label="' + esc(pname(p)) + T('colour') + '">' + p.variants.map(function (v) { return '<option value="' + esc(v) + '"' + (v === i.variant ? ' selected' : '') + '>' + esc(vname(v)) + '</option>'; }).join('') + '</select> · '
        : '';
      return '<div class="bbk-ln"><div class="bbk-it">' + (img ? '<img src="' + esc(img) + '" alt="">' : '') + '<div><b>' + esc(pname(p)) + '</b><br><small>' + vsel + esc(money(priceOf(p, i.variant))) + '</small>' + (p.deal ? ' <span class="bbk-deal">' + esc(dlabel(p.deal)) + '</span>' : '') + '</div></div>' +
        '<div class="bbk-pr">' + esc(money(priceOf(p, i.variant) * i.qty)) + '</div>' +
        '<div class="bbk-q"><button type="button" data-act="dec" data-k="' + k + '" aria-label="' + T('less') + '">−</button><span>' + i.qty + '</span>' +
        '<button type="button" data-act="inc" data-k="' + k + '" aria-label="' + T('more') + '">+</button></div>' +
        '<button class="bbk-rm" type="button" data-act="rm" data-k="' + k + '">' + T('rm') + '</button></div>';
    }).join('');
    ft.innerHTML = summary(t) + '<button class="bbk-btn" type="button" data-act="checkout">' + T('checkout') + '</button>';
  }

  function summary(t, compact) {
    if (compact) return '<div class="bbk-row t" style="margin-top:0"><span>' + T('total') + ' <small style="font-weight:400;font-size:13px;color:#5A6380">(' + (t.disc ? T('disc') + ' −' + esc(money(t.disc)) + ', ' : '') + (t.ship ? T('shipIncl')(esc(money(t.ship))) : T('shipFreeLc')) + ')</small></span><span>' + esc(money(t.total)) + '</span></div><div style="height:12px"></div>';
    var left = r2(CFG.freeShippingThreshold - t.net), pct = Math.min(100, Math.round(t.net / CFG.freeShippingThreshold * 100));
    return (left > 0
        ? '<p class="bbk-hint">' + T('addMore')(esc(money(left))) + '</p><div class="bbk-bar"><i style="width:' + pct + '%"></i></div>'
        : '<p class="bbk-hint"><strong>' + T('shipFree') + '</strong></p>') +
      '<div class="bbk-row"><span>' + T('sub') + '</span><span>' + esc(money(t.sub)) + '</span></div>' +
      t.deals.map(function (d) { return '<div class="bbk-row" style="color:#1A8A4A"><span>' + esc(dlabel(d.d)) + ' · ' + esc(pname(d.p)) + '</span><span>−' + esc(money(d.amount)) + '</span></div>'; }).join('') +
      '<div class="bbk-row"><span>' + T('ship') + '</span><span>' + (t.ship ? esc(money(t.ship)) : T('free')) + '</span></div>' +
      '<div class="bbk-row t"><span>' + T('total') + '</span><span>' + esc(money(t.total)) + '</span></div>' +
      '<div style="height:12px"></div>';
  }

  function legalLink(key, text) {
    var u = CFG.legal && CFG.legal[key];
    return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + text + '</a>' : text;
  }

  var draft = {};
  function renderForm(t) {
    var v = function (k) { return esc(draft[k] || ''); };
    bd.innerHTML =
      '<button class="bbk-back" type="button" data-act="back">' + T('backCart') + '</button>' +
      '<form class="bbk-f" novalidate>' +
        '<label for="bbk-ad">' + T('name') + '</label><input id="bbk-ad" name="ad" autocomplete="name" autocapitalize="words" maxlength="60" placeholder="' + T('namePh') + '" value="' + v('ad') + '" required>' +
        '<label for="bbk-tel">' + T('phone') + '</label><input id="bbk-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="' + T('phonePh') + '" value="' + v('tel') + '" required>' +
        '<div class="bbk-2"><div><label for="bbk-il">' + T('city') + '</label><select id="bbk-il" name="il" autocomplete="address-level1" required>' +
          opts(Object.keys(iller()).sort(trSort), draft.il, T('pickCity')) + '</select></div>' +
        '<div><label for="bbk-ilce">' + T('district') + '</label><select id="bbk-ilce" name="ilce" autocomplete="address-level2" required' + (draft.il && iller()[draft.il] ? '' : ' disabled') + '>' +
          (draft.il && iller()[draft.il] ? opts(iller()[draft.il].slice().sort(trSort), draft.ilce, T('pickDistrict')) : '<option value="">' + T('pickCityFirst') + '</option>') + '</select></div></div>' +
        '<label for="bbk-adres">' + T('address') + '</label><textarea id="bbk-adres" name="adres" autocomplete="street-address" maxlength="250" required>' + v('adres') + '</textarea>' +
        '<label for="bbk-not">' + T('note') + ' <span style="font-weight:400;color:#5A6380">' + T('optional') + '</span></label><textarea id="bbk-not" name="not" maxlength="300" placeholder="' + T('notePh') + '">' + v('not') + '</textarea>' +
        '<label class="bbk-ck"><input type="checkbox" name="onay"' + (draft.onay ? ' checked' : '') + '><span>' +
          T('legal')(legalLink('info', T('legalA')), legalLink('sales', T('legalB'))) + '</span></label>' +
        '<div class="bbk-err" role="alert"></div>' +
        '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
        '<div class="bbk-note"><b>' + T('payT') + '</b><br>' + (CFG.orderApi ? T('pay2') : T('pay')) + '</div>' +
      '</form>';
    var form = $('form', bd);
    var telDigits = String(draft.tel || '').replace(/\D/g, '');
    form.addEventListener('input', function (e) {
      var el = e.target, er = $('.bbk-err', bd); if (er) er.textContent = '';
      el.removeAttribute('aria-invalid');
      if (el.name === 'ad') { var c = cleanName(el.value); if (c !== el.value) el.value = c; }
      if (el.name === 'tel') {
        var f = fmtPhone(el.value, telDigits, /^delete/.test(e.inputType || ''));
        telDigits = f.digits; if (f.val !== el.value) el.value = f.val;
      }
      draft[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    form.addEventListener('change', function (e) {
      var el = e.target; el.removeAttribute('aria-invalid');
      draft[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      if (el.name === 'il') {   // il değişince ilçe listesi yenilenir
        var s2 = $('#bbk-ilce', bd), list = iller()[el.value];
        draft.ilce = '';
        s2.innerHTML = list ? opts(list.slice().sort(trSort), '', T('pickDistrict')) : '<option value="">' + T('pickCityFirst') + '</option>';
        s2.disabled = !list;
      }
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    ft.innerHTML = summary(t, true) + '<button class="bbk-btn" type="button" data-act="submit">' + T('place') + '</button>';
  }

  function validate() {
    var d = draft, err = [], bad = [];
    if (!nameOk(String(d.ad || ''))) { err.push(T('eName')); bad.push('ad'); }
    var raw = String(d.tel || '').trim(), all = raw.replace(/\D/g, '');
    var digits = all.replace(/^90/, '').replace(/^0/, ''), tel = null;
    if (/^5\d{9}$/.test(digits) && all.length <= 12 && !(raw.charAt(0) === '+' && all.indexOf('90') !== 0)) tel = digits.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '0$1 $2 $3 $4');
    // İngilizce sayfada yabancı numara da kabul (Türkiye'de kalan yabancılar için): +44..., 0044...
    else if (lang() === 'en' && /^(\+|00)/.test(raw) && all.replace(/^00/, '').length >= 8 && all.replace(/^00/, '').length <= 15) tel = '+' + all.replace(/^00/, '');
    if (!tel) { err.push(T('ePhone')); bad.push('tel'); }
    var L = iller();
    if (!d.il || !L[d.il]) { err.push(T('eCity')); bad.push('il'); }
    if (!d.ilce || !L[d.il] || L[d.il].indexOf(d.ilce) < 0) { err.push(T('eDistrict')); bad.push('ilce'); }
    if (!d.adres || d.adres.trim().length < 10 || !/\p{L}/u.test(d.adres)) { err.push(T('eAddr')); bad.push('adres'); }
    Array.prototype.forEach.call(document.querySelectorAll('.bbk-f [name]'), function (el) {
      if (bad.indexOf(el.name) > -1) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    });
    if (bad.length) { var first = document.querySelector('.bbk-f [name="' + bad[0] + '"]'); if (first) first.focus(); }
    var msg = err.length ? T('eWrap')(err.join(', ')) : '';
    if (!msg && !d.onay) msg = T('eLegal');
    return { ok: !msg, msg: msg, tel: tel };
  }

  function buildMessage(no, t, d, tel) {
    var lines = items.map(function (i) {
      var p = CFG.products[i.id];
      return '• ' + pname(p) + (i.variant ? ' (' + vname(i.variant) + ')' : '') + ' x' + i.qty + ' — ' + money(priceOf(p, i.variant) * i.qty);
    });
    return [
      T('mHello'),
      '',
      T('mNo') + no,
      '',
      lines.join('\n'),
      '',
      T('mSub') + money(t.sub),
      t.deals.length ? t.deals.map(function (d) { return T('mDeal') + ' (' + dlabel(d.d) + ', ' + pname(d.p) + '): -' + money(d.amount); }).join('\n') : null,
      T('mShip') + (t.ship ? money(t.ship) : T('free')),
      T('mTotal') + money(t.total),
      '',
      T('mName') + d.ad.trim(),
      T('mPhone') + tel,
      T('mAddr') + d.adres.trim() + ', ' + d.ilce.trim() + ' / ' + d.il.trim(),
      d.not && d.not.trim() ? T('mNote') + d.not.trim() : '',
      '',
      T('mBye')
    ].filter(function (l) { return l !== null; }).filter(function (l, idx, arr) { return !(l === '' && arr[idx - 1] === ''); }).join('\n');
  }

  function submit() {
    var form = $('form', bd); if (!form) return;
    // tarayıcının otomatik doldurduğu alanları da yakala
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) draft[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
    var r = validate(), errEl = $('.bbk-err', bd);
    if (!r.ok) { errEl.textContent = r.msg; return; }
    var no = orderNo(), t = totals(), msg = buildMessage(no, t, draft, r.tel);
    var url = 'https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent(msg);

    // Sipariş maili (FormSubmit → info@basbaya.com). Sonucu döner: gitti mi?
    var sendMail = function () {
      if (!CFG.sendEmail || !window.fetch) return Promise.resolve(false);
      var payload = {
        _subject: 'Yeni site siparişi ' + no + ' — ' + money(t.total, 'tr') + (lang() === 'en' ? ' (İngilizce sayfa)' : ''),
        _template: 'table', _captcha: 'false',
        'Sipariş No': no, 'Ad Soyad': draft.ad, 'Telefon': r.tel,
        'Adres': draft.adres + ', ' + draft.ilce + ' / ' + draft.il,
        'Ürünler': items.map(function (i) { var p = CFG.products[i.id]; return p.name + (i.variant ? ' (' + i.variant + ')' : '') + ' x' + i.qty; }).join(' | '),
        'Ara toplam': money(t.sub, 'tr'), 'Kampanya indirimi': t.disc ? '-' + money(t.disc, 'tr') : '-', 'Kargo': t.ship ? money(t.ship, 'tr') : 'Ücretsiz', 'Toplam': money(t.total, 'tr'),
        'Not': draft.not || '-'
      };
      return fetch('https://formsubmit.co/ajax/' + encodeURIComponent(CFG.email), {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload)
      }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return res.ok && String(j.success) === 'true'; }); })
        .catch(function () { return false; });
    };

    var finish = function (sent) {
      lastOrder = { no: no, url: url, msg: msg, sent: sent, tel: r.tel };
      items = []; save();
      draft = { ad: draft.ad, tel: draft.tel, il: draft.il, ilce: draft.ilce, adres: draft.adres };
      step = 'done'; render();
    };
    if (CFG.orderApi) {
      var btn = ft.querySelector('[data-act=submit]'); if (btn) { btn.disabled = true; btn.textContent = T('sending'); }
      var body = { no: no, lang: lang(), website: draft.website || '', name: draft.ad, phone: r.tel, city: draft.il, district: draft.ilce,
                   address: draft.adres, note: draft.not || '', items: items.map(function (i) { return { id: i.id, variant: i.variant, qty: i.qty }; }) };
      if (CFG.orderApi === 'demo') { setTimeout(function () { finish(true); }, 700); return; }
      // WhatsApp'a yönlendirme yok. Telegram + mail; Telegram olmazsa mail yeter; ikisi de olmazsa müşteri tekrar dener.
      var fail = function () {
        if (btn) { btn.disabled = false; btn.textContent = T('place'); }
        var er = $('.bbk-err', bd); if (er) er.textContent = T('failed');
      };
      var viaMailOnly = function () { sendMail().then(function (ok) { if (ok) finish(true); else fail(); }); };
      fetch(CFG.orderApi, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) {
          if (res.ok && j.ok) { sendMail(); finish(true); } else viaMailOnly();
        }); })
        .catch(viaMailOnly);
      return;
    }
    sendMail(); finish(false);
  }

  function renderDone() {
    var o = lastOrder;
    if (o.sent) {   // Sipariş Telegram'a ulaştı: müşterinin WhatsApp açmasına gerek yok
      $('#bbk-title', root).textContent = T('sentT');
      bd.innerHTML = '<div class="bbk-ok"><div class="bbk-okic" aria-hidden="true">✓</div><b style="font-size:18px">' + T('sentT') + '</b>' +
        '<p class="bbk-hint" style="font-size:14px">' + T('sent') + '</p>' +
        '<div class="no">' + esc(o.no) + '</div>' +
        '<p class="bbk-hint">' + esc(T('sentTo')(o.tel)) + '</p>' +
        '<details class="bbk-sum"><summary>' + T('summary') + '</summary><div class="bbk-pre">' + esc(o.msg) + '</div></details></div>';
      ft.innerHTML = '<button class="bbk-btn" type="button" data-act="close">' + T('close') + '</button>';
      return;
    }
    $('#bbk-title', root).textContent = T('ready');
    bd.innerHTML = '<div class="bbk-ok"><b style="font-size:17px">' + T('last') + '</b>' +
      '<p class="bbk-hint">' + T('lastHint') + '</p>' +
      '<div class="no">' + esc(o.no) + '</div>' +
      '<div class="bbk-pre">' + esc(o.msg) + '</div></div>';
    ft.innerHTML = '<a class="bbk-btn wa" href="' + esc(o.url) + '" target="_blank" rel="noopener">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2Z"/></svg>' +
      T('wa') + '</a>' +
      '<p class="bbk-hint" style="text-align:center;margin-top:10px">' + T('waFail') + '</p>' +
      '<button class="bbk-btn ghost" type="button" data-act="close">' + T('close') + '</button>';
  }

  /* ---------- ÜST MENÜDE "SEPETİM" ---------- */
  function navBtn(kind) {
    var n = totals().count;
    return '<button type="button" class="bbk-nav ' + kind + '" aria-label="' + T('cart') + ', ' + n + T('items') + '">' + CART_SVG +
      '<span class="bbk-tx">' + T('cart') + '</span><span class="bbk-nb"' + (n ? '' : ' hidden') + '>' + n + '</span></button>';
  }
  function mountNav() {
    var nav = document.querySelector(CFG.navSelector || '#app nav');
    if (!nav) { if (root) root.classList.remove('hasnav'); return; }
    var links = null, kids = nav.children;
    for (var i = 0; i < kids.length; i++) if (kids[i].tagName === 'DIV') links = kids[i];
    // Masaüstü: menünün en sağına (Trendyol butonunun yanına)
    if (links && !links.querySelector(':scope > .bbk-nav.d')) links.insertAdjacentHTML('beforeend', navBtn('d'));
    // Mobil: logo ile menü (hamburger) butonu arasına
    if (!nav.querySelector(':scope > .bbk-nav.m')) {
      var burger = nav.querySelector(':scope > button');
      if (burger) burger.insertAdjacentHTML('beforebegin', navBtn('m')); else nav.insertAdjacentHTML('beforeend', navBtn('m'));
    }
    if (root) root.classList.add('hasnav');
  }

  /* ---------- İL / İLÇE (81 il, 973 ilçe) ---------- */
  var IL_DATA = 'Adana:Aladağ,Ceyhan,Çukurova,Feke,İmamoğlu,Karaisalı,Karataş,Kozan,Pozantı,Saimbeyli,Sarıçam,Seyhan,Tufanbeyli,Yumurtalık,Yüreğir|Adıyaman:Besni,Çelikhan,Gerger,Gölbaşı,Kahta,Merkez,Samsat,Sincik,Tut|Afyonkarahisar:Başmakçı,Bayat,Bolvadin,Çay,Çobanlar,Dazkırı,Dinar,Emirdağ,Evciler,Hocalar,İhsaniye,İscehisar,Kızılören,Merkez,Sandıklı,Sinanpaşa,Sultandağı,Şuhut|Ağrı:Diyadin,Doğubayazıt,Eleşkirt,Hamur,Merkez,Patnos,Taşlıçay,Tutak|Aksaray:Ağaçören,Eskil,Gülağaç,Güzelyurt,Merkez,Ortaköy,Sarıyahşi,Sultanhanı|Amasya:Göynücek,Gümüşhacıköy,Hamamözü,Merkez,Merzifon,Suluova,Taşova|Ankara:Akyurt,Altındağ,Ayaş,Bala,Beypazarı,Çamlıdere,Çankaya,Çubuk,Elmadağ,Etimesgut,Evren,Gölbaşı,Güdül,Haymana,Kahramankazan,Kalecik,Keçiören,Kızılcahamam,Mamak,Nallıhan,Polatlı,Pursaklar,Sincan,Şereflikoçhisar,Yenimahalle|Antalya:Akseki,Aksu,Alanya,Demre,Döşemealtı,Elmalı,Finike,Gazipaşa,Gündoğmuş,İbradı,Kaş,Kemer,Kepez,Konyaaltı,Korkuteli,Kumluca,Manavgat,Muratpaşa,Serik|Ardahan:Çıldır,Damal,Göle,Hanak,Merkez,Posof|Artvin:Ardanuç,Arhavi,Borçka,Hopa,Kemalpaşa,Merkez,Murgul,Şavşat,Yusufeli|Aydın:Bozdoğan,Buharkent,Çine,Didim,Efeler,Germencik,İncirliova,Karacasu,Karpuzlu,Koçarlı,Köşk,Kuşadası,Kuyucak,Nazilli,Söke,Sultanhisar,Yenipazar|Balıkesir:Altıeylül,Ayvalık,Balya,Bandırma,Bigadiç,Burhaniye,Dursunbey,Edremit,Erdek,Gömeç,Gönen,Havran,İvrindi,Karesi,Kepsut,Manyas,Marmara,Savaştepe,Sındırgı,Susurluk|Bartın:Amasra,Kurucaşile,Merkez,Ulus|Batman:Beşiri,Gercüş,Hasankeyf,Kozluk,Merkez,Sason|Bayburt:Aydıntepe,Demirözü,Merkez|Bilecik:Bozüyük,Gölpazarı,İnhisar,Merkez,Osmaneli,Pazaryeri,Söğüt,Yenipazar|Bingöl:Adaklı,Genç,Karlıova,Kiğı,Merkez,Solhan,Yayladere,Yedisu|Bitlis:Adilcevaz,Ahlat,Güroymak,Hizan,Merkez,Mutki,Tatvan|Bolu:Dörtdivan,Gerede,Göynük,Kıbrıscık,Mengen,Merkez,Mudurnu,Seben,Yeniçağa|Burdur:Ağlasun,Altınyayla,Bucak,Çavdır,Çeltikçi,Gölhisar,Karamanlı,Kemer,Merkez,Tefenni,Yeşilova|Bursa:Büyükorhan,Gemlik,Gürsu,Harmancık,İnegöl,İznik,Karacabey,Keles,Kestel,Mudanya,Mustafakemalpaşa,Nilüfer,Orhaneli,Orhangazi,Osmangazi,Yenişehir,Yıldırım|Çanakkale:Ayvacık,Bayramiç,Biga,Bozcaada,Çan,Eceabat,Ezine,Gelibolu,Gökçeada,Lapseki,Merkez,Yenice|Çankırı:Atkaracalar,Bayramören,Çerkeş,Eldivan,Ilgaz,Kızılırmak,Korgun,Kurşunlu,Merkez,Orta,Şabanözü,Yapraklı|Çorum:Alaca,Bayat,Boğazkale,Dodurga,İskilip,Kargı,Laçin,Mecitözü,Merkez,Oğuzlar,Ortaköy,Osmancık,Sungurlu,Uğurludağ|Denizli:Acıpayam,Babadağ,Baklan,Bekilli,Beyağaç,Bozkurt,Buldan,Çal,Çameli,Çardak,Çivril,Güney,Honaz,Kale,Merkezefendi,Pamukkale,Sarayköy,Serinhisar,Tavas|Diyarbakır:Bağlar,Bismil,Çermik,Çınar,Çüngüş,Dicle,Eğil,Ergani,Hani,Hazro,Kayapınar,Kocaköy,Kulp,Lice,Silvan,Sur,Yenişehir|Düzce:Akçakoca,Cumayeri,Çilimli,Gölyaka,Gümüşova,Kaynaşlı,Merkez,Yığılca|Edirne:Enez,Havsa,İpsala,Keşan,Lalapaşa,Meriç,Merkez,Süloğlu,Uzunköprü|Elazığ:Ağın,Alacakaya,Arıcak,Baskil,Karakoçan,Keban,Kovancılar,Maden,Merkez,Palu,Sivrice|Erzincan:Çayırlı,İliç,Kemah,Kemaliye,Merkez,Otlukbeli,Refahiye,Tercan,Üzümlü|Erzurum:Aşkale,Aziziye,Çat,Hınıs,Horasan,İspir,Karaçoban,Karayazı,Köprüköy,Narman,Oltu,Olur,Palandöken,Pasinler,Pazaryolu,Şenkaya,Tekman,Tortum,Uzundere,Yakutiye|Eskişehir:Alpu,Beylikova,Çifteler,Günyüzü,Han,İnönü,Mahmudiye,Mihalgazi,Mihalıççık,Odunpazarı,Sarıcakaya,Seyitgazi,Sivrihisar,Tepebaşı|Gaziantep:Araban,İslahiye,Karkamış,Nizip,Nurdağı,Oğuzeli,Şahinbey,Şehitkamil,Yavuzeli|Giresun:Alucra,Bulancak,Çamoluk,Çanakçı,Dereli,Doğankent,Espiye,Eynesil,Görele,Güce,Keşap,Merkez,Piraziz,Şebinkarahisar,Tirebolu,Yağlıdere|Gümüşhane:Kelkit,Köse,Kürtün,Merkez,Şiran,Torul|Hakkari:Çukurca,Derecik,Merkez,Şemdinli,Yüksekova|Hatay:Altınözü,Antakya,Arsuz,Belen,Defne,Dörtyol,Erzin,Hassa,İskenderun,Kırıkhan,Kumlu,Payas,Reyhanlı,Samandağ,Yayladağı|Iğdır:Aralık,Karakoyunlu,Merkez,Tuzluca|Isparta:Aksu,Atabey,Eğirdir,Gelendost,Gönen,Keçiborlu,Merkez,Senirkent,Sütçüler,Şarkikaraağaç,Uluborlu,Yalvaç,Yenişarbademli|İstanbul:Adalar,Arnavutköy,Ataşehir,Avcılar,Bağcılar,Bahçelievler,Bakırköy,Başakşehir,Bayrampaşa,Beşiktaş,Beykoz,Beylikdüzü,Beyoğlu,Büyükçekmece,Çatalca,Çekmeköy,Esenler,Esenyurt,Eyüpsultan,Fatih,Gaziosmanpaşa,Güngören,Kadıköy,Kağıthane,Kartal,Küçükçekmece,Maltepe,Pendik,Sancaktepe,Sarıyer,Silivri,Sultanbeyli,Sultangazi,Şile,Şişli,Tuzla,Ümraniye,Üsküdar,Zeytinburnu|İzmir:Aliağa,Balçova,Bayındır,Bayraklı,Bergama,Beydağ,Bornova,Buca,Çeşme,Çiğli,Dikili,Foça,Gaziemir,Güzelbahçe,Karabağlar,Karaburun,Karşıyaka,Kemalpaşa,Kınık,Kiraz,Konak,Menderes,Menemen,Narlıdere,Ödemiş,Seferihisar,Selçuk,Tire,Torbalı,Urla|Kahramanmaraş:Afşin,Andırın,Çağlayancerit,Dulkadiroğlu,Ekinözü,Elbistan,Göksun,Nurhak,Onikişubat,Pazarcık,Türkoğlu|Karabük:Eflani,Eskipazar,Merkez,Ovacık,Safranbolu,Yenice|Karaman:Ayrancı,Başyayla,Ermenek,Kazımkarabekir,Merkez,Sarıveliler|Kars:Akyaka,Arpaçay,Digor,Kağızman,Merkez,Sarıkamış,Selim,Susuz|Kastamonu:Abana,Ağlı,Araç,Azdavay,Bozkurt,Cide,Çatalzeytin,Daday,Devrekani,Doğanyurt,Hanönü,İhsangazi,İnebolu,Küre,Merkez,Pınarbaşı,Seydiler,Şenpazar,Taşköprü,Tosya|Kayseri:Akkışla,Bünyan,Develi,Felahiye,Hacılar,İncesu,Kocasinan,Melikgazi,Özvatan,Pınarbaşı,Sarıoğlan,Sarız,Talas,Tomarza,Yahyalı,Yeşilhisar|Kilis:Elbeyli,Merkez,Musabeyli,Polateli|Kırıkkale:Bahşılı,Balışeyh,Çelebi,Delice,Karakeçili,Keskin,Merkez,Sulakyurt,Yahşihan|Kırklareli:Babaeski,Demirköy,Kofçaz,Lüleburgaz,Merkez,Pehlivanköy,Pınarhisar,Vize|Kırşehir:Akçakent,Akpınar,Boztepe,Çiçekdağı,Kaman,Merkez,Mucur|Kocaeli:Başiskele,Çayırova,Darıca,Derince,Dilovası,Gebze,Gölcük,İzmit,Kandıra,Karamürsel,Kartepe,Körfez|Konya:Ahırlı,Akören,Akşehir,Altınekin,Beyşehir,Bozkır,Cihanbeyli,Çeltik,Çumra,Derbent,Derebucak,Doğanhisar,Emirgazi,Ereğli,Güneysınır,Hadim,Halkapınar,Hüyük,Ilgın,Kadınhanı,Karapınar,Karatay,Kulu,Meram,Sarayönü,Selçuklu,Seydişehir,Taşkent,Tuzlukçu,Yalıhüyük,Yunak|Kütahya:Altıntaş,Aslanapa,Çavdarhisar,Domaniç,Dumlupınar,Emet,Gediz,Hisarcık,Merkez,Pazarlar,Simav,Şaphane,Tavşanlı|Malatya:Akçadağ,Arapgir,Arguvan,Battalgazi,Darende,Doğanşehir,Doğanyol,Hekimhan,Kale,Kuluncak,Pütürge,Yazıhan,Yeşilyurt|Manisa:Ahmetli,Akhisar,Alaşehir,Demirci,Gölmarmara,Gördes,Kırkağaç,Köprübaşı,Kula,Salihli,Sarıgöl,Saruhanlı,Selendi,Soma,Şehzadeler,Turgutlu,Yunusemre|Mardin:Artuklu,Dargeçit,Derik,Kızıltepe,Mazıdağı,Midyat,Nusaybin,Ömerli,Savur,Yeşilli|Mersin:Akdeniz,Anamur,Aydıncık,Bozyazı,Çamlıyayla,Erdemli,Gülnar,Mezitli,Mut,Silifke,Tarsus,Toroslar,Yenişehir|Muğla:Bodrum,Dalaman,Datça,Fethiye,Kavaklıdere,Köyceğiz,Marmaris,Menteşe,Milas,Ortaca,Seydikemer,Ula,Yatağan|Muş:Bulanık,Hasköy,Korkut,Malazgirt,Merkez,Varto|Nevşehir:Acıgöl,Avanos,Derinkuyu,Gülşehir,Hacıbektaş,Kozaklı,Merkez,Ürgüp|Niğde:Altunhisar,Bor,Çamardı,Çiftlik,Merkez,Ulukışla|Ordu:Akkuş,Altınordu,Aybastı,Çamaş,Çatalpınar,Çaybaşı,Fatsa,Gölköy,Gülyalı,Gürgentepe,İkizce,Kabadüz,Kabataş,Korgan,Kumru,Mesudiye,Perşembe,Ulubey,Ünye|Osmaniye:Bahçe,Düziçi,Hasanbeyli,Kadirli,Merkez,Sumbas,Toprakkale|Rize:Ardeşen,Çamlıhemşin,Çayeli,Derepazarı,Fındıklı,Güneysu,Hemşin,İkizdere,İyidere,Kalkandere,Merkez,Pazar|Sakarya:Adapazarı,Akyazı,Arifiye,Erenler,Ferizli,Geyve,Hendek,Karapürçek,Karasu,Kaynarca,Kocaali,Pamukova,Sapanca,Serdivan,Söğütlü,Taraklı|Samsun:Alaçam,Asarcık,Atakum,Ayvacık,Bafra,Canik,Çarşamba,Havza,İlkadım,Kavak,Ladik,Ondokuzmayıs,Salıpazarı,Tekkeköy,Terme,Vezirköprü,Yakakent|Siirt:Baykan,Eruh,Kurtalan,Merkez,Pervari,Şirvan,Tillo|Sinop:Ayancık,Boyabat,Dikmen,Durağan,Erfelek,Gerze,Merkez,Saraydüzü,Türkeli|Sivas:Akıncılar,Altınyayla,Divriği,Doğanşar,Gemerek,Gölova,Gürün,Hafik,İmranlı,Kangal,Koyulhisar,Merkez,Suşehri,Şarkışla,Ulaş,Yıldızeli,Zara|Şanlıurfa:Akçakale,Birecik,Bozova,Ceylanpınar,Eyyübiye,Halfeti,Haliliye,Harran,Hilvan,Karaköprü,Siverek,Suruç,Viranşehir|Şırnak:Beytüşşebap,Cizre,Güçlükonak,İdil,Merkez,Silopi,Uludere|Tekirdağ:Çerkezköy,Çorlu,Ergene,Hayrabolu,Kapaklı,Malkara,Marmaraereğlisi,Muratlı,Saray,Süleymanpaşa,Şarköy|Tokat:Almus,Artova,Başçiftlik,Erbaa,Merkez,Niksar,Pazar,Reşadiye,Sulusaray,Turhal,Yeşilyurt,Zile|Trabzon:Akçaabat,Araklı,Arsin,Beşikdüzü,Çarşıbaşı,Çaykara,Dernekpazarı,Düzköy,Hayrat,Köprübaşı,Maçka,Of,Ortahisar,Sürmene,Şalpazarı,Tonya,Vakfıkebir,Yomra|Tunceli:Çemişgezek,Hozat,Mazgirt,Merkez,Nazımiye,Ovacık,Pertek,Pülümür|Uşak:Banaz,Eşme,Karahallı,Merkez,Sivaslı,Ulubey|Van:Bahçesaray,Başkale,Çaldıran,Çatak,Edremit,Erciş,Gevaş,Gürpınar,İpekyolu,Muradiye,Özalp,Saray,Tuşba|Yalova:Altınova,Armutlu,Çiftlikköy,Çınarcık,Merkez,Termal|Yozgat:Akdağmadeni,Aydıncık,Boğazlıyan,Çandır,Çayıralan,Çekerek,Kadışehri,Merkez,Saraykent,Sarıkaya,Sorgun,Şefaatli,Yenifakılı,Yerköy|Zonguldak:Alaplı,Çaycuma,Devrek,Ereğli,Gökçebey,Kilimli,Kozlu,Merkez';
  var ILLER = null;
  function iller() {
    if (ILLER) return ILLER;
    ILLER = {};
    IL_DATA.split('|').forEach(function (r) { var i = r.indexOf(':'); ILLER[r.slice(0, i)] = r.slice(i + 1).split(','); });
    return ILLER;
  }
  var trSort = (function () { try { var c = new Intl.Collator('tr'); return function (a, b) { return c.compare(a, b); }; } catch (e) { return undefined; } })();
  function opts(list, sel, ph) {
    return '<option value="">' + esc(ph) + '</option>' + list.map(function (x) { return '<option' + (x === sel ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('');
  }

  /* ---------- ALAN BİÇİMLENDİRME ---------- */
  // Ad soyad: sadece harf, boşluk, kesme ve tire; çift boşluk yok
  function cleanName(v) { return v.replace(/[^\p{L}\s'’.-]/gu, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '').slice(0, 60); }
  function nameOk(v) {
    var w = v.trim().split(/\s+/).filter(function (x) { return (x.match(/\p{L}/gu) || []).length >= 2; });
    return w.length >= 2 && v.trim().length <= 60;
  }
  // Telefon: TR cep → 0532 111 22 33 (11 hane); İngilizce sayfada + ile yabancı numara (en çok 15 hane)
  function fmtPhone(v, prevDigits, deleting) {
    var plus = /^\s*(\+|00)/.test(v), d = v.replace(/\D/g, '');
    if (/^\s*00/.test(v)) d = d.slice(2);
    if (plus) {
      if (d === '' || d === '9') return { val: '+' + d, digits: '+' + d };           // "+9" yazılırken bekle
      if (!/^90/.test(d) && lang() === 'en') {                                      // yabancı numara (sadece İngilizce sayfa)
        d = d.slice(0, 15); if (deleting && '+' + d === prevDigits) d = d.slice(0, -1);
        return { val: '+' + d, digits: '+' + d };
      }
      if (/^90/.test(d)) d = d.slice(2);                                            // +90 → Türkiye numarası
    } else if (/^90\d{10}$/.test(d)) d = d.slice(2);                                // 905xx… yapıştırıldıysa
    if (d && d.charAt(0) !== '0') d = '0' + d;
    if (/^090/.test(d)) d = '0' + d.slice(3);                // "90532…" + işaretsiz yazıldıysa
    d = d.slice(0, 11);
    if (deleting && d === prevDigits) d = d.slice(0, -1);   // boşluğu silmeye çalışınca bir rakam sil
    var out = d.slice(0, 4);
    if (d.length > 4) out += ' ' + d.slice(4, 7);
    if (d.length > 7) out += ' ' + d.slice(7, 9);
    if (d.length > 9) out += ' ' + d.slice(9, 11);
    return { val: out, digits: d };
  }

  /* ---------- ADET KUTUSU (kart ve 360 bölümü) ---------- */
  var SVG_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  var SVG_MINUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
  var SVG_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  // data-variant varsa o rengin satırı, yoksa ürünün tüm satırları
  function stepLines(st) {
    var id = st.getAttribute('data-id'), v = st.getAttribute('data-variant');
    return items.filter(function (i) { return i.id === id && (v == null || i.variant === v); });
  }
  function renderSteps() {
    Array.prototype.forEach.call(document.querySelectorAll('.bbk-step'), function (st) {
      var p = CFG.products[st.getAttribute('data-id')]; if (!p) return;
      var q = stepLines(st).reduce(function (s, i) { return s + i.qty; }, 0);
      var key = lang() + (q ? 'q' + q : 'add');
      if (st.getAttribute('data-state') === key) return;
      st.setAttribute('data-state', key);
      st.innerHTML = q
        ? '<span class="bbk-stp"><span role="button" tabindex="0" data-bbk-act="dec" aria-label="' + (q === 1 ? T('remove1') : T('dec')) + '">' + (q === 1 ? SVG_TRASH : SVG_MINUS) + '</span>' +
          '<b aria-live="polite">' + T('pcs')(q) + '</b>' +
          '<span role="button" tabindex="0" data-bbk-act="inc" aria-label="' + T('inc') + '">' + SVG_PLUS + '</span></span>'
        : '<span class="bbk-addbtn" role="button" tabindex="0" data-bbk-act="add" aria-label="' + esc(pname(p)) + ': ' + T('add') + '">' + T('add') + '</span>';
    });
  }
  function stepAct(b) {
    var st = b.closest('.bbk-step'), id = st.getAttribute('data-id'), v = st.getAttribute('data-variant');
    var act = b.getAttribute('data-bbk-act'), lines = stepLines(st), last = lines[lines.length - 1];
    var hadFocus = document.activeElement === b;
    if (act === 'add' || act === 'inc') {
      var ok = add(id, v != null ? v : (last ? last.variant : undefined), 1);
      if (ok && act === 'add') { step = 'cart'; open(); }   // "Sepete ekle" → sağdaki sepet paneli açılır
    }
    else if (act === 'dec' && last) setQty(lineKey(last.id, last.variant), last.qty - 1);
    if (hadFocus && act !== 'add') { var f = st.querySelector('[data-bbk-act="' + (act === 'dec' ? 'dec' : 'inc') + '"]') || st.querySelector('[data-bbk-act]'); if (f) f.focus(); }
  }

  /* ---------- TRENDYOL KARTLARINA BUTON ---------- */
  function matchId(href) {
    for (var k in CFG.products) { var m = CFG.products[k].match; if (m && href.indexOf(m) > -1) return k; }
    return null;
  }
  function enhance() {
    mountNav();
    var links = document.querySelectorAll('a[href*="trendyol.com"], a[data-bbk-href*="trendyol.com"]');
    Array.prototype.forEach.call(links, function (a) {
      var id = matchId(a.getAttribute('href') || a.getAttribute('data-bbk-href') || '');
      var cur = null, kids = a.children;
      for (var i = 0; i < kids.length; i++) if (kids[i].className === 'bbk-buy') cur = kids[i];
      var ok = id && CFG.products[id].price != null && a.querySelector('img') &&
               a.parentElement && getComputedStyle(a.parentElement).display === 'grid';
      if (cur && ok && cur.getAttribute('data-id') === id && cur.getAttribute('data-lang') === lang()) return;   // zaten doğru
      if (cur) a.removeChild(cur);                                    // filtre değişti, kart başka ürün oldu
      if (!ok) return;
      var p = CFG.products[id], el = document.createElement('span');
      el.className = 'bbk-buy'; el.setAttribute('data-id', id);
      el.setAttribute('data-lang', lang());
      var cv = p.cardVariant && p.variants && p.variants.indexOf(p.cardVariant) > -1 ? p.cardVariant : null;
      el.innerHTML = '<span class="bbk-price">' + esc(money(priceOf(p, cv))) + (p.deal ? ' <span class="bbk-deal">' + esc(dlabel(p.deal)) + '</span>' : '') + '</span>' +
        '<span class="bbk-step" data-id="' + esc(id) + '"' + (cv ? ' data-variant="' + esc(cv) + '"' : '') + '></span>';
      a.appendChild(el);
    });
    renderSteps();
  }

  /* ---------- DIŞA AÇIK API ---------- */
  window.BBCart = {
    add: add, open: function () { if (root) open(); }, close: function () { if (root) close(); },
    clear: function () { items = []; save(); },
    items: function () { return JSON.parse(JSON.stringify(items)); },
    totals: totals, config: CFG, priceOf: priceOf, money: function (n) { return money(n); }, vname: vname, toast: toast, flash: flash, refresh: function () { renderSteps(); }, _buildMessage: buildMessage
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
