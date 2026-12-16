-- Aggregate statistics only. No ledger rows, query text, IPs, tokens or user identifiers.
-- Compare two samples over the same interval as the Supabase memory and connection charts.
-- Run the two read-only blocks separately. The second needs pg_stat_statements.
begin read only;
set local statement_timeout = '5s';
set local lock_timeout = '500ms';
set local max_parallel_workers_per_gather = 0;

with connections as (
  select
    case when usename in ('authenticator','postgres','supabase_auth_admin','supabase_storage_admin',
                          'supabase_admin','supabase_realtime_admin','supabase_replication_admin')
         then usename::text else 'other' end as service,
    coalesce(state, 'unknown') as state,
    count(*) as connections,
    count(*) filter (where wait_event_type = 'Lock') as lock_waiters,
    count(*) filter (where state = 'idle' and state_change < now() - interval '5 minutes') as idle_5m,
    max(floor(extract(epoch from now() - backend_start))) as oldest_connection_seconds,
    max(floor(extract(epoch from now() - xact_start))) as oldest_transaction_seconds
  from pg_catalog.pg_stat_activity
  where backend_type = 'client backend' and pid <> pg_backend_pid()
  group by 1, 2
), db as (
  select stats_reset, numbackends, sessions, sessions_abandoned, sessions_fatal, sessions_killed,
    xact_commit, xact_rollback, temp_files, temp_bytes, blks_read, blks_hit, deadlocks,
    round(100.0 * blks_hit / nullif(blks_hit + blks_read, 0), 2) as buffer_hit_pct
  from pg_catalog.pg_stat_database where datname = current_database()
), tables as (
  select relid, relname, n_live_tup, n_dead_tup, seq_scan, seq_tup_read, idx_scan, last_autoanalyze
  from pg_catalog.pg_stat_user_tables
  where schemaname = 'public' and relname in (
    'ledger_entries','ledger_book_members','ledger_entry_attachments','entry_notification_reads',
    'personal_assets','personal_asset_valuations','ledger_asset_movements','ledger_book_join_requests'
  )
), indexes as (
  select i.relname, i.indexrelname, i.idx_scan, i.idx_tup_read, i.idx_tup_fetch,
    p.indisvalid, p.indpred is not null as is_partial,
    array(select a.attname from unnest(p.indkey) with ordinality as k(attnum, ord)
          join pg_catalog.pg_attribute a on a.attrelid = p.indrelid and a.attnum = k.attnum
          where k.ord <= p.indnkeyatts order by k.ord) as columns
  from pg_catalog.pg_stat_user_indexes i
  join pg_catalog.pg_index p on p.indexrelid = i.indexrelid
  join tables t on t.relid = i.relid
)
select now() as sampled_at, pg_postmaster_start_time() as server_started,
  (select jsonb_object_agg(name, current_setting(name)) from pg_catalog.pg_settings
    where name in ('max_connections','superuser_reserved_connections','reserved_connections',
      'max_worker_processes','shared_buffers','work_mem','hash_mem_multiplier','maintenance_work_mem',
      'autovacuum_work_mem','autovacuum_max_workers','idle_in_transaction_session_timeout',
      'temp_buffers','idle_session_timeout','max_parallel_workers_per_gather')) as settings,
  (select jsonb_agg(c order by c.connections desc) from connections c) as client_sessions,
  (select to_jsonb(d) from db d) as database_stats,
  (select jsonb_agg(to_jsonb(t) - 'relid' order by t.relname) from tables t) as table_stats,
  (select jsonb_agg(i order by i.relname, i.indexrelname) from indexes i) as index_stats;
rollback;

-- Normalized statement families only. Counters are cumulative, not per-request RAM.
begin read only;
set local statement_timeout = '5s';
set local lock_timeout = '500ms';
set local search_path = pg_catalog, extensions, public;
with workload as (
  select case
    when query like '%pg_stat_statements%' then 'diagnostics'
    when query like '%get_filtered_ledger_totals%' then 'filtered totals'
    when query like '%get_enriched_ledger_entries_v2%' then 'filtered pages'
    when query like '%get_enriched_ledger_entries%' then 'entry details'
    when query like '%get_ledger_app_bootstrap%' then 'bootstrap'
    when query like '%get_ledger_widget_summary%' then 'widget summary'
    when query like '%get_ledger_entry_summaries%' then 'calendar or charts'
    when query like '%get_ledger_book_total_summary%' then 'summary'
    when query like '%get_notification_badge_state%' then 'badges'
    when query like '%mark_entry_notifications_read%' then 'entry reads'
    when query like '%ledger_asset_movements%' or query like '%personal_asset_valuations%' then 'assets'
    when query like '%list_changes%' or query like '%apply_rls%' then 'realtime'
    else 'other' end as family,
    calls, rows, total_exec_time, max_exec_time, shared_blks_read, shared_blks_hit,
    temp_blks_written, temp_blks_read
  from pg_stat_statements
  where dbid = (select oid from pg_database where datname = current_database()) and toplevel
)
select family, sum(calls) as calls, sum(rows) as rows,
  round(sum(total_exec_time)::numeric, 1) as total_ms,
  round(sum(total_exec_time)::numeric / nullif(sum(calls), 0), 2) as mean_ms,
  round(max(max_exec_time)::numeric, 1) as max_ms,
  sum(shared_blks_read) as blocks_read, sum(shared_blks_hit) as blocks_hit,
  sum(temp_blks_written) as temp_written, sum(temp_blks_read) as temp_read
from workload group by family order by total_ms desc;
rollback;
