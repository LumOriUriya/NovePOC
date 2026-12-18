-- NOVE (Lumou sector demo: café). Schema "nove" in "LumOU DB".
-- Run once in the Supabase SQL editor. Safe to re-run.
-- After running: Project Settings > API > Exposed schemas: add "nove".
--   menu, beans: public read of available rows; only lumoriuriya@gmail.com writes (the admin).
--   orders: anon may INSERT only (the order form); only the admin reads, updates or deletes.

create schema if not exists nove;

-- ---------- menu ----------
create table if not exists nove.menu (
  slug        text primary key check (slug ~ '^[a-z0-9_-]{2,40}$'),
  sort        integer not null default 0,
  name        jsonb not null,                 -- {"en": "...", "he": "...", "ru": "...", "ar": "..."}
  note        jsonb not null default '{}'::jsonb,
  price       numeric(6,2) not null check (price >= 0),   -- ILS, VAT included
  category    text not null default 'coffee' check (category in ('coffee', 'other')),
  available   boolean not null default true,
  updated_at  timestamptz not null default now()
);
alter table nove.menu enable row level security;

-- ---------- beans ----------
create table if not exists nove.beans (
  slug        text primary key check (slug ~ '^[a-z0-9_-]{2,40}$'),
  sort        integer not null default 0,
  origin      jsonb not null,                 -- country
  farm        jsonb not null,                 -- invented farm name
  notes       jsonb not null default '{}'::jsonb,
  altitude    integer not null check (altitude between 0 and 4000),   -- metres
  price       numeric(6,2) not null check (price >= 0),             -- ILS per 250 g
  available   boolean not null default true,
  updated_at  timestamptz not null default now()
);
alter table nove.beans enable row level security;

-- ---------- orders ----------
create table if not exists nove.orders (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  bag         text check (bag is null or bag ~ '^[a-z0-9_-]{2,40}$'),
  quantity    integer not null default 1 check (quantity between 1 and 5),
  grind       text check (grind is null or grind in ('whole', 'filter', 'espresso')),
  note        text check (note is null or char_length(note) <= 1000),
  consent     boolean not null check (consent),
  lang        text check (lang is null or lang in ('he', 'en', 'ru', 'ar')),
  status      text not null default 'new' check (status in ('new', 'roasted', 'collected'))
);
alter table nove.orders enable row level security;

