-- Amanz' Alert — accountability loops + private admin metrics.
-- Run after 0011_schedule_jhb_notices.sql.
--
-- An "accountability loop" is one complaint taken all the way through:
--   complaint sent → institution responds (or doesn't) → outcome documented.
-- A documented NON-response is still a completed loop: it is evidence.
--
-- Loops are curated by hand in the Supabase Table Editor, never written by
-- the public app, so the table is private (RLS on, no public policies).

-- ---------------------------------------------------------------------------
-- 1. Accountability loops
-- ---------------------------------------------------------------------------
create table if not exists accountability_loops (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id) on delete set null,
  municipality text,
  suburb text,
  authority_name text,
  channel text not null default 'email'
    check (channel in ('email', 'phone', 'whatsapp', 'in_person', 'letter', 'social', 'other')),
  complaint_sent_at timestamptz not null,
  institution_response text,
  response_at timestamptz,
  outcome text not null default 'pending'
    check (outcome in ('pending', 'acknowledged', 'escalated', 'resolved', 'no_response', 'rejected')),
  evidence_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint accountability_loops_response_after_complaint
    check (response_at is null or response_at >= complaint_sent_at)
);

create index if not exists accountability_loops_sent_idx
  on accountability_loops (complaint_sent_at desc);

comment on table accountability_loops is
  'One row per complaint taken end-to-end. Curated by hand. Private (no public RLS policies).';
comment on column accountability_loops.report_id is
  'Optional: the Amanz'' Alert report this complaint came from.';
comment on column accountability_loops.authority_name is
  'Who the complaint went to, e.g. "Makana Local Municipality" or "DWS Eastern Cape".';
comment on column accountability_loops.channel is
  'email | phone | whatsapp | in_person | letter | social | other';
comment on column accountability_loops.complaint_sent_at is
  'When the complaint was sent. Required.';
comment on column accountability_loops.institution_response is
  'What they said back (paste or summarise). Leave empty if no reply yet.';
comment on column accountability_loops.response_at is
  'When they replied. Leave empty if no reply.';
comment on column accountability_loops.outcome is
  'OPEN: pending | acknowledged | escalated.  CLOSED: resolved | no_response | rejected. '
  'Mark no_response once a reasonable deadline (e.g. 14 days) passes with no reply.';
comment on column accountability_loops.evidence_url is
  'Link to proof: screenshot, sent email, photo of the fixed pipe, etc.';

alter table accountability_loops enable row level security;
-- Intentionally no policies: the public (anon) API can neither read nor write.

create or replace function public.accountability_loops_touch()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists accountability_loops_touch on accountability_loops;
create trigger accountability_loops_touch
  before update on accountability_loops
  for each row execute function public.accountability_loops_touch();

-- ---------------------------------------------------------------------------
-- 2. Internal fingerprints — the founder's own test devices.
--    Reports from these are excluded from the headline metrics so the numbers
--    never overclaim. Add a row per device you test from.
-- ---------------------------------------------------------------------------
create table if not exists internal_fingerprints (
  fingerprint text primary key,
  label text,
  created_at timestamptz not null default now()
);

comment on table internal_fingerprints is
  'Device fingerprints belonging to the team. Excluded from admin_metrics() headline numbers.';

alter table internal_fingerprints enable row level security;
-- Intentionally no policies.

