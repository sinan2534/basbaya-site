/*!
 * bb-shop.js — Ürünler sayfasında "Tüm ürünler" kataloğu
 * bb-catalog.js (veri) ve bb-cart.js (sepet) ile birlikte çalışır; React build'ine dokunmaz.
 * Bölüm, mevcut #urunler bölümünün hemen altına eklenir. Ürün linki: /basbaya-3d/#urun=<id>
 */
(function () {
  'use strict';
  if (window.BBShop) return;

  var STR = {
    tr: { title: 'Tüm ürünler', sub: function (n) { return 'Atölyemizden çıkan ' + n + ' ürünün hepsi burada. Sitemize özel fiyatlar, 750 TL üzeri kargo bedava.'; },
          all: 'Tümü', search: 'Ürün ara', sort: 'Sırala', sRec: 'Önerilen', sAsc: 'Fiyat: düşükten yükseğe', sDesc: 'Fiyat: yüksekten düşüğe', sNew: 'En yeniler',
          colors: function (n) { return n + ' renk'; }, more: 'Daha fazla göster', none: 'Aramana uygun ürün bulamadık.', clear: 'Filtreyi temizle',
          pick: 'Renk seç', color: 'Renk', ty: 'Trendyol’da yorumları gör', tyPrice: 'Trendyol’da', close: 'Kapat', prev: 'Önceki görsel', next: 'Sonraki görsel',
          last: function (n) { return 'Son ' + n + ' adet'; }, ship: 'Türkiye geneli kargo · 750 TL üzeri ücretsiz', made: 'Basbaya atölyesinde 3D baskıyla üretilir.',
          count: function (n) { return n + ' ürün'; }, view: 'İncele', photo: function (i, n) { return 'Görsel ' + i + ' / ' + n; } },
    en: { title: 'All products', sub: function (n) { return 'All ' + n + ' products from our workshop, in one place. Website prices, free shipping over 750 TL.'; },
          all: 'All', search: 'Search products', sort: 'Sort', sRec: 'Recommended', sAsc: 'Price: low to high', sDesc: 'Price: high to low', sNew: 'Newest',
          colors: function (n) { return n + ' colours'; }, more: 'Show more', none: 'No products match your search.', clear: 'Clear filters',
          pick: 'Choose colour', color: 'Colour', ty: 'See reviews on Trendyol', tyPrice: 'On Trendyol', close: 'Close', prev: 'Previous image', next: 'Next image',
          last: function (n) { return 'Only ' + n + ' left'; }, ship: 'Shipping across Türkiye · free over 750 TL', made: 'Made with 3D printing in the Basbaya workshop.',
          count: function (n) { return n + (n === 1 ? ' product' : ' products'); }, view: 'View', photo: function (i, n) { return 'Image ' + i + ' of ' + n; } }
  };
  function lang() { return /^en/i.test(document.documentElement.lang || '') ? 'en' : 'tr'; }
  function T(k) { return STR[lang()][k]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fold(s) { return String(s || '').toLocaleLowerCase('tr').replace(/[çğıöşü]/g, function (c) { return { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' }[c]; }).replace(/[^a-z0-9]+/g, ' ').trim(); }

  var PAGE = 24, state = { cat: 'all', q: '', sort: 'rec', shown: PAGE }, root, modal, lastFocus;
  var SWATCH = { 'Siyah': '#1d1d1f', 'Beyaz': '#f7f7f5', 'Lacivert': '#1f2f5c', 'Turuncu': '#f27a1a', 'Yeşil': '#4f8a4b', 'Mor': '#7b4fa8', 'Kahverengi': '#7a5233',
    'Gri': '#8e939b', 'Haki': '#6b7a4a', 'Bej': '#d9c7a8', 'Pembe': '#ef9fbf', 'Krem': '#efe4cf', 'Kırmızı': '#d23a3a', 'Sarı': '#f2c94c', 'Mavi': '#3d7bd9',
    'Turkuaz': '#2bb3b1', 'Antrasit': '#3b3f45', 'Kobalt Mavi': '#1f4fd1' };
  function swatch(v) {
    if (SWATCH[v]) return SWATCH[v];
    var parts = String(v).split(/[\/-]/).map(function (x) { return SWATCH[x.trim()]; }).filter(Boolean);
    if (parts.length > 1) return 'linear-gradient(135deg,' + parts[0] + ' 50%,' + parts[1] + ' 50%)';
    if (parts.length) return parts[0];
    return 'conic-gradient(#f27a1a,#f2c94c,#4f8a4b,#3d7bd9,#7b4fa8,#ef9fbf,#f27a1a)';
  }

  function cart() { return window.BBCart; }
  function CFG() { return cart() && cart().config; }
  function money(n) { return cart().money(n); }
  function priceOf(p, v) { return cart().priceOf(p, v); }
  function pname(p) { return lang() === 'en' && p.en ? p.en : p.name; }
  function vname(v) { return cart().vname(v); }
  function tyPriceOf(p, v) { return p.tvprice && v && p.tvprice[v] != null ? p.tvprice[v] : p.tprice; }
  function imgsOf(p, v) { return (p.vimg && v && p.vimg[v]) || p.imgs || (p.vimg && p.vimg[p.variants[0]]) || []; }
  function cidOf(p, v) { return (p.vcid && v && p.vcid[v]) || p.cid || (p.vcid && p.vcid[p.variants[0]]); }
  function stockOf(p, v) { return p.vstock && v ? p.vstock[v] : p.stock; }
  function url(path, size) { return CFG().imgUrl(path, size); }
  function catName(k) { var c = window.BB_CATALOG.cats[k]; return c ? c[lang()] : k; }
  function minPrice(p) { var m = p.price; if (p.vprice) for (var k in p.vprice) m = Math.min(m, p.vprice[k]); return m; }
  function ids() { return Object.keys(window.BB_CATALOG.products); }
  function prod(id) { return CFG().products[id]; }
  function newest(id) { var p = prod(id), c = cidOf(p); return c ? +c : 0; }

  /* ---------- STİL ---------- */
  var css = '' +
    '.bbs{background:#F4F6FA;border-bottom:1px solid #E1E5EE;color:#0A1433;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '.bbs *{box-sizing:border-box}' +
    '.bbs-in{max-width:1240px;margin:0 auto;padding:88px 32px 96px;display:flex;flex-direction:column;gap:28px}' +
    '.bbs-hd{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:20px}' +
    '.bbs-hd h2{margin:0;font-family:"Space Grotesk",Inter,sans-serif;font-size:clamp(36px,6vw,60px);line-height:1;font-weight:700;letter-spacing:-2px}' +
    '.bbs-hd p{margin:12px 0 0;font-size:17px;line-height:1.6;color:#3B4565;max-width:640px}' +
    '.bbs-tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center}' +
    '.bbs-search{position:relative;flex:1 1 260px;max-width:420px}' +
    '.bbs-search input{width:100%;height:46px;border-radius:999px;border:1px solid #C5CBD8;background:#fff;padding:0 18px 0 44px;font:500 15px Inter,system-ui,sans-serif;color:#0A1433}' +
    '.bbs-search input:focus{outline:3px solid #4C7BF4;outline-offset:1px;border-color:#0A1433}' +
    '.bbs-search svg{position:absolute;left:16px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#5A6380}' +
    '.bbs-sort{height:46px;border-radius:999px;border:1px solid #C5CBD8;background:#fff;padding:0 16px;font:600 14px Inter,system-ui,sans-serif;color:#0A1433;cursor:pointer}' +
    '.bbs-sort:focus-visible{outline:3px solid #4C7BF4;outline-offset:2px}' +
    '.bbs-cats{display:flex;flex-wrap:wrap;gap:8px}' +
    '.bbs-chip{font:600 15px Inter,system-ui,sans-serif;cursor:pointer;padding:11px 18px;border-radius:999px;border:1px solid #C5CBD8;background:#fff;color:#0A1433}' +
    '.bbs-chip small{font-weight:500;color:#5A6380;margin-left:4px}' +
    '.bbs-chip[aria-pressed="true"]{background:#0A1433;border-color:#0A1433;color:#fff}.bbs-chip[aria-pressed="true"] small{color:#C5CBD8}' +
    '.bbs-chip:focus-visible{outline:3px solid #4C7BF4;outline-offset:2px}' +
    '.bbs-count{font-size:14px;color:#5A6380;margin:-8px 0 0}' +
    '.bbs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:24px}' +
    '.bbs-card{display:flex;flex-direction:column;gap:12px;background:#fff;border:1px solid #E1E5EE;border-radius:24px;padding:12px 12px 16px;transition:box-shadow .2s,transform .2s}' +
    '.bbs-card:hover{box-shadow:0 12px 30px rgba(10,20,51,.09);transform:translateY(-2px)}' +
    '.bbs-open{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:12px;border-radius:16px}' +
    '.bbs-open:focus-visible{outline:3px solid #4C7BF4;outline-offset:3px}' +
    '.bbs-ph{position:relative;display:block;border-radius:16px;overflow:hidden;background:#EEF1F6;aspect-ratio:4/5}' +
    '.bbs-ph img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.bbs-tag{position:absolute;top:10px;left:10px;font-size:12px;font-weight:600;padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.92);color:#0A1433}' +
    '.bbs-low{position:absolute;bottom:10px;left:10px;font-size:12px;font-weight:600;padding:5px 10px;border-radius:999px;background:#FFF1E6;color:#B4530C}' +
    '.bbs-nm{font-size:16px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:43px;padding:0 4px}' +
    '.bbs-meta{display:flex;align-items:center;gap:8px;padding:0 4px;min-height:18px}' +
    '.bbs-dots{display:flex;gap:4px}.bbs-dots i{width:14px;height:14px;border-radius:50%;border:1px solid rgba(10,20,51,.18);display:block}' +
    '.bbs-meta small{font-size:13px;color:#5A6380}' +
    '.bbs-pr{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:0 4px}' +
    '.bbs-pr b{font-size:18px}.bbs-pr s{font-size:13px;color:#5A6380}' +
    '.bbs-act{margin-top:auto;padding:0 4px}' +
    '.bbs-pick{display:flex;align-items:center;justify-content:center;height:46px;border-radius:10px;border:1px solid #0A1433;background:#fff;color:#0A1433;font:600 15px Inter,system-ui,sans-serif;cursor:pointer;width:100%}' +
    '.bbs-pick:hover{background:#F4F6FA}.bbs-pick:focus-visible{outline:3px solid #4C7BF4;outline-offset:2px}' +
    '.bbs-morew{display:flex;justify-content:center}' +
    '.bbs-more{height:50px;padding:0 28px;border-radius:999px;border:1px solid #0A1433;background:#fff;color:#0A1433;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}' +
    '.bbs-more:focus-visible{outline:3px solid #4C7BF4;outline-offset:2px}' +
    '.bbs-none{text-align:center;padding:48px 16px;color:#3B4565}.bbs-none button{margin-top:12px}' +
    /* modal */
    '.bbs-md{position:fixed;inset:0;z-index:9990;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(10,20,51,.55);font-family:Inter,system-ui,sans-serif;color:#0A1433}' +
    '.bbs-md[hidden]{display:none}' +
    '.bbs-box{position:relative;background:#fff;border-radius:24px;max-width:980px;width:100%;max-height:calc(100vh - 48px);overflow:auto;display:grid;grid-template-columns:1.05fr 1fr;gap:0}' +
    '.bbs-x{position:absolute;top:12px;right:12px;z-index:2;width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.95);box-shadow:0 2px 10px rgba(10,20,51,.15);cursor:pointer;font-size:22px;line-height:1;color:#0A1433}' +
    '.bbs-x:focus-visible{outline:3px solid #4C7BF4;outline-offset:2px}' +
    '.bbs-gal{padding:16px;display:flex;flex-direction:column;gap:10px;background:#F4F6FA;border-radius:24px 0 0 24px}' +
    '.bbs-main{position:relative;border-radius:16px;overflow:hidden;background:#EEF1F6;aspect-ratio:4/5}' +
    '.bbs-main img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.bbs-arr{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.92);cursor:pointer;font-size:20px;color:#0A1433;box-shadow:0 2px 8px rgba(10,20,51,.15)}' +
    '.bbs-arr.l{left:10px}.bbs-arr.r{right:10px}.bbs-arr:focus-visible{outline:3px solid #4C7BF4}' +
    '.bbs-th{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}' +
    '.bbs-th button{flex:none;width:64px;height:80px;border-radius:10px;overflow:hidden;border:2px solid transparent;padding:0;cursor:pointer;background:#EEF1F6}' +
    '.bbs-th button[aria-current="true"]{border-color:#F27A1A}.bbs-th img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.bbs-th button:focus-visible{outline:3px solid #4C7BF4}' +
    '.bbs-info{padding:32px 28px 28px;display:flex;flex-direction:column;gap:16px}' +
    '.bbs-info h3{margin:0;font-family:"Space Grotesk",Inter,sans-serif;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-.5px;padding-right:36px}' +
    '.bbs-info .bbs-cat{font-size:13px;font-weight:600;color:#5A6380;text-transform:uppercase;letter-spacing:.06em}' +
    '.bbs-bigpr{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.bbs-bigpr b{font-size:28px}.bbs-bigpr s{color:#5A6380;font-size:15px}' +
    '.bbs-vl{font-size:14px;font-weight:600}.bbs-vl span{font-weight:500;color:#3B4565}' +
    '.bbs-sw{display:flex;flex-wrap:wrap;gap:8px}' +
    '.bbs-sw button{display:flex;align-items:center;gap:8px;height:40px;padding:0 14px 0 8px;border-radius:999px;border:1px solid #C5CBD8;background:#fff;cursor:pointer;font:500 14px Inter,system-ui,sans-serif;color:#0A1433}' +
    '.bbs-sw button i{width:22px;height:22px;border-radius:50%;border:1px solid rgba(10,20,51,.18);display:block}' +
    '.bbs-sw button[aria-checked="true"]{border-color:#0A1433;box-shadow:0 0 0 1px #0A1433}' +
    '.bbs-sw button:focus-visible{outline:3px solid #4C7BF4;outline-offset:2px}' +
    '.bbs-buy{max-width:320px}' +
    '.bbs-note{font-size:14px;line-height:1.6;color:#3B4565;margin:0}' +
    '.bbs-ty{font-size:14px;font-weight:600;color:#0A1433}' +
    '.bbs-ty:focus-visible{outline:3px solid #4C7BF4;outline-offset:2px}' +
    '@media (max-width:760px){.bbs-in{padding:64px 18px 72px}.bbs-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}' +
    '.bbs-card{padding:8px 8px 12px;border-radius:18px;gap:10px}.bbs-nm{font-size:14px;min-height:38px}.bbs-pr b{font-size:16px}' +
    '.bbs-md{padding:0;align-items:flex-end}.bbs-box{grid-template-columns:1fr;border-radius:20px 20px 0 0;max-height:92vh}' +
    '.bbs-gal{border-radius:20px 20px 0 0}.bbs-info{padding:20px 18px 28px}.bbs-info h3{font-size:22px}.bbs-buy{max-width:none}}' +
    '@media (prefers-reduced-motion:reduce){.bbs-card{transition:none}.bbs-card:hover{transform:none}}';

  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

  /* ---------- LİSTE ---------- */
  function filtered() {
    var q = fold(state.q), list = ids().filter(function (id) {
      var p = prod(id);
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (!q) return true;
      var hay = fold(p.name + ' ' + p.en + ' ' + (p.variants || []).join(' ') + ' ' + catName(p.cat));
      return q.split(' ').every(function (w) { return hay.indexOf(w) > -1; });
    });
    if (state.sort === 'asc') list.sort(function (a, b) { return minPrice(prod(a)) - minPrice(prod(b)); });
    else if (state.sort === 'desc') list.sort(function (a, b) { return minPrice(prod(b)) - minPrice(prod(a)); });
    else if (state.sort === 'new') list.sort(function (a, b) { return newest(b) - newest(a); });
    return list;
  }

  function card(id) {
    var p = prod(id), v = p.variants ? (p.cardVariant || p.variants[0]) : null, img = imgsOf(p, v)[0];
    var src = img ? url(img, '400/600') : p.img, pr = minPrice(p), many = p.vprice && Object.keys(p.vprice).length;
    var tp = tyPriceOf(p, v), st = stockOf(p, v);
    var dots = p.variants ? '<span class="bbs-dots" aria-hidden="true">' + p.variants.slice(0, 6).map(function (x) { return '<i style="background:' + swatch(x) + '"></i>'; }).join('') + '</span><small>' + esc(T('colors')(p.variants.length)) + '</small>' : '';
    var act = p.variants
      ? '<button type="button" class="bbs-pick" data-bbs-open="' + esc(id) + '">' + esc(T('pick')) + '</button>'
      : '<span class="bbk-step" data-id="' + esc(id) + '"></span>';
    return '<article class="bbs-card">' +
      '<button type="button" class="bbs-open" data-bbs-open="' + esc(id) + '" aria-label="' + esc(pname(p)) + ', ' + esc(T('view')) + '">' +
        '<span class="bbs-ph"><img src="' + esc(src) + '" alt="" loading="lazy" decoding="async" width="400" height="500">' +
        '<span class="bbs-tag">' + esc(catName(p.cat)) + '</span>' +
        (st != null && st > 0 && st <= 3 ? '<span class="bbs-low">' + esc(T('last')(st)) + '</span>' : '') + '</span>' +
        '<span class="bbs-nm">' + esc(pname(p)) + '</span>' +
      '</button>' +
      '<span class="bbs-meta">' + dots + '</span>' +
      '<span class="bbs-pr"><b>' + (many ? (lang() === 'en' ? 'from ' : '') : '') + esc(money(pr)) + (many && lang() === 'tr' ? '<small style="font-weight:500;font-size:13px">’den başlayan</small>' : '') + '</b>' +
        (tp > pr + 0.009 && !many ? '<s>' + esc(T('tyPrice')) + ' ' + esc(money(tp)) + '</s>' : '') + '</span>' +
      '<span class="bbs-act">' + act + '</span>' +
    '</article>';
  }

  function render() {
    if (!root) return;
    var list = filtered(), grid = root.querySelector('.bbs-grid'), cnt = root.querySelector('.bbs-count'), morew = root.querySelector('.bbs-morew');
    cnt.textContent = T('count')(list.length);
    if (!list.length) {
      grid.innerHTML = '<div class="bbs-none" style="grid-column:1/-1"><p>' + esc(T('none')) + '</p><button type="button" class="bbs-more" data-bbs-clear>' + esc(T('clear')) + '</button></div>';
      morew.hidden = true; return;
    }
    grid.innerHTML = list.slice(0, state.shown).map(card).join('');
    morew.hidden = list.length <= state.shown;
    Array.prototype.forEach.call(root.querySelectorAll('.bbs-chip'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === state.cat)); });
    cart().refresh();
  }

  function build() {
    var all = ids(), counts = {};
    all.forEach(function (id) { var c = prod(id).cat; counts[c] = (counts[c] || 0) + 1; });
    var chips = '<button type="button" class="bbs-chip" data-cat="all" aria-pressed="true">' + esc(T('all')) + '<small>' + all.length + '</small></button>' +
      Object.keys(window.BB_CATALOG.cats).filter(function (k) { return counts[k]; }).map(function (k) {
        return '<button type="button" class="bbs-chip" data-cat="' + esc(k) + '" aria-pressed="false">' + esc(catName(k)) + '<small>' + counts[k] + '</small></button>';
      }).join('');
    var el = document.createElement('section');
    el.id = 'tum-urunler'; el.className = 'bbs'; el.setAttribute('aria-labelledby', 'bbs-title'); el.setAttribute('data-lang', lang());
    el.innerHTML = '<div class="bbs-in">' +
      '<div class="bbs-hd"><div><h2 id="bbs-title">' + esc(T('title')) + '</h2><p>' + esc(T('sub')(all.length)) + '</p></div>' +
        '<div class="bbs-tools"><label class="bbs-search"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">' + esc(T('search')) + '</span>' + ICON_SEARCH +
        '<input type="search" placeholder="' + esc(T('search')) + '" autocomplete="off" enterkeyhint="search"></label>' +
        '<select class="bbs-sort" aria-label="' + esc(T('sort')) + '"><option value="rec">' + esc(T('sRec')) + '</option><option value="asc">' + esc(T('sAsc')) + '</option>' +
        '<option value="desc">' + esc(T('sDesc')) + '</option><option value="new">' + esc(T('sNew')) + '</option></select></div></div>' +
      '<div class="bbs-cats" role="group" aria-label="' + esc(lang() === 'en' ? 'Category' : 'Kategori') + '">' + chips + '</div>' +
      '<p class="bbs-count" aria-live="polite"></p>' +
      '<div class="bbs-grid"></div>' +
      '<div class="bbs-morew"><button type="button" class="bbs-more">' + esc(T('more')) + '</button></div>' +
    '</div>';
    el.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : e.target.parentElement;
      var chip = t.closest('.bbs-chip');
      if (chip) { state.cat = chip.getAttribute('data-cat'); state.shown = PAGE; render(); return; }
      if (t.closest('[data-bbs-clear]')) { state.cat = 'all'; state.q = ''; el.querySelector('.bbs-search input').value = ''; state.shown = PAGE; render(); return; }
      if (t.closest('.bbs-more')) { state.shown += PAGE; render(); return; }
      var op = t.closest('[data-bbs-open]');
      if (op) { e.preventDefault(); openModal(op.getAttribute('data-bbs-open'), op); }
    });
    var qt;
    el.querySelector('.bbs-search input').addEventListener('input', function (e) {
      clearTimeout(qt); var v = e.target.value; qt = setTimeout(function () { state.q = v; state.shown = PAGE; render(); }, 150);
    });
    el.querySelector('.bbs-sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
    return el;
  }

  /* ---------- ÜRÜN PENCERESİ ---------- */
  var cur = { id: null, v: null, i: 0 };
  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.className = 'bbs-md'; modal.hidden = true;
    modal.innerHTML = '<div class="bbs-box" role="dialog" aria-modal="true" aria-labelledby="bbs-mt"></div>';
    modal.addEventListener('click', function (e) {
      var t = e.target;
      if (t === modal || t.closest('.bbs-x')) { closeModal(); return; }
      var th = t.closest('.bbs-th button'); if (th) { cur.i = +th.getAttribute('data-i'); paint(); return; }
      var ar = t.closest('.bbs-arr'); if (ar) { step(ar.classList.contains('l') ? -1 : 1); return; }
      var sw = t.closest('.bbs-sw button'); if (sw) { cur.v = sw.getAttribute('data-v'); cur.i = 0; paint(); var b = modal.querySelector('.bbs-sw button[data-v="' + cssEsc(cur.v) + '"]'); if (b) b.focus(); return; }
    });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        var f = [].filter.call(modal.querySelectorAll('button,a[href],select,input,[tabindex="0"]'), function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest('.bbs-gal')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    });
    document.body.appendChild(modal);
    return modal;
  }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/"/g, '\\"'); }
  function step(d) { var n = imgsOf(prod(cur.id), cur.v).length; if (n > 1) { cur.i = (cur.i + d + n) % n; paint(); } }

  function paint() {
    var p = prod(cur.id), v = cur.v, imgs = imgsOf(p, v), n = imgs.length, i = Math.min(cur.i, n - 1);
    var pr = priceOf(p, v), tp = tyPriceOf(p, v), st = stockOf(p, v), cid = cidOf(p, v), box = modal.querySelector('.bbs-box');
    var main = n ? url(imgs[i], '800/1200') : p.img;
    box.innerHTML =
      '<button type="button" class="bbs-x" aria-label="' + esc(T('close')) + '">×</button>' +
      '<div class="bbs-gal"><div class="bbs-main"><img src="' + esc(main) + '" alt="' + esc(pname(p) + (v ? ' – ' + vname(v) : '')) + '">' +
        (n > 1 ? '<button type="button" class="bbs-arr l" aria-label="' + esc(T('prev')) + '">‹</button><button type="button" class="bbs-arr r" aria-label="' + esc(T('next')) + '">›</button>' : '') + '</div>' +
        (n > 1 ? '<div class="bbs-th">' + imgs.map(function (im, k) { return '<button type="button" data-i="' + k + '" aria-label="' + esc(T('photo')(k + 1, n)) + '"' + (k === i ? ' aria-current="true"' : '') + '><img src="' + esc(url(im, '128/192')) + '" alt="" loading="lazy"></button>'; }).join('') + '</div>' : '') +
      '</div>' +
      '<div class="bbs-info"><span class="bbs-cat">' + esc(catName(p.cat)) + '</span>' +
        '<h3 id="bbs-mt">' + esc(pname(p)) + '</h3>' +
        '<div class="bbs-bigpr"><b>' + esc(money(pr)) + '</b>' + (tp > pr + 0.009 ? '<s>' + esc(T('tyPrice')) + ' ' + esc(money(tp)) + '</s>' : '') +
          (p.deal ? ' <span class="bbk-deal">' + esc(lang() === 'en' && p.deal.en ? p.deal.en : p.deal.label) + '</span>' : '') + '</div>' +
        (p.variants ? '<div><div class="bbs-vl">' + esc(T('color')) + ': <span>' + esc(vname(v)) + '</span></div></div>' +
          '<div class="bbs-sw" role="radiogroup" aria-label="' + esc(T('color')) + '">' + p.variants.map(function (x) {
            return '<button type="button" role="radio" data-v="' + esc(x) + '" aria-checked="' + (x === v) + '"' + (x === v ? '' : ' tabindex="-1"') + '><i style="background:' + swatch(x) + '"></i>' + esc(vname(x)) + '</button>';
          }).join('') + '</div>' : '') +
        (st != null && st > 0 && st <= 3 ? '<p class="bbs-note" style="color:#B4530C;font-weight:600">' + esc(T('last')(st)) + '</p>' : '') +
        '<div class="bbs-buy"><span class="bbk-step" data-id="' + esc(cur.id) + '"' + (v ? ' data-variant="' + esc(v) + '"' : '') + '></span></div>' +
        '<p class="bbs-note">' + esc(T('made')) + '<br>' + esc(T('ship')) + '</p>' +
        (cid ? '<a class="bbs-ty" href="https://www.trendyol.com/basbaya/urun-p-' + esc(cid) + '" target="_blank" rel="noopener">' + esc(T('ty')) + ' ↗</a>' : '') +
      '</div>';
    cart().refresh();
    var sw = modal.querySelector('.bbs-sw');
    if (sw) sw.addEventListener('keydown', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) < 0) return;
      e.preventDefault(); var vs = p.variants, k = vs.indexOf(cur.v) + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1);
      cur.v = vs[(k + vs.length) % vs.length]; cur.i = 0; paint();
      var b = modal.querySelector('.bbs-sw button[data-v="' + cssEsc(cur.v) + '"]'); if (b) b.focus();
    });
  }

  function openModal(id, from) {
    var p = prod(id); if (!p) return;
    ensureModal();
    lastFocus = from || document.activeElement;
    cur = { id: id, v: p.variants ? (p.cardVariant || p.variants[0]) : null, i: 0 };
    paint();
    modal.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    var x = modal.querySelector('.bbs-x'); if (x) x.focus();
    try { history.replaceState(null, '', '#urun=' + encodeURIComponent(id)); } catch (e) {}
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.documentElement.style.overflow = '';
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
  }

  /* ---------- SAYFAYA YERLEŞTİRME ---------- */
  function mount() {
    if (!window.BB_CATALOG || !cart() || !cart().priceOf) return;
    var anchor = document.getElementById('urunler');
    if (!anchor || !anchor.parentNode) return;
    if (root && root.getAttribute('data-lang') !== lang()) { root.remove(); root = null; }
    if (root && root.previousElementSibling === anchor) return;   // yerinde
    if (!root) {
      if (!document.getElementById('bbs-css')) { var st = document.createElement('style'); st.id = 'bbs-css'; st.textContent = css; document.head.appendChild(st); }
      root = build();
    }
    anchor.parentNode.insertBefore(root, anchor.nextSibling);
    render();
    var m = /#urun=([^&]+)/.exec(location.hash);
    if (m && prod(decodeURIComponent(m[1])) && (!modal || modal.hidden)) openModal(decodeURIComponent(m[1]));
  }
  function boot() {
    mount();
    var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(mount, 60); }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('hashchange', function () { var m = /#urun=([^&]+)/.exec(location.hash); if (m && prod(decodeURIComponent(m[1]))) openModal(decodeURIComponent(m[1])); });
  }
  window.BBShop = { open: openModal, close: closeModal, refresh: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
