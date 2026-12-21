create table requests(id serial primary key, client_key uuid unique not null, title text not null, body text not null,
 state text not null check(state in('submitted','triage_pending','needs_review','approved')), suggestion jsonb, created_at timestamptz default now());
create table jobs(request_id int primary key references requests, status text not null default 'queued', attempts int not null default 0, run_at timestamptz not null default now(), last_error text);
create table reviews(request_id int primary key references requests, reviewer text not null, decision jsonb not null, decided_at timestamptz default now());
create table audit(id serial primary key, request_id int not null references requests, actor text not null, action text not null, at timestamptz default now(), unique(request_id,action));
