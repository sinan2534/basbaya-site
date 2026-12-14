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

// 81 il / 973 ilçe (sepetteki listeyle aynı) — il ve ilçe bu listeden olmalı
const IL_DATA = 'Adana:Aladağ,Ceyhan,Çukurova,Feke,İmamoğlu,Karaisalı,Karataş,Kozan,Pozantı,Saimbeyli,Sarıçam,Seyhan,Tufanbeyli,Yumurtalık,Yüreğir|Adıyaman:Besni,Çelikhan,Gerger,Gölbaşı,Kahta,Merkez,Samsat,Sincik,Tut|Afyonkarahisar:Başmakçı,Bayat,Bolvadin,Çay,Çobanlar,Dazkırı,Dinar,Emirdağ,Evciler,Hocalar,İhsaniye,İscehisar,Kızılören,Merkez,Sandıklı,Sinanpaşa,Sultandağı,Şuhut|Ağrı:Diyadin,Doğubayazıt,Eleşkirt,Hamur,Merkez,Patnos,Taşlıçay,Tutak|Aksaray:Ağaçören,Eskil,Gülağaç,Güzelyurt,Merkez,Ortaköy,Sarıyahşi,Sultanhanı|Amasya:Göynücek,Gümüşhacıköy,Hamamözü,Merkez,Merzifon,Suluova,Taşova|Ankara:Akyurt,Altındağ,Ayaş,Bala,Beypazarı,Çamlıdere,Çankaya,Çubuk,Elmadağ,Etimesgut,Evren,Gölbaşı,Güdül,Haymana,Kahramankazan,Kalecik,Keçiören,Kızılcahamam,Mamak,Nallıhan,Polatlı,Pursaklar,Sincan,Şereflikoçhisar,Yenimahalle|Antalya:Akseki,Aksu,Alanya,Demre,Döşemealtı,Elmalı,Finike,Gazipaşa,Gündoğmuş,İbradı,Kaş,Kemer,Kepez,Konyaaltı,Korkuteli,Kumluca,Manavgat,Muratpaşa,Serik|Ardahan:Çıldır,Damal,Göle,Hanak,Merkez,Posof|Artvin:Ardanuç,Arhavi,Borçka,Hopa,Kemalpaşa,Merkez,Murgul,Şavşat,Yusufeli|Aydın:Bozdoğan,Buharkent,Çine,Didim,Efeler,Germencik,İncirliova,Karacasu,Karpuzlu,Koçarlı,Köşk,Kuşadası,Kuyucak,Nazilli,Söke,Sultanhisar,Yenipazar|Balıkesir:Altıeylül,Ayvalık,Balya,Bandırma,Bigadiç,Burhaniye,Dursunbey,Edremit,Erdek,Gömeç,Gönen,Havran,İvrindi,Karesi,Kepsut,Manyas,Marmara,Savaştepe,Sındırgı,Susurluk|Bartın:Amasra,Kurucaşile,Merkez,Ulus|Batman:Beşiri,Gercüş,Hasankeyf,Kozluk,Merkez,Sason|Bayburt:Aydıntepe,Demirözü,Merkez|Bilecik:Bozüyük,Gölpazarı,İnhisar,Merkez,Osmaneli,Pazaryeri,Söğüt,Yenipazar|Bingöl:Adaklı,Genç,Karlıova,Kiğı,Merkez,Solhan,Yayladere,Yedisu|Bitlis:Adilcevaz,Ahlat,Güroymak,Hizan,Merkez,Mutki,Tatvan|Bolu:Dörtdivan,Gerede,Göynük,Kıbrıscık,Mengen,Merkez,Mudurnu,Seben,Yeniçağa|Burdur:Ağlasun,Altınyayla,Bucak,Çavdır,Çeltikçi,Gölhisar,Karamanlı,Kemer,Merkez,Tefenni,Yeşilova|Bursa:Büyükorhan,Gemlik,Gürsu,Harmancık,İnegöl,İznik,Karacabey,Keles,Kestel,Mudanya,Mustafakemalpaşa,Nilüfer,Orhaneli,Orhangazi,Osmangazi,Yenişehir,Yıldırım|Çanakkale:Ayvacık,Bayramiç,Biga,Bozcaada,Çan,Eceabat,Ezine,Gelibolu,Gökçeada,Lapseki,Merkez,Yenice|Çankırı:Atkaracalar,Bayramören,Çerkeş,Eldivan,Ilgaz,Kızılırmak,Korgun,Kurşunlu,Merkez,Orta,Şabanözü,Yapraklı|Çorum:Alaca,Bayat,Boğazkale,Dodurga,İskilip,Kargı,Laçin,Mecitözü,Merkez,Oğuzlar,Ortaköy,Osmancık,Sungurlu,Uğurludağ|Denizli:Acıpayam,Babadağ,Baklan,Bekilli,Beyağaç,Bozkurt,Buldan,Çal,Çameli,Çardak,Çivril,Güney,Honaz,Kale,Merkezefendi,Pamukkale,Sarayköy,Serinhisar,Tavas|Diyarbakır:Bağlar,Bismil,Çermik,Çınar,Çüngüş,Dicle,Eğil,Ergani,Hani,Hazro,Kayapınar,Kocaköy,Kulp,Lice,Silvan,Sur,Yenişehir|Düzce:Akçakoca,Cumayeri,Çilimli,Gölyaka,Gümüşova,Kaynaşlı,Merkez,Yığılca|Edirne:Enez,Havsa,İpsala,Keşan,Lalapaşa,Meriç,Merkez,Süloğlu,Uzunköprü|Elazığ:Ağın,Alacakaya,Arıcak,Baskil,Karakoçan,Keban,Kovancılar,Maden,Merkez,Palu,Sivrice|Erzincan:Çayırlı,İliç,Kemah,Kemaliye,Merkez,Otlukbeli,Refahiye,Tercan,Üzümlü|Erzurum:Aşkale,Aziziye,Çat,Hınıs,Horasan,İspir,Karaçoban,Karayazı,Köprüköy,Narman,Oltu,Olur,Palandöken,Pasinler,Pazaryolu,Şenkaya,Tekman,Tortum,Uzundere,Yakutiye|Eskişehir:Alpu,Beylikova,Çifteler,Günyüzü,Han,İnönü,Mahmudiye,Mihalgazi,Mihalıççık,Odunpazarı,Sarıcakaya,Seyitgazi,Sivrihisar,Tepebaşı|Gaziantep:Araban,İslahiye,Karkamış,Nizip,Nurdağı,Oğuzeli,Şahinbey,Şehitkamil,Yavuzeli|Giresun:Alucra,Bulancak,Çamoluk,Çanakçı,Dereli,Doğankent,Espiye,Eynesil,Görele,Güce,Keşap,Merkez,Piraziz,Şebinkarahisar,Tirebolu,Yağlıdere|Gümüşhane:Kelkit,Köse,Kürtün,Merkez,Şiran,Torul|Hakkari:Çukurca,Derecik,Merkez,Şemdinli,Yüksekova|Hatay:Altınözü,Antakya,Arsuz,Belen,Defne,Dörtyol,Erzin,Hassa,İskenderun,Kırıkhan,Kumlu,Payas,Reyhanlı,Samandağ,Yayladağı|Iğdır:Aralık,Karakoyunlu,Merkez,Tuzluca|Isparta:Aksu,Atabey,Eğirdir,Gelendost,Gönen,Keçiborlu,Merkez,Senirkent,Sütçüler,Şarkikaraağaç,Uluborlu,Yalvaç,Yenişarbademli|İstanbul:Adalar,Arnavutköy,Ataşehir,Avcılar,Bağcılar,Bahçelievler,Bakırköy,Başakşehir,Bayrampaşa,Beşiktaş,Beykoz,Beylikdüzü,Beyoğlu,Büyükçekmece,Çatalca,Çekmeköy,Esenler,Esenyurt,Eyüpsultan,Fatih,Gaziosmanpaşa,Güngören,Kadıköy,Kağıthane,Kartal,Küçükçekmece,Maltepe,Pendik,Sancaktepe,Sarıyer,Silivri,Sultanbeyli,Sultangazi,Şile,Şişli,Tuzla,Ümraniye,Üsküdar,Zeytinburnu|İzmir:Aliağa,Balçova,Bayındır,Bayraklı,Bergama,Beydağ,Bornova,Buca,Çeşme,Çiğli,Dikili,Foça,Gaziemir,Güzelbahçe,Karabağlar,Karaburun,Karşıyaka,Kemalpaşa,Kınık,Kiraz,Konak,Menderes,Menemen,Narlıdere,Ödemiş,Seferihisar,Selçuk,Tire,Torbalı,Urla|Kahramanmaraş:Afşin,Andırın,Çağlayancerit,Dulkadiroğlu,Ekinözü,Elbistan,Göksun,Nurhak,Onikişubat,Pazarcık,Türkoğlu|Karabük:Eflani,Eskipazar,Merkez,Ovacık,Safranbolu,Yenice|Karaman:Ayrancı,Başyayla,Ermenek,Kazımkarabekir,Merkez,Sarıveliler|Kars:Akyaka,Arpaçay,Digor,Kağızman,Merkez,Sarıkamış,Selim,Susuz|Kastamonu:Abana,Ağlı,Araç,Azdavay,Bozkurt,Cide,Çatalzeytin,Daday,Devrekani,Doğanyurt,Hanönü,İhsangazi,İnebolu,Küre,Merkez,Pınarbaşı,Seydiler,Şenpazar,Taşköprü,Tosya|Kayseri:Akkışla,Bünyan,Develi,Felahiye,Hacılar,İncesu,Kocasinan,Melikgazi,Özvatan,Pınarbaşı,Sarıoğlan,Sarız,Talas,Tomarza,Yahyalı,Yeşilhisar|Kilis:Elbeyli,Merkez,Musabeyli,Polateli|Kırıkkale:Bahşılı,Balışeyh,Çelebi,Delice,Karakeçili,Keskin,Merkez,Sulakyurt,Yahşihan|Kırklareli:Babaeski,Demirköy,Kofçaz,Lüleburgaz,Merkez,Pehlivanköy,Pınarhisar,Vize|Kırşehir:Akçakent,Akpınar,Boztepe,Çiçekdağı,Kaman,Merkez,Mucur|Kocaeli:Başiskele,Çayırova,Darıca,Derince,Dilovası,Gebze,Gölcük,İzmit,Kandıra,Karamürsel,Kartepe,Körfez|Konya:Ahırlı,Akören,Akşehir,Altınekin,Beyşehir,Bozkır,Cihanbeyli,Çeltik,Çumra,Derbent,Derebucak,Doğanhisar,Emirgazi,Ereğli,Güneysınır,Hadim,Halkapınar,Hüyük,Ilgın,Kadınhanı,Karapınar,Karatay,Kulu,Meram,Sarayönü,Selçuklu,Seydişehir,Taşkent,Tuzlukçu,Yalıhüyük,Yunak|Kütahya:Altıntaş,Aslanapa,Çavdarhisar,Domaniç,Dumlupınar,Emet,Gediz,Hisarcık,Merkez,Pazarlar,Simav,Şaphane,Tavşanlı|Malatya:Akçadağ,Arapgir,Arguvan,Battalgazi,Darende,Doğanşehir,Doğanyol,Hekimhan,Kale,Kuluncak,Pütürge,Yazıhan,Yeşilyurt|Manisa:Ahmetli,Akhisar,Alaşehir,Demirci,Gölmarmara,Gördes,Kırkağaç,Köprübaşı,Kula,Salihli,Sarıgöl,Saruhanlı,Selendi,Soma,Şehzadeler,Turgutlu,Yunusemre|Mardin:Artuklu,Dargeçit,Derik,Kızıltepe,Mazıdağı,Midyat,Nusaybin,Ömerli,Savur,Yeşilli|Mersin:Akdeniz,Anamur,Aydıncık,Bozyazı,Çamlıyayla,Erdemli,Gülnar,Mezitli,Mut,Silifke,Tarsus,Toroslar,Yenişehir|Muğla:Bodrum,Dalaman,Datça,Fethiye,Kavaklıdere,Köyceğiz,Marmaris,Menteşe,Milas,Ortaca,Seydikemer,Ula,Yatağan|Muş:Bulanık,Hasköy,Korkut,Malazgirt,Merkez,Varto|Nevşehir:Acıgöl,Avanos,Derinkuyu,Gülşehir,Hacıbektaş,Kozaklı,Merkez,Ürgüp|Niğde:Altunhisar,Bor,Çamardı,Çiftlik,Merkez,Ulukışla|Ordu:Akkuş,Altınordu,Aybastı,Çamaş,Çatalpınar,Çaybaşı,Fatsa,Gölköy,Gülyalı,Gürgentepe,İkizce,Kabadüz,Kabataş,Korgan,Kumru,Mesudiye,Perşembe,Ulubey,Ünye|Osmaniye:Bahçe,Düziçi,Hasanbeyli,Kadirli,Merkez,Sumbas,Toprakkale|Rize:Ardeşen,Çamlıhemşin,Çayeli,Derepazarı,Fındıklı,Güneysu,Hemşin,İkizdere,İyidere,Kalkandere,Merkez,Pazar|Sakarya:Adapazarı,Akyazı,Arifiye,Erenler,Ferizli,Geyve,Hendek,Karapürçek,Karasu,Kaynarca,Kocaali,Pamukova,Sapanca,Serdivan,Söğütlü,Taraklı|Samsun:Alaçam,Asarcık,Atakum,Ayvacık,Bafra,Canik,Çarşamba,Havza,İlkadım,Kavak,Ladik,Ondokuzmayıs,Salıpazarı,Tekkeköy,Terme,Vezirköprü,Yakakent|Siirt:Baykan,Eruh,Kurtalan,Merkez,Pervari,Şirvan,Tillo|Sinop:Ayancık,Boyabat,Dikmen,Durağan,Erfelek,Gerze,Merkez,Saraydüzü,Türkeli|Sivas:Akıncılar,Altınyayla,Divriği,Doğanşar,Gemerek,Gölova,Gürün,Hafik,İmranlı,Kangal,Koyulhisar,Merkez,Suşehri,Şarkışla,Ulaş,Yıldızeli,Zara|Şanlıurfa:Akçakale,Birecik,Bozova,Ceylanpınar,Eyyübiye,Halfeti,Haliliye,Harran,Hilvan,Karaköprü,Siverek,Suruç,Viranşehir|Şırnak:Beytüşşebap,Cizre,Güçlükonak,İdil,Merkez,Silopi,Uludere|Tekirdağ:Çerkezköy,Çorlu,Ergene,Hayrabolu,Kapaklı,Malkara,Marmaraereğlisi,Muratlı,Saray,Süleymanpaşa,Şarköy|Tokat:Almus,Artova,Başçiftlik,Erbaa,Merkez,Niksar,Pazar,Reşadiye,Sulusaray,Turhal,Yeşilyurt,Zile|Trabzon:Akçaabat,Araklı,Arsin,Beşikdüzü,Çarşıbaşı,Çaykara,Dernekpazarı,Düzköy,Hayrat,Köprübaşı,Maçka,Of,Ortahisar,Sürmene,Şalpazarı,Tonya,Vakfıkebir,Yomra|Tunceli:Çemişgezek,Hozat,Mazgirt,Merkez,Nazımiye,Ovacık,Pertek,Pülümür|Uşak:Banaz,Eşme,Karahallı,Merkez,Sivaslı,Ulubey|Van:Bahçesaray,Başkale,Çaldıran,Çatak,Edremit,Erciş,Gevaş,Gürpınar,İpekyolu,Muradiye,Özalp,Saray,Tuşba|Yalova:Altınova,Armutlu,Çiftlikköy,Çınarcık,Merkez,Termal|Yozgat:Akdağmadeni,Aydıncık,Boğazlıyan,Çandır,Çayıralan,Çekerek,Kadışehri,Merkez,Saraykent,Sarıkaya,Sorgun,Şefaatli,Yenifakılı,Yerköy|Zonguldak:Alaplı,Çaycuma,Devrek,Ereğli,Gökçebey,Kilimli,Kozlu,Merkez';
const ILLER = Object.fromEntries(IL_DATA.split('|').map(r => { const i = r.indexOf(':'); return [r.slice(0, i), r.slice(i + 1).split(',')]; }));
const nameOk = v => /^[\p{L}\s'’.-]{5,60}$/u.test(v) && v.split(/\s+/).filter(w => (w.match(/\p{L}/gu) || []).length >= 2).length >= 2;
const phoneOk = v => /^05\d{9}$/.test(v.replace(/\D/g, '')) || /^\+\d{8,15}$/.test(v.replace(/[^\d+]/g, ''));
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
  if (!items.length || !nameOk(name) || !phoneOk(phone) || !ILLER[city] || !ILLER[city].includes(district) || address.length < 10) {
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
