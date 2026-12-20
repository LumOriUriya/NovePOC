// NOVE: a fictional specialty coffee roaster and bar in Tel Aviv (Lumou sector demo). No address, no phone number.
// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read available rows and insert orders only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "nove",
};

// Contact for the accessibility statement and privacy page. A placeholder is never shown.
window.SITE = { email: "hello@example.com", a11yChecked: "2026-12-18" };
window.isPlaceholder = (s) => !s || /example|sample|placeholder|test@|הדוגמה|примерн|المثال/i.test(String(s));

// Fallback for nove.menu (the site works before setup.sql is run).
const L = (en, he, ru, ar) => ({ en, he, ru, ar });
window.MENU = [
  { slug: "espresso", sort: 1, category: "coffee", price: 11, available: true, name: L("Espresso", "אספרסו", "Эспрессо", "إسبريسو"), note: L("18 g in, 36 g out", "18 גרם פנימה, 36 גרם בכוס", "18 г кофе, 36 г в чашке", "18 غرامًا للداخل، 36 غرامًا في الفنجان") },
  { slug: "double", sort: 2, category: "coffee", price: 14, available: true, name: L("Double", "דאבל", "Двойной", "دبل"), note: L("Two shots, 60 ml", "שתי מנות, 60 מ\"ל", "Две порции, 60 мл", "جرعتان، 60 مل") },
  { slug: "cortado", sort: 3, category: "coffee", price: 15, available: true, name: L("Cortado", "קורטדו", "Кортадо", "كورتادو"), note: L("Equal parts espresso and milk", "אספרסו וחלב, חצי חצי", "Эспрессо и молоко поровну", "إسبريسو وحليب بالتساوي") },
  { slug: "flat-white", sort: 4, category: "coffee", price: 18, available: true, name: L("Flat white", "פלאט וייט", "Флэт уайт", "فلات وايت"), note: L("Double shot, thin milk", "מנה כפולה, חלב דק", "Двойной эспрессо, тонкое молоко", "جرعة مزدوجة، حليب رقيق") },
  { slug: "cappuccino", sort: 5, category: "coffee", price: 18, available: true, name: L("Cappuccino", "קפוצ'ינו", "Капучино", "كابتشينو"), note: L("180 ml, a deeper foam", "180 מ\"ל, קצף עמוק יותר", "180 мл, пена гуще", "180 مل، رغوة أعمق") },
  { slug: "filter", sort: 6, category: "coffee", price: 17, available: true, name: L("Filter of the day", "פילטר היום", "Фильтр дня", "قهوة الفلتر لليوم"), note: L("Hand-poured, one origin", "מזיגה ידנית, מקור אחד", "Ручная заварка, одно происхождение", "تحضير يدوي، مصدر واحد") },
  { slug: "cold-brew", sort: 7, category: "other", price: 19, available: true, name: L("Cold brew", "קולד ברו", "Колд брю", "كولد برو"), note: L("Steeped for 16 hours", "16 שעות של השריה", "Настаивается 16 часов", "منقوع 16 ساعة") },
  { slug: "chai", sort: 8, category: "other", price: 18, available: true, name: L("Chai", "צ'אי", "Чай масала", "شاي تشاي"), note: L("Black tea, spices, milk", "תה שחור, תבלינים, חלב", "Чёрный чай, специи, молоко", "شاي أسود، بهارات، حليب") },
  { slug: "croissant", sort: 9, category: "other", price: 16, available: true, name: L("Croissant", "קרואסון", "Круассан", "كرواسون"), note: L("Butter, out of the oven at 7", "חמאה, יוצא מהתנור ב־7", "Сливочное масло, из печи в 7:00", "بالزبدة، يخرج من الفرن في السابعة") },
  { slug: "pain-au-chocolat", sort: 10, category: "other", price: 18, available: true, name: L("Pain au chocolat", "פן או שוקולה", "Пан о шоколя", "بان أو شوكولا"), note: L("Two bars of dark chocolate", "שני מקלות שוקולד מריר", "Две палочки тёмного шоколада", "قطعتان من الشوكولاتة الداكنة") },
];

// Fallback for nove.beans. Farm names are invented; the countries are real.
window.BEANS = [
  { slug: "ethiopia", sort: 1, available: true, price: 68, altitude: 1900, origin: L("Ethiopia", "אתיופיה", "Эфиопия", "إثيوبيا"), farm: L("Tesfa Ridge", "רכס טספה", "Хребет Тесфа", "تلّة تسفا"), notes: L("Jasmine, peach", "יסמין, אפרסק", "Жасмин, персик", "ياسمين، خوخ") },
  { slug: "colombia", sort: 2, available: true, price: 62, altitude: 1750, origin: L("Colombia", "קולומביה", "Колумбия", "كولومبيا"), farm: L("Alto Paloma", "אלטו פלומה", "Альто Палома", "ألتو بالوما"), notes: L("Red apple, cocoa", "תפוח אדום, קקאו", "Красное яблоко, какао", "تفاح أحمر، كاكاو") },
  { slug: "guatemala", sort: 3, available: true, price: 60, altitude: 1600, origin: L("Guatemala", "גואטמלה", "Гватемала", "غواتيمالا"), farm: L("Ceiba Dos", "סייבה דוס", "Сейба Дос", "سيبا دوس"), notes: L("Toffee, orange", "טופי, תפוז", "Тоффи, апельсин", "توفي، برتقال") },
];

// Scroll film. Clips: 121 frames each (24 fps). film/d = 1920x1080, film/m = 608x1080 (phone framing baked in).
// Timeline in vh of scroll (the section is 760vh desktop / 660vh phone; scroll range = height - 100vh):
//   hold1, k1, hold2, iris, hold3, dim, rise, hold4, k2, hold5. Clips share what the fixed parts leave.
// cam (desktop only): [zoom, shift toward the inline end as a share of the viewport width] per hold; it moves the
// cup and the bean clear of the headline. The revealed edge melts into roast black.
window.FILM = {
  frames: 121,
  vh: { d: 760, m: 660 },
  hold: { d: 34, m: 30 }, iris: 60, dim: 25, rise: 25,
  cam: { 1: [1, 0.12], 2: [1, 0], 3: [1, 0], 4: [1, 0], 5: [1, 0.1] },
  dive: 1.35,             // k1: canvas scale peak, centred on the cup
  spiral: { d: [0.52, 0.5], m: [0.5, 0.5] }, // iris centre on c2 (share of the picture box)
  // k1's last frame vs the c2 still, measured (cv2 ECC): the frame shows c2 at scale s, shifted by (tx, ty) as a share of the frame.
  // The c2 still is drawn with the same transform, so the 4K crossfade does not jump.
  k1end: { s: 0.9952, tx: 0.00195, ty: 0.0038, x0m: 0.52 - 0.31640625 / 2, zwm: 0.31640625 },
};
