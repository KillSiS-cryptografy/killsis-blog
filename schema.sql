-- KillSiS blog v2 - schema Supabase
-- IMPORTANT: inlocuieste SCHIMBA_CU_EMAILUL_TAU cu emailul tau de admin
-- inainte sa rulezi scriptul. Contul facut cu emailul ala devine admin.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default 'KillSiS',
  title text not null,
  tags text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default 'anonymous',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  text text not null,
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin = true
  );
$$;

drop policy if exists "profile citire publica" on public.profiles;
create policy "profile citire publica" on public.profiles
  for select using (true);

drop policy if exists "profil propriu insert" on public.profiles;
create policy "profil propriu insert" on public.profiles
  for insert with check (id = auth.uid() and is_admin = false);

drop policy if exists "profil propriu update" on public.profiles;
create policy "profil propriu update" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and is_admin = (select is_admin from public.profiles where id = auth.uid()));

drop policy if exists "postari citire publica" on public.posts;
create policy "postari citire publica" on public.posts
  for select using (true);

drop policy if exists "postari doar admin insert" on public.posts;
create policy "postari doar admin insert" on public.posts
  for insert with check (public.is_admin() and author_id = auth.uid());

drop policy if exists "postari doar admin update" on public.posts;
create policy "postari doar admin update" on public.posts
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "postari doar admin delete" on public.posts;
create policy "postari doar admin delete" on public.posts
  for delete using (public.is_admin());

drop policy if exists "comentarii citire publica" on public.comments;
create policy "comentarii citire publica" on public.comments
  for select using (true);

drop policy if exists "comentarii anonime" on public.comments;
create policy "comentarii anonime" on public.comments
  for insert to anon
  with check (author_id is null and author_name = 'anonymous');

drop policy if exists "comentarii logate" on public.comments;
create policy "comentarii logate" on public.comments
  for insert to authenticated
  with check (author_id = auth.uid());

drop policy if exists "comentarii stergere admin sau autor" on public.comments;
create policy "comentarii stergere admin sau autor" on public.comments
  for delete using (public.is_admin() or author_id = auth.uid());

drop policy if exists "mesaje doar participantii citesc" on public.messages;
create policy "mesaje doar participantii citesc" on public.messages
  for select using (sender_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists "mesaje trimitere logat" on public.messages;
create policy "mesaje trimitere logat" on public.messages
  for insert to authenticated
  with check (sender_id = auth.uid() and recipient_id <> auth.uid());

drop policy if exists "mesaje marcare citit" on public.messages;
create policy "mesaje marcare citit" on public.messages
  for update using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

drop policy if exists "notificari doar proprietarul citeste" on public.notifications;
create policy "notificari doar proprietarul citeste" on public.notifications
  for select using (user_id = auth.uid());

drop policy if exists "notificari doar proprietarul update" on public.notifications;
create policy "notificari doar proprietarul update" on public.notifications
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, is_admin)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    lower(new.email) = lower('SCHIMBA_CU_EMAILUL_TAU')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.notify_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent_author uuid;
  post_author uuid;
  post_title text;
  admin_id uuid;
