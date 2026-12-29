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
// Ürün kataloğu — sitedeki bb-catalog.js ile aynı (tools/build_catalog.py üretir). Fiyatlar TL, KDV dahil.
// vprice: renge göre farklı fiyat; variants: geçerli renkler.
const CATALOG = {
  "kaktus-kulaklik-standi": {"name": "Kaktüs Kulaklık Standı ve Saat Tutucu Hazneli Masaüstü Organizer", "price": 899.9, "variants": ["Lacivert", "Pembe", "Siyah", "Haki"]},
  "bardak-tutucu": {"name": "Masa Kenarına Takılan Vidalı Bardak Tutucu, Kupa Tutacağı", "price": 799.9, "variants": ["Beyaz/Kobalt Mavi", "Antrasit/Krem"]},
  "telefon-tablet-standi": {"name": "Masaüstü Telefon & Tablet Standı", "price": 149.9, "variants": ["Siyah", "Beyaz", "Lacivert", "Turuncu", "Yeşil", "Mor"]},
  "oyun-kolu-standi": {"name": "PS5 DualSense Uyumlu 2'lü Oyun Kolu Standı - 3D Baskı", "price": 699.9},
  "black-hole-tutsuluk": {"name": "Black Hole – Kara Delik Tasarımlı Dekoratif Tütsülük", "price": 399.9},
  "kargo-ucagi-kiti": {"name": "Askeri Kargo Uçağı Maketi – Kit Kart, Kendin Birleştir, Standlı 3D Baskı Uçak Modeli", "price": 899.99, "variants": ["Gri", "Haki"]},
  "doner-kalp-anahtarlik": {"name": "Gyroscopic 360° Döner Kalp Fidget Anahtarlık", "price": 99.9, "variants": ["Lacivert", "Çok Renkli", "Sarı", "Kırmızı"], "deal": {"buy": 3, "pay": 2}},
  "planetary-gear-fidget": {"name": "Planetary Gear Döner Dişli Fidget Oyuncağı", "price": 299.9},
  "katlanabilir-stand": {"name": "Katlanabilir Masaüstü Telefon Standı Kompakt Taşınabilir Telefon Tutucu", "price": 249.9},
  "yusufcuk-anahtarlik": {"name": "Dragonfly – Eklemli Yusufçuk Anahtarlık", "price": 102.9, "vprice": {"Yeşil": 125.9, "Çok Renkli": 134.9, "Mavi": 125.9}, "variants": ["Yeşil", "Çok Renkli", "Turkuaz", "Mavi"]},
  "yusufcuk-anahtarlik-10lu-set": {"name": "Dragonfly – Eklemli Yusufçuk Anahtarlık 10'lu Set Karışık Renk", "price": 899.9},
  "gyroscopic-pati-anahtarlik": {"name": "Gyroscopic 360° Döner Pati Anahtarlık", "price": 134.9, "vprice": {"Çok Renkli": 152.9}, "variants": ["Lacivert", "Kırmızı", "Çok Renkli", "Sarı"]},
  "eklemli-fidget-kup": {"name": "Eklemli Fidget Stres Küpü", "price": 125.9, "vprice": {"Çok Renkli": 134.9}, "variants": ["Turuncu", "Beyaz", "Siyah", "Turkuaz", "Mor", "Çok Renkli"]},
  "dudu-bubu-anahtarlik": {"name": "Dudu & Bubu Sevimli İkili 3D Anahtarlık Seti", "price": 494.9},
  "kulaklik-askisi": {"name": "Masaya Monte Kulaklık Askısı – Vidalı Masa Altı Kulaklık Standı", "price": 1169.9, "variants": ["Antrasit-Turuncu", "Bej-Gri", "Bej-Lacivert", "Siyah-Sarı", "Bej-Sarı", "Bej-Siyah"]},
  "kablo-duzenleyici": {"name": "Masa Kenarı Vidalı Kablo Düzenleyici 3 Yuvalı Sürgülü Kilitli Şarj Kablosu Tutucu", "price": 764.9, "variants": ["Mavi", "Gri"]},
  "mini-cop-kutusu": {"name": "Döner Kapaklı Dekoratif Masaüstü Mini Çöp Kutusu – Ofis, Makyaj Masası ve Tezgah Üstü", "price": 764.9, "variants": ["Beyaz", "Bej", "Pembe", "Siyah"]},
  "kartvizitlik": {"name": "Kişiselleştirilebilir Masaüstü Kartvizitlik – 3D Baskı", "price": 179.9, "variants": ["Siyah", "Lacivert", "Gri"]},
  "mont-kalemlik": {"name": "Şişme Mont Tasarımlı Masaüstü Kalemlik Dekoratif Organizer", "price": 628.9, "vprice": {"Yeşil": 629.9, "Bej": 629.9, "Turuncu": 629.9, "Pembe": 629.9, "Siyah": 629.9, "Beyaz": 629.9, "Lacivert": 629.9, "Gri": 629.9, "Kırmızı": 629.9, "Mor": 629.9, "Sarı": 629.9}, "variants": ["Yeşil", "Bej", "Turuncu", "Pembe", "Siyah", "Beyaz", "Lacivert", "Haki", "Gri", "Kırmızı", "Mor", "Sarı"]},
  "kumanda-duzenleyici": {"name": "3 Bölmeli Kumanda Düzenleyici Masaüstü Kumandalık Organizer Bej", "price": 539.9},
  "tablet-standi-hazneli": {"name": "Masaüstü Tablet Standı ve Tutucu – Düzenleyici Hazneli 3D Baskı Tabletlik", "price": 809.9},
  "oyun-kolu-standi-tekli": {"name": "PS5 DualSense Uyumlu Oyun Kolu Standı", "price": 449.9},
  "dji-mini-5-pro-stand": {"name": "DJI Mini 5 Pro Display Stand – Drone Sergileme Standı", "price": 719.9},
  "yan-sehpa": {"name": "Modern Minimalist Yan Sehpa – Kum Saati Formu Dekoratif Komodin", "price": 3778.9, "variants": ["Kahverengi", "Yeşil", "Bej", "Lacivert"]},
  "gta-vi-palmiye": {"name": "GTA VI Palmiye Logosu – 3D Dekoratif Masaüstü Anıtı", "price": 989.9},
  "flexsphere": {"name": "FlexSphere – 3D Baskı Esnek Geometrik Küre | 21,5 cm", "price": 2699.9, "variants": ["Lacivert", "Pembe"]},
  "dragon-egg-set": {"name": "Dragon Egg Set – 35 cm Eklemli Ejderha ve Açılabilir Yumurtası", "price": 962.9},
  "twisty-dragon-egg": {"name": "Twisty Dragon Egg – Eklemli Ejderha Yumurtası", "price": 314.9},
  "kese-vazo": {"name": "Kese Formlu Dekoratif Vazo – Mat Yosun Yeşili", "price": 539.9},
  "spiral-vazo": {"name": "20 cm Spiral Dekoratif Vazo", "price": 449.9, "variants": ["Mor", "Turuncu", "Beyaz", "Pembe"]},
  "porsche-911-gt3-rs": {"name": "Porsche 911 GT3 RS - Örtülü Spor Otomobil Dekoru ve Sergileme Standı", "price": 665.9},
  "porsche-911-rsr": {"name": "Porsche 911 RSR – Katmanlı Spor Otomobil Dekoru", "price": 314.9},
  "knightcat-figur": {"name": "KnightCat Şövalye Kedi Dekoratif Figür", "price": 719.9},
  "orgu-abajur": {"name": "Örgü Dokulu Masa Lambası Abajur LED Ampul Dahil Krem Siyah", "price": 3410.9},
  "spiral-kure": {"name": "Spiral Küre ve Geçiş Gövdesi – Optik İllüzyon Masaüstü Obje", "price": 404.9},
  "sonsuzluk-takvimi": {"name": "Sonsuzluk Takvimi – Ayarlanabilir Dekoratif Takvim", "price": 404.9, "variants": ["Mavi", "Yeşil", "Siyah", "Kahverengi"]},
  "dekoratif-sonsuz-takvim": {"name": "Dekoratif Sonsuz Takvim – Ayarlanabilir Masaüstü Takvim", "price": 1394.9},
  "icecek-tasiyici-kutu": {"name": "Retro 4 Bölmeli Kapaklı Kutu İçecek Taşıyıcı – Saplı Mini Piknik ve Kamp Kutusu", "price": 1169.9},
  "limon-cupcake-standi": {"name": "Limon Tasarımlı Dekoratif Pasta ve Cupcake Sunum Standı", "price": 899.9},
  "kek-standi": {"name": "Yivli Ayaklı Kek ve Pasta Sunum Standı Kurabiyelik", "price": 899.9, "variants": ["Pembe", "Haki", "Bej", "Siyah"]},
  "cocuk-sandalyesi": {"name": "Little Heart Kalpli Çocuk Sandalyesi – Mini Oturma Sandalyesi", "price": 1799.9, "variants": ["Bej-Haki", "Pembe-Beyaz"]},
  "little-bakery": {"name": "Little Bakery – Mini Pastane Oyun Seti 5 Parça", "price": 872.9, "variants": ["Pastel Dream", "Color Pop"]},
  "montessori-donen-sekiller": {"name": "Dönen Şekiller Montessori Eşleştirme ve Sıralama Oyuncağı", "price": 1618.9},
  "robot-quadron-x4": {"name": "Quadron X4 – Hareketli Eklemli 4 Bacaklı Robot Figürü", "price": 764.9},
  "sliding-puzzle": {"name": "Logical Sliding Puzzle – Mantık ve Renk Eşleştirme Zeka Oyunu", "price": 809.9},
  "oyuncak-motosiklet": {"name": "Oyuncak Motosiklet 3D Baskı", "price": 809.9},
  "minihang-bebek-askisi": {"name": "MiniHang – 5'li Bebek Kıyafet Askısı Seti", "price": 296.9},
  "pencere-stoperi": {"name": "Pencere Stoperi Mandallı Cam Kapanma Önleyici Rüzgar Tutucu Aparat Yeşil", "price": 296.9},
  "supurge-ucu": {"name": "Ekstra İnce Uzun Süpürge Ucu 25 cm Pencere Rayı ve Dar Aralık Temizleme Aparatı", "price": 449.9},
  "tiras-makinesi-standi": {"name": "Banyo Düzenleyici Organizer – Tıraş Makinesi ve Başlık Standı, Siyah", "price": 449.9},
  "bitki-destek-aparati": {"name": "Bitki Gövde 5'li Destek Aparatı Seti 2-5 Dallı Saksı Bitkisi Sabitleyici", "price": 107.9},
  "taki-kutusu": {"name": "Şeklinde Vidalı Kapaklı Dekoratif Takı Kutusu – Krem Kahverengi", "price": 296.9},
  "kelebek-toka": {"name": "Kelebek Tarak Toka Krem Mor Topuz Saç Aksesuarı", "price": 134.9},
  "makyaj-fircasi-organizeri": {"name": "Örgü Dokulu Makyaj Fırçası Organizeri – Dekoratif Masaüstü Düzenleyici", "price": 224.9, "variants": ["Pembe", "Yeşil", "Krem"]},
  "lip-balm-kutusu": {"name": "Çiçek Desenli Lip Balm & Ruj Taşıma Kutusu – Anahtarlık Halkalı", "price": 134.9, "vprice": {"Krem": 224.9, "Mor": 179.9, "Mavi": 179.9, "Pembe": 179.9, "Lacivert": 143.9}, "variants": ["Krem", "Mor", "Mavi", "Pembe", "Lacivert", "Siyah"]},
  "sac-kurutma-standi": {"name": "Hair Dryer – Uyumlu Saç Kurutma Makinesi Standı", "price": 1097.9},
  "tepe-yildizi": {"name": "Örgü Desenli Yılbaşı Ağacı Tepe Yıldızı – Fiyonklu Kırmızı Dekoratif Yılbaşı Süsü", "price": 332.9, "vprice": {"Çok Renkli": 629.9}, "variants": ["Kırmızı", "Çok Renkli"]},
  "cam-agaci-kase": {"name": "Yılbaşı Çam Ağacı Dekoratif Sunum Kasesi – Büyük Boy", "price": 377.9, "variants": ["Lacivert", "Yeşil", "Kırmızı"]},
  "yilbasi-sunum-seti": {"name": "Yılbaşı Yıldız ve Çam Ağacı Dekoratif Sunum Seti – 6 Parça", "price": 719.9},
  "yilbasi-susleri-5li": {"name": "Yılbaşı Ağacı Süsleri – 5'li Dekoratif Set", "price": 179.9},
  "noel-susleri-5li": {"name": "Yılbaşı Ağacı Süsleri 5'li - Renkli Noel Süs Seti", "price": 539.9},
  "japandi-geyik-seti": {"name": "Japandi Yılbaşı Geyik Biblo 3'lü Set 18 cm Kırmızı Krem Yeşil Dekoratif Obje", "price": 404.9}
};
const priceOf = (p, v) => (p.vprice && v && p.vprice[v] != null ? p.vprice[v] : p.price);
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
    .filter(i => CATALOG[i.id])
    .map(i => {
      const p = CATALOG[i.id];
      if (!p.variants) i.variant = '';
      else if (!p.variants.includes(i.variant)) i.variant = i.variant ? null : '';   // bilinmeyen renk → reddet; boş → "renk belirtilmedi"
      return i;
    })
    .filter(i => i.variant !== null);
  const name = clean(d.name, 80), phone = clean(d.phone, 30), city = clean(d.city, 40), district = clean(d.district, 60);
  const address = clean(d.address, 400), note = clean(d.note, 400), no = clean(d.no, 24), lang = d.lang === 'en' ? 'en' : 'tr';
  if (!items.length || !nameOk(name) || !phoneOk(phone) || !ILLER[city] || !ILLER[city].includes(district) || address.length < 10) {
    return json({ ok: false, error: 'invalid' }, 400, origin);
  }

  // Toplamı sunucuda hesapla
  let sub = 0, disc = 0; const qtyById = {};
  const lines = items.map(i => {
    const p = CATALOG[i.id], u = priceOf(p, i.variant); sub += u * i.qty; qtyById[i.id] = (qtyById[i.id] || 0) + i.qty;
    return `• ${p.name}${i.variant ? ' (' + i.variant + ')' : (p.variants ? ' (renk belirtilmedi)' : '')} x${i.qty} — ${tl(r2(u * i.qty))}`;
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
