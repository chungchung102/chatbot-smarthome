create table messages (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  role text not null,
  content text not null,
  created_at timestamptz default now()
);
create table leads (
  session_id uuid primary key,
  name text,
  phone text,
  email text,
  note text,
  created_at timestamptz default now()
);
-- Bật RLS, không tạo policy: chỉ server (service role key) đọc/ghi được
alter table messages enable row level security;
alter table leads enable row level security;