-- ---------------------------------------------------------------------------
-- 3. admin_metrics() — one round trip for the private /admin/metrics page.
--    SECURITY DEFINER so it can count private tables, but it returns ONLY
--    aggregates plus a minimal recent-loops list (no response text, no
--    evidence links, no fingerprints). Safe to expose to the anon role.
-- ---------------------------------------------------------------------------
create or replace function public.admin_metrics()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with
  r_all as (select * from reports),
  r_ext as (
    select r.* from reports r
    where r.reporter_fingerprint is null
       or not exists (
         select 1 from internal_fingerprints i
         where i.fingerprint = r.reporter_fingerprint
       )
  ),
  l as (select * from accountability_loops)
  select jsonb_build_object(
    'generated_at', now(),

    'reports', jsonb_build_object(
      'total_all',        (select count(*) from r_all),
      'total',            (select count(*) from r_ext),
      'open',             (select count(*) from r_ext where resolved_at is null),
      'resolved',         (select count(*) from r_ext where resolved_at is not null),
      'last_7d',          (select count(*) from r_ext where created_at > now() - interval '7 days'),
      'last_30d',         (select count(*) from r_ext where created_at > now() - interval '30 days'),
      'with_photo',       (select count(*) from r_ext where photo_url is not null),
      'corroborated',     (select count(distinct c.report_id)
                             from report_confirmations c
                             join r_ext on r_ext.id = c.report_id
                            where c.kind = 'still_out'),
      'reporters',        (select count(distinct reporter_fingerprint) from r_ext),
      'reporters_all',    (select count(distinct reporter_fingerprint) from r_all),
      'reporters_30d',    (select count(distinct reporter_fingerprint) from r_ext
                            where created_at > now() - interval '30 days'),
      'repeat_reporters', (select count(*) from (
                             select reporter_fingerprint from r_ext
                              where reporter_fingerprint is not null
                              group by reporter_fingerprint
                             having count(*) > 1) x),
      'provinces',        (select count(distinct province) from r_ext
                            where province is not null and province <> 'Unknown'),
      'places',           (select count(distinct (coalesce(municipality, ''), coalesce(suburb, '')))
                             from r_ext),
      'last_report_at',   (select max(created_at) from r_ext)
    ),

    'confirmations', (select count(*) from report_confirmations),

    'complaints', jsonb_build_object(
      'total',                  (select count(*) from complaints_filed),
      'last_30d',               (select count(*) from complaints_filed
                                  where created_at > now() - interval '30 days'),
      'reports_with_complaint', (select count(distinct report_id) from complaints_filed)
    ),

    'authorities', jsonb_build_object(
      'total',          (select count(*) from authorities),
      'municipalities', (select count(*) from authorities where kind = 'municipality'),
      'districts',      (select count(*) from authorities where kind = 'district'),
      'provinces',      (select count(distinct province) from authorities where province is not null),
      'with_email',     (select count(*) from authorities
                          where email_primary is not null and email_primary <> '')
    ),

    'official_notices', jsonb_build_object(
      'total',   (select count(*) from official_notices),
      'last_at', (select max(created_at) from official_notices)
    ),

    'loops', jsonb_build_object(
      'total',       (select count(*) from l),
      'open',        (select count(*) from l where outcome in ('pending', 'acknowledged', 'escalated')),
      'completed',   (select count(*) from l where outcome in ('resolved', 'no_response', 'rejected')),
      'responded',   (select count(*) from l where response_at is not null),
      'resolved',    (select count(*) from l where outcome = 'resolved'),
      'no_response', (select count(*) from l where outcome = 'no_response'),
      'median_response_hours', (
        select round((extract(epoch from
                 percentile_cont(0.5) within group (order by response_at - complaint_sent_at)
               ) / 3600)::numeric, 1)
          from l where response_at is not null)
    ),

    'recent_loops', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.complaint_sent_at desc), '[]'::jsonb)
        from (select complaint_sent_at, response_at, municipality, suburb,
                     authority_name, channel, outcome
                from l
               order by complaint_sent_at desc
               limit 10) x
    ),

    'top_places', (
      select coalesce(jsonb_agg(to_jsonb(p) order by p.reports desc, p.last_at desc), '[]'::jsonb)
        from (select suburb, municipality, province,
                     count(*) as reports, max(created_at) as last_at
                from r_ext
               group by suburb, municipality, province
               order by count(*) desc, max(created_at) desc
               limit 8) p
    )
  );
$$;

revoke all on function public.admin_metrics() from public;
grant execute on function public.admin_metrics() to anon, authenticated, service_role;
