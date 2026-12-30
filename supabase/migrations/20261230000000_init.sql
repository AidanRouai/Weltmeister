-- Weltmeister schema. Runs unchanged on Supabase and on the embedded local database.
create table players (
  id uuid primary key,
  email text,
  created_at timestamptz not null default now()
);

create table leagues (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  season integer not null,
  replay boolean not null default false,
  replay_round integer not null default 1,
  owner_id uuid not null references players(id),
  created_at timestamptz not null default now()
);

create table members (
  league_id uuid not null references leagues(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  name text not null,
  team text not null,
  balance integer not null default 0 check (balance >= 0),
  joined_at timestamptz not null default now(),
  primary key (league_id, player_id)
);
create unique index members_name on members (league_id, lower(name));

-- Every change to a balance has one row here. The unique key stops double payment.
create table ledger (
  id bigint generated always as identity primary key,
  league_id uuid not null,
  player_id uuid not null,
  ref text not null,
  amount integer not null,
  created_at timestamptz not null default now(),
  foreign key (league_id, player_id) references members(league_id, player_id) on delete cascade,
  unique (league_id, player_id, ref)
);

create table bets (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null,
  player_id uuid not null,
  season integer not null,
  round integer not null,
  session text not null check (session in ('quali', 'sprint', 'race')),
  legs jsonb not null,
  stake integer not null check (stake > 0),
  multiplier double precision not null,
  status text not null default 'open' check (status in ('open', 'won', 'lost', 'void')),
  paid integer not null default 0,
  placed_at timestamptz not null default now(),
  settled_at timestamptz,
  foreign key (league_id, player_id) references members(league_id, player_id) on delete cascade
);
create index bets_by_session on bets (league_id, round, session);
create index bets_open on bets (league_id) where status = 'open';

create table sessions_done (
  league_id uuid not null references leagues(id) on delete cascade,
  round integer not null,
  session text not null,
  settled_at timestamptz not null default now(),
  primary key (league_id, round, session)
);

create table hands (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null,
  player_id uuid not null,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  foreign key (league_id, player_id) references members(league_id, player_id) on delete cascade,
  unique (league_id, player_id)
);

create table season_cache (
  season integer primary key,
  data jsonb not null,
  fetched_at timestamptz not null default now()
);

-- Only the game server may touch these tables. With row level security on and no
-- policies, Supabase's public API can neither read nor write them.
alter table players enable row level security;
alter table leagues enable row level security;
alter table members enable row level security;
alter table ledger enable row level security;
alter table bets enable row level security;
alter table sessions_done enable row level security;
alter table hands enable row level security;
alter table season_cache enable row level security;
