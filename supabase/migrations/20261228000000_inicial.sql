-- Esquema inicial de la plataforma Suchel Proquimia.
-- Se aplica una vez en el SQL Editor de Supabase (o con `supabase db push`).
-- Todo vive en el esquema public con RLS activado: sin políticas, solo la clave
-- de servicio del servidor puede leer o escribir. El catálogo tiene lectura pública.

-- ---------------------------------------------------------------------------
-- Panel privado: usuarios y ajustes
-- ---------------------------------------------------------------------------

create table if not exists public.panel_users (
  email      text primary key check (email = lower(email) and position('@' in email) > 1),
  salt       text not null,
  hash       text not null,
  role       text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

comment on table public.panel_users is
  'Usuarios del panel privado. Contraseñas con PBKDF2-SHA256 (nunca en texto).';

create table if not exists public.app_settings (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

comment on table public.app_settings is
  'Ajustes internos: setup-done (primer acceso usado) y session-secret (firma de sesiones).';

alter table public.panel_users enable row level security;
alter table public.app_settings enable row level security;

-- ---------------------------------------------------------------------------
-- Catálogo público (hoy se publica desde content/catalogo/*.json; estas tablas
-- quedan listas para moverlo a la base cuando haga falta editarlo desde el panel)
-- ---------------------------------------------------------------------------

create table if not exists public.catalog_sectors (
  key      text primary key,
  name     text not null,
  intro    text not null,
  position integer not null default 0
);

create table if not exists public.catalog_products (
  slug          text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name          text not null,
  type          text not null,
  sector        text not null references public.catalog_sectors (key) on update cascade,
  summary       text not null,
  features      text[] not null default '{}',
  usage         text,
  presentations text[] not null default '{}',
  packs         text[] not null default '{}',
  in_stores     boolean not null default false,
  is_new        boolean not null default false,
  published     boolean not null default true,
  updated_at    timestamptz not null default now()
);

create index if not exists catalog_products_sector_idx on public.catalog_products (sector);

create table if not exists public.catalog_solution_tasks (
  id       bigint generated always as identity primary key,
  sector   text not null references public.catalog_sectors (key) on update cascade on delete cascade,
  position integer not null default 0,
  need     text not null,
  products text[] not null default '{}'
);

alter table public.catalog_sectors enable row level security;
alter table public.catalog_products enable row level security;
alter table public.catalog_solution_tasks enable row level security;

drop policy if exists "catalogo: lectura publica" on public.catalog_sectors;
create policy "catalogo: lectura publica" on public.catalog_sectors
  for select to anon, authenticated using (true);

drop policy if exists "catalogo: lectura publica" on public.catalog_products;
create policy "catalogo: lectura publica" on public.catalog_products
  for select to anon, authenticated using (published);

drop policy if exists "catalogo: lectura publica" on public.catalog_solution_tasks;
create policy "catalogo: lectura publica" on public.catalog_solution_tasks
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Analítica privada: resúmenes de ventas (solo totales, nunca clientes).
-- Hoy el resumen viaja dentro del build; esta tabla permitirá subirlo sin
-- volver a publicar. Sin políticas: solo el servidor la lee.
-- ---------------------------------------------------------------------------

create table if not exists public.analytics_snapshots (
  id           bigint generated always as identity primary key,
  generated_at timestamptz not null,
  sample       boolean not null default false,
  data         jsonb not null,
  uploaded_at  timestamptz not null default now()
);

create index if not exists analytics_snapshots_generated_idx
  on public.analytics_snapshots (generated_at desc);

alter table public.analytics_snapshots enable row level security;
