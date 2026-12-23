-- =============================================================================
-- Migration 0003: Fail-Closed PostgreSQL RLS & Multi-Tenant Isolation
-- =============================================================================
-- Server-side PostgreSQL sessions set:
--   SELECT set_config('app.current_user_id', '<uuid>', true);
-- within each transaction. Policies evaluate against public.memberships and
-- fail closed (deny all rows) when app.current_user_id is unset or invalid.

create schema if not exists app_security;

create or replace function app_security.current_app_user_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.current_user_id', true), '')::uuid;
$$;

create or replace function app_security.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app_security
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = p_org_id
      and m.user_id = app_security.current_app_user_id()
      and m.status = 'active'
  );
$$;

create or replace function app_security.is_org_writer(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app_security
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = p_org_id
      and m.user_id = app_security.current_app_user_id()
      and m.status = 'active'
      and m.role in ('owner', 'admin', 'agronomist', 'operator')
  );
$$;

create or replace function app_security.is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app_security
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = p_org_id
      and m.user_id = app_security.current_app_user_id()
      and m.status = 'active'
      and m.role in ('owner', 'admin')
  );
$$;

-- Enable RLS on all tenant-scoped tables
do $$
declare
  tbl text;
  tenant_tables text[] := array[
    'farms', 'fields', 'field_boundaries', 'crop_seasons',
    'satellite_scenes', 'vegetation_indices', 'weather_observations',
    'soil_observations', 'field_inspections', 'recommendations',
    'ai_reports', 'ai_conversations', 'ai_messages',
    'processing_jobs', 'subscriptions', 'usage_records'
  ];
begin
  foreach tbl in array tenant_tables loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('alter table public.%I force row level security', tbl);
    execute format('drop policy if exists tenant_select on public.%I', tbl);
    execute format('drop policy if exists tenant_insert on public.%I', tbl);
    execute format('drop policy if exists tenant_update on public.%I', tbl);
    execute format('drop policy if exists tenant_delete on public.%I', tbl);
    execute format('create policy tenant_select on public.%I for select using (app_security.is_org_member(organization_id))', tbl);
    execute format('create policy tenant_insert on public.%I for insert with check (app_security.is_org_writer(organization_id))', tbl);
    execute format('create policy tenant_update on public.%I for update using (app_security.is_org_writer(organization_id)) with check (app_security.is_org_writer(organization_id))', tbl);
    execute format('create policy tenant_delete on public.%I for delete using (app_security.is_org_admin(organization_id))', tbl);
  end loop;
end $$;

-- Organizations & memberships
alter table public.organizations enable row level security;
alter table public.organizations force row level security;
drop policy if exists org_select on public.organizations;
create policy org_select on public.organizations for select using (app_security.is_org_member(id));
drop policy if exists org_update on public.organizations;
create policy org_update on public.organizations for update using (app_security.is_org_admin(id)) with check (app_security.is_org_admin(id));

alter table public.memberships enable row level security;
alter table public.memberships force row level security;
drop policy if exists membership_select on public.memberships;
create policy membership_select on public.memberships for select using (
  user_id = app_security.current_app_user_id() or app_security.is_org_admin(organization_id)
);
drop policy if exists membership_manage on public.memberships;
create policy membership_manage on public.memberships for all using (app_security.is_org_admin(organization_id))
  with check (app_security.is_org_admin(organization_id));

-- Users (self-only read/update)
alter table public.users enable row level security;
alter table public.users force row level security;
drop policy if exists user_self_select on public.users;
create policy user_self_select on public.users for select using (id = app_security.current_app_user_id());
drop policy if exists user_self_update on public.users;
create policy user_self_update on public.users for update using (id = app_security.current_app_user_id())
  with check (id = app_security.current_app_user_id());

-- Audit logs (org admins read-only; append via trusted server role)
alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;
drop policy if exists audit_select on public.audit_logs;
create policy audit_select on public.audit_logs for select using (
  organization_id is not null and app_security.is_org_admin(organization_id)
);

-- Knowledge base: shared reviewed documents (organization_id is null) OR org-owned
alter table public.knowledge_documents enable row level security;
alter table public.knowledge_documents force row level security;
drop policy if exists kd_select on public.knowledge_documents;
create policy kd_select on public.knowledge_documents for select using (
  (organization_id is null and is_reviewed = true) or app_security.is_org_member(organization_id)
);

alter table public.knowledge_chunks enable row level security;
alter table public.knowledge_chunks force row level security;
drop policy if exists kc_select on public.knowledge_chunks;
create policy kc_select on public.knowledge_chunks for select using (
  organization_id is null or app_security.is_org_member(organization_id)
);

-- Vector search helper wrapped in public schema (tenant-aware, SQL-injection safe)
create or replace function public.match_knowledge_chunks_v2(
  p_org_id uuid,
  p_query_embedding vector(1024),
  p_match_count integer default 5
)
returns table (
  chunk_id uuid,
  document_id uuid,
  content text,
  similarity double precision
)
language sql
stable
set search_path = public, extensions, app_security
as $$
  select
    kc.id as chunk_id,
    kc.document_id,
    kc.content,
    1 - (kc.embedding <=> p_query_embedding) as similarity
  from public.knowledge_chunks kc
  join public.knowledge_documents kd on kd.id = kc.document_id
  where (
    (kc.organization_id is null and kd.is_reviewed = true)
    or (kc.organization_id = p_org_id and app_security.is_org_member(p_org_id))
  )
  and kc.embedding is not null
  order by kc.embedding <=> p_query_embedding
  limit greatest(1, least(coalesce(p_match_count, 5), 25));
$$;