begin
  if new.parent_id is not null then
    select author_id into parent_author from public.comments where id = new.parent_id;
    if parent_author is not null and parent_author is distinct from new.author_id then
      insert into public.notifications (user_id, kind, text, link)
      values (parent_author, 'reply',
        new.author_name || ' ti-a raspuns la comentariu',
        'index.html#post/' || new.post_id);
      return new;
    end if;
  end if;
  select author_id, title into post_author, post_title from public.posts where id = new.post_id;
  if post_author is not null and post_author is distinct from new.author_id then
    insert into public.notifications (user_id, kind, text, link)
    values (post_author, 'comment',
      new.author_name || ' a comentat la postarea ta: ' || post_title,
      'index.html#post/' || new.post_id);
  elsif post_author is null then
    select id into admin_id from public.profiles where is_admin = true limit 1;
    if admin_id is not null and admin_id is distinct from new.author_id then
      insert into public.notifications (user_id, kind, text, link)
      values (admin_id, 'comment',
        new.author_name || ' a comentat pe blog',
        'index.html#post/' || new.post_id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_comment_created on public.comments;
create trigger on_comment_created
  after insert on public.comments
  for each row execute function public.notify_comment();

create or replace function public.notify_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sender_name text;
begin
  select username into sender_name from public.profiles where id = new.sender_id;
  insert into public.notifications (user_id, kind, text, link)
  values (new.recipient_id, 'message',
    coalesce(sender_name, 'cineva') || ' ti-a trimis un mesaj privat',
    'mesaje.html?cu=' || new.sender_id);
  return new;
end;
$$;

drop trigger if exists on_message_created on public.messages;
create trigger on_message_created
  after insert on public.messages
  for each row execute function public.notify_message();

-- Postarile de start (aceleasi 3 ca in posts.js). Ruleaza o singura data.
insert into public.posts (author_name, title, tags, body, created_at) values
('KillSiS', 'Motor de cautare pe darkweb, facut de mine, fara Ahmia', 'tor, onion, python',
 'Toata lumea cauta pe darkweb prin Ahmia sau alte motoare facute de altii. Eu am vrut altceva: un motor care se bazeaza doar pe el insusi.

Asa a iesit killsis-onion. Are crawler propriu prin Tor, scris de la zero, inclusiv clientul SOCKS5. Isi face singur indexul local, in SQLite, si cauta in el cu ranking. Porneste din cateva seed-uri legitime si descopera singur adrese .onion noi din linkurile paginilor pe care le viziteaza.

E tool de terminal, cu meniu interactiv. Fara exe, fara API-uri, fara nimic extern. Doar GET, fara login, fara formulare, cu filtru de siguranta pornit implicit.

Indexul porneste mic si creste cat il lasi sa crawl-eze. Asta e pretul independentei totale. Codul e public pe GitHub: github.com/KillSiS-cryptografy/killsis-onion',
 '2026-12-26T12:00:00Z'),
('KillSiS', 'Am clonat semnalul. Flipper pe PC, cu CC1101', 'flipper, sub-ghz, hardware',
 'Flipper Zero costa cat nu merita. Asa ca am facut unul pe PC: killsis-flipper. Sub-GHz, NFC, RFID 125kHz, infrarosu, GPIO, BadUSB, tot intr-un singur program.

Regula de baza: modulele care au nevoie de antena sau adaptor scriu clar NEEDS ANTENNA / NEEDS ADAPTER, cu piesa exacta si pretul aproximativ. Fara vrajeala, fara simulare vanduta ca realitate.

Partea serioasa: clonare si retransmisie reala de semnal. Cablazi un modul CC1101 la un ESP32 sau Arduino, incarci firmware-ul din repo, si apoi: sub capture, sub send, sub clone. Capturezi semnalul, il salvezi ca fisier .sub, il retransmiti.

Kitul minim de clonare costa cam 70-100 de lei in Romania. Un Flipper adevarat e 800-1000. Matematica e simpla.

Precizare cinstita: rolling-code (chei auto, porti moderne) se captureaza, dar replay-ul nu deschide nimic. Asa e facut rolling code-ul, nu e bug. Si evident: doar pe dispozitivele tale.

Repo: github.com/KillSiS-cryptografy/killsis-flipper',
 '2026-12-26T12:01:00Z'),
('KillSiS', 'Am lansat suita KillSiS pe GitHub. 9 repo-uri intr-o noapte', 'github, lansare, killsis',
 'Intr-o singura noapte am pus pe GitHub toata suita: firewall pentru Linux, antivirus pentru Windows, seif criptat, chat end-to-end, manager de parole, steganografie, flipper pe PC, motor de cautare onion si un repo unde explic toata criptografia ca pentru un copil de 5 ani.

Reguli de cod, aceleasi peste tot: zero comentarii in scripturi, nimic hardcodat in logica, totul din config. Cod care arata scris de om, pentru ca e scris ca sa fie citit de oameni.

Fiecare proiect are teste reale, nu de fatada. Antivirusul prinde EICAR si pune in carantina singur. Chatul are relay orb care nu poate citi nimic. Seiful are volum ascuns cu a doua parola.

Toate sunt publice aici: github.com/KillSiS-cryptografy

Nu iertam. Nu uitam.',
 '2026-12-26T12:02:00Z')
on conflict do nothing;