-- ---------- policies ----------
drop policy if exists "menu public read" on nove.menu;
create policy "menu public read" on nove.menu for select to anon, authenticated
  using (available or lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "menu admin write" on nove.menu;
create policy "menu admin write" on nove.menu for all to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

drop policy if exists "beans public read" on nove.beans;
create policy "beans public read" on nove.beans for select to anon, authenticated
  using (available or lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "beans admin write" on nove.beans;
create policy "beans admin write" on nove.beans for all to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

drop policy if exists "orders anon insert" on nove.orders;
create policy "orders anon insert" on nove.orders for insert to anon, authenticated with check (consent and status = 'new');
drop policy if exists "orders admin read" on nove.orders;
create policy "orders admin read" on nove.orders for select to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "orders admin update" on nove.orders;
create policy "orders admin update" on nove.orders for update to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "orders admin delete" on nove.orders;
create policy "orders admin delete" on nove.orders for delete to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- ---------- grants (RLS above decides the rows) ----------
grant usage on schema nove to anon, authenticated;
revoke all on nove.menu, nove.beans, nove.orders from anon, authenticated;
grant select on nove.menu, nove.beans to anon, authenticated;
grant insert, update, delete on nove.menu, nove.beans to authenticated;
grant insert (name, email, bag, quantity, grind, note, consent, lang) on nove.orders to anon, authenticated;
grant select, update (status), delete on nove.orders to authenticated;

-- ---------- seed (same as data.js; only fills empty rows) ----------
insert into nove.menu (slug, sort, category, price, name, note) values
  ('espresso', 1, 'coffee', 11, '{"en":"Espresso","he":"אספרסו","ru":"Эспрессо","ar":"إسبريسو"}', '{"en":"18 g in, 36 g out","he":"18 גרם פנימה, 36 גרם בכוס","ru":"18 г кофе, 36 г в чашке","ar":"18 غرامًا للداخل، 36 غرامًا في الفنجان"}'),
  ('double', 2, 'coffee', 14, '{"en":"Double","he":"דאבל","ru":"Двойной","ar":"دبل"}', '{"en":"Two shots, 60 ml","he":"שתי מנות, 60 מ\"ל","ru":"Две порции, 60 мл","ar":"جرعتان، 60 مل"}'),
  ('cortado', 3, 'coffee', 15, '{"en":"Cortado","he":"קורטדו","ru":"Кортадо","ar":"كورتادو"}', '{"en":"Equal parts espresso and milk","he":"אספרסו וחלב, חצי חצי","ru":"Эспрессо и молоко поровну","ar":"إسبريسو وحليب بالتساوي"}'),
  ('flat-white', 4, 'coffee', 18, '{"en":"Flat white","he":"פלאט וייט","ru":"Флэт уайт","ar":"فلات وايت"}', '{"en":"Double shot, thin milk","he":"מנה כפולה, חלב דק","ru":"Двойной эспрессо, тонкое молоко","ar":"جرعة مزدوجة، حليب رقيق"}'),
  ('cappuccino', 5, 'coffee', 18, '{"en":"Cappuccino","he":"קפוצ''ינו","ru":"Капучино","ar":"كابتشينو"}', '{"en":"180 ml, a deeper foam","he":"180 מ\"ל, קצף עמוק יותר","ru":"180 мл, пена гуще","ar":"180 مل، رغوة أعمق"}'),
  ('filter', 6, 'coffee', 17, '{"en":"Filter of the day","he":"פילטר היום","ru":"Фильтр дня","ar":"قهوة الفلتر لليوم"}', '{"en":"Hand-poured, one origin","he":"מזיגה ידנית, מקור אחד","ru":"Ручная заварка, одно происхождение","ar":"تحضير يدوي، مصدر واحد"}'),
  ('cold-brew', 7, 'other', 19, '{"en":"Cold brew","he":"קולד ברו","ru":"Колд брю","ar":"كولد برو"}', '{"en":"Steeped for 16 hours","he":"16 שעות של השריה","ru":"Настаивается 16 часов","ar":"منقوع 16 ساعة"}'),
  ('chai', 8, 'other', 18, '{"en":"Chai","he":"צ''אי","ru":"Чай масала","ar":"شاي تشاي"}', '{"en":"Black tea, spices, milk","he":"תה שחור, תבלינים, חלב","ru":"Чёрный чай, специи, молоко","ar":"شاي أسود، بهارات، حليب"}'),
  ('croissant', 9, 'other', 16, '{"en":"Croissant","he":"קרואסון","ru":"Круассан","ar":"كرواسون"}', '{"en":"Butter, out of the oven at 7","he":"חמאה, יוצא מהתנור ב־7","ru":"Сливочное масло, из печи в 7:00","ar":"بالزبدة، يخرج من الفرن في السابعة"}'),
  ('pain-au-chocolat', 10, 'other', 18, '{"en":"Pain au chocolat","he":"פן או שוקולה","ru":"Пан о шоколя","ar":"بان أو شوكولا"}', '{"en":"Two bars of dark chocolate","he":"שני מקלות שוקולד מריר","ru":"Две палочки тёмного шоколада","ar":"قطعتان من الشوكولاتة الداكنة"}')
on conflict (slug) do nothing;

insert into nove.beans (slug, sort, altitude, price, origin, farm, notes) values
  ('ethiopia', 1, 1900, 68, '{"en":"Ethiopia","he":"אתיופיה","ru":"Эфиопия","ar":"إثيوبيا"}', '{"en":"Tesfa Ridge","he":"רכס טספה","ru":"Хребет Тесфа","ar":"تلّة تسفا"}', '{"en":"Jasmine, peach","he":"יסמין, אפרסק","ru":"Жасмин, персик","ar":"ياسمين، خوخ"}'),
  ('colombia', 2, 1750, 62, '{"en":"Colombia","he":"קולומביה","ru":"Колумбия","ar":"كولومبيا"}', '{"en":"Alto Paloma","he":"אלטו פלומה","ru":"Альто Палома","ar":"ألتو بالوما"}', '{"en":"Red apple, cocoa","he":"תפוח אדום, קקאו","ru":"Красное яблоко, какао","ar":"تفاح أحمر، كاكاو"}'),
  ('guatemala', 3, 1600, 60, '{"en":"Guatemala","he":"גואטמלה","ru":"Гватемала","ar":"غواتيمالا"}', '{"en":"Ceiba Dos","he":"סייבה דוס","ru":"Сейба Дос","ar":"سيبا دوس"}', '{"en":"Toffee, orange","he":"טופי, תפוז","ru":"Тоффи, апельсин","ar":"توفي، برتقال"}')
on conflict (slug) do nothing;
