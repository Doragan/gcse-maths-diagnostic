-- Disk IO diagnosis — paste into the Supabase SQL editor, one block at a time.
--
-- Written in response to the "depleting its Disk IO Budget" warning
-- (2026-09-17). The point of this file is that the *repo* cannot answer the
-- question: our tables are small (36k analytics_events, 2.3k practice_attempts,
-- 1.8k questions), so the cause is either memory pressure on a small compute
-- instance or a query doing far more IO than its result size suggests. Both are
-- only visible from inside the database.
--
-- Note on the numbers: every pg_stat_* counter below is cumulative since the
-- last stats reset, NOT a rate. Ratios between rows are the signal; absolute
-- values only mean something next to pg_postmaster_start_time().


-- 1. Cache hit rate. The headline number. Anything below ~0.99 on a database
--    this small means the working set is being evicted and re-read from disk,
--    which IS the disk IO we are being billed for.
select
  sum(heap_blks_hit)  as cache_hits,
  sum(heap_blks_read) as disk_reads,
  round(sum(heap_blks_hit)::numeric
        / nullif(sum(heap_blks_hit) + sum(heap_blks_read), 0), 4) as hit_ratio
from pg_statio_all_tables
where schemaname in ('public', 'auth', 'storage');


-- 2. Where the physical reads actually are, per table, including TOAST
--    (question SVGs and analytics `properties` live in TOAST, and TOAST reads
--    are invisible in the main heap counters).
select
  schemaname || '.' || relname as table_name,
  pg_size_pretty(pg_total_relation_size(relid)) as total_size,
  heap_blks_read, heap_blks_hit,
  idx_blks_read,  idx_blks_hit,
  coalesce(toast_blks_read, 0) as toast_blks_read,
  round(heap_blks_read::numeric / nullif(heap_blks_read + heap_blks_hit, 0), 4) as heap_miss_ratio
from pg_statio_all_tables
where schemaname in ('public', 'auth', 'storage')
order by heap_blks_read + idx_blks_read + coalesce(toast_blks_read, 0) desc
limit 25;


-- 3. Sequential scans and write churn. A high seq_scan on `questions` would
--    confirm the array-overlap pool query (app/practice/question/[id]/page.tsx
--    fetchQuestionPool: `.overlaps('skill_ids', ...)`) has no GIN index to use.
--    High n_dead_tup with an old last_autovacuum means bloat — repeated
--    autovacuum passes are themselves a steady IO cost.
select
  relname,
  seq_scan, seq_tup_read,
  idx_scan,
  n_tup_ins, n_tup_upd, n_tup_del, n_dead_tup,
  last_autovacuum, last_autoanalyze
from pg_stat_user_tables
order by seq_tup_read desc
limit 25;


-- 4. The statements doing the IO. shared_blks_read is physical reads;
--    shared_blks_written/dirtied is what the checkpointer then has to flush.
--    (pg_stat_statements is pre-installed on Supabase.)
select
  round(total_exec_time)         as total_ms,
  calls,
  round(mean_exec_time::numeric, 1)       as mean_ms,
  shared_blks_read,
  shared_blks_dirtied,
  shared_blks_written,
  temp_blks_read + temp_blks_written as temp_blks,   -- spills to disk: work_mem too small
  left(regexp_replace(query, '\s+', ' ', 'g'), 140) as query
from pg_stat_statements
order by shared_blks_read desc
limit 20;

-- ...and the same list ordered by time, which catches cached-but-expensive work.
select
  round(total_exec_time) as total_ms, calls, round(mean_exec_time::numeric, 1) as mean_ms,
  left(regexp_replace(query, '\s+', ' ', 'g'), 140) as query
from pg_stat_statements
order by total_exec_time desc
limit 20;


-- 5. Do the indexes our hot queries need actually exist? `questions` and
--    `practice_attempts` were created before the migrations directory existed,
--    so the repo cannot say. Expected, for app/practice, app/skills, app/student:
--      practice_attempts (student_id)          -- whole-history fetch per session
--      practice_attempts (student_id, attempted_at desc)
--      questions using gin (skill_ids)         -- the `overlaps` pool query
--      questions (is_published)
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('practice_attempts', 'questions', 'analytics_events',
                    'students', 'assignment_attempts', 'exam_sessions')
order by tablename, indexname;


-- 6. Indexes nothing reads. Every one of these still costs a write on every
--    insert — analytics_events takes ~1,500 inserts a day and carries three.
select
  relname as table_name,
  indexrelname as index_name,
  idx_scan,
  pg_size_pretty(pg_relation_size(indexrelid)) as size
from pg_stat_user_indexes
where idx_scan = 0
order by pg_relation_size(indexrelid) desc;


-- 7. Context for all of the above: how long these counters have been running,
--    and how much memory the instance actually has to cache with.
select pg_postmaster_start_time() as stats_since_approx,
       current_setting('shared_buffers')    as shared_buffers,
       current_setting('work_mem')          as work_mem,
       current_setting('effective_cache_size') as effective_cache_size;


-- 8. WAL-side IO. An inactive replication slot pins WAL indefinitely; a short
--    archive_timeout forces a segment switch (and a full segment write) on a
--    timer regardless of how little was written.
select slot_name, slot_type, active, wal_status,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) as retained_wal
from pg_replication_slots;

select current_setting('wal_level')       as wal_level,
       current_setting('archive_timeout') as archive_timeout,
       current_setting('full_page_writes') as full_page_writes;

select pg_size_pretty(sum(size)) as wal_dir_size from pg_ls_waldir();


-- 9. Total database size, for the record.
select pg_size_pretty(pg_database_size(current_database())) as db_size;


-- ─────────────────────────────────────────────────────────────────────────────
-- 10. WRITE-SIDE IO. Added after block 1 came back with a 1.0000 hit ratio and
--     3 physical reads since 31 March: this instance does essentially no read
--     IO, so the budget is going on writes. These are the counters for that.
-- ─────────────────────────────────────────────────────────────────────────────

show server_version;   -- picks which of the two checkpoint queries below to run


-- 10a. WAL volume. wal_fpi (full-page images) is the one to watch: each is an
--      entire 8kB page written to WAL because the page was touched for the
--      first time after a checkpoint. A trickle of single-row inserts spread
--      across many pages and many checkpoints writes far more WAL than the
--      data itself. wal_bytes / uptime is your actual sustained write rate.
select
  wal_records, wal_fpi,
  pg_size_pretty(wal_bytes) as wal_bytes,
  pg_size_pretty((wal_bytes / greatest(extract(epoch from now() - pg_postmaster_start_time()), 1))::bigint) || '/s'
    as wal_per_second_avg,
  wal_buffers_full,          -- >0 means WAL is being flushed by backends
  wal_write, wal_sync,
  round(wal_sync_time)  as wal_sync_ms,
  round(wal_write_time) as wal_write_ms,
  stats_reset
from pg_stat_wal;


-- 10b. Checkpoints. On PG <17. Frequent `requested` checkpoints (rather than
--      `timed`) means max_wal_size is being hit — each one forces a full flush
--      of dirty buffers and a fresh round of full-page writes.
select checkpoints_timed, checkpoints_req,
       round(checkpoint_write_time) as ckpt_write_ms,
       round(checkpoint_sync_time)  as ckpt_sync_ms,
       buffers_checkpoint, buffers_clean, buffers_backend, buffers_backend_fsync,
       stats_reset
from pg_stat_bgwriter;

-- 10b (PG 17+): the same counters, moved to pg_stat_checkpointer.
-- select num_timed, num_requested, restartpoints_done,
--        round(write_time) as write_ms, round(sync_time) as sync_ms,
--        buffers_written, stats_reset
-- from pg_stat_checkpointer;


-- 10c. Temp files — direct, uncached disk IO. work_mem here is only 2184kB, so
--      any sort or hash aggregate over a few tens of thousands of rows spills.
--      Candidates: the `order by attempted_at` over all practice_attempts in
--      /api/admin/usage, and the daily analytics scans in the cron routes.
select datname, temp_files,
       pg_size_pretty(temp_bytes) as temp_bytes,
       blks_read, blks_hit, tup_returned, tup_fetched,
       stats_reset
from pg_stat_database
where datname = current_database();


-- 10d. Which statements dirty pages and spill to disk (the write-side twin of
--      block 4, which ranked by reads and found none).
select
  calls,
  shared_blks_dirtied,
  shared_blks_written,
  temp_blks_read + temp_blks_written as temp_blks,
  round(total_exec_time)   as total_ms,
  round(mean_exec_time::numeric, 1) as mean_ms,
  left(regexp_replace(query, '\s+', ' ', 'g'), 140) as query
from pg_stat_statements
order by shared_blks_dirtied + shared_blks_written + temp_blks_written desc
limit 20;


-- 10e. Autovacuum pressure. Every pass rewrites pages and writes WAL. A table
--      with high n_tup_upd/n_tup_del churn or a large n_dead_tup that never
--      settles is paying that cost repeatedly.
select relname,
       n_tup_ins, n_tup_upd, n_tup_del, n_dead_tup, n_live_tup,
       autovacuum_count, autoanalyze_count, last_autovacuum
from pg_stat_all_tables
where schemaname in ('public', 'auth', 'storage')
  and (autovacuum_count > 0 or n_dead_tup > 0)
order by autovacuum_count desc
limit 25;


-- 10f. THE query. Ranked purely by temp-file writes, which block 10c measured
--      at 211 GB across 110,795 files since 12 Feb. `rows / calls` says how
--      much each call actually hands back, so a small result next to a large
--      temp_blks_written is a query whose intermediate step is the problem,
--      not its output.
select
  calls,
  temp_blks_written,
  pg_size_pretty(temp_blks_written * 8192::bigint) as temp_written,
  pg_size_pretty((temp_blks_written * 8192 / greatest(calls, 1))::bigint) as temp_per_call,
  rows / greatest(calls, 1) as rows_per_call,
  round(mean_exec_time::numeric, 1) as mean_ms,
  left(regexp_replace(query, '\s+', ' ', 'g'), 200) as query
from pg_stat_statements
where temp_blks_written > 0
order by temp_blks_written desc
limit 20;


-- ═════════════════════════════════════════════════════════════════════════════
-- WHERE THIS GOT TO (2026-09-17) — cause NOT yet established
--
-- Ruled out, measured:
--   * Read IO. Cache hit ratio 1.0000, 3 physical heap reads since 31 Mar,
--     blks_read 1,739 against 153M hits (blocks 1, 10c).
--   * WAL / write volume. 466 MB of WAL in total, 33 bytes/s average (10a).
--   * Data volume. 36k analytics_events, 2.3k practice_attempts, 1.8k
--     questions, 85 students. Nothing here is big.
--   * Memory pressure. shared_buffers 224 MB on Micro (1 GB RAM), and with a
--     perfect hit ratio nothing is being evicted.
--
-- The one large number is temp files: 211 GB across 110,795 files since the
-- 12 Feb stats reset (10c). But pg_stat_statements has stats_reset = 31 Mar
-- with dealloc = 0 — complete, no evictions — and the ONLY statements in it
-- that have ever spilled are two PostgREST schema-cache introspection calls:
-- 361 calls, 9104 kB temp per call, 3.2 GB total, ~2.1 calls/day. That is
-- ~18 MB/day, which cannot be the drain.
--
-- So ~208 GB of the temp total is either (a) from 12 Feb – 31 Mar, i.e. stale
-- history the lifetime counter cannot separate out, or (b) from work
-- pg_stat_statements does not track — a statement cancelled by
-- statement_timeout AFTER spilling is the main candidate, since failed
-- statements are not recorded.
--
-- NOTE: an earlier version of this file concluded the introspection query was
-- the whole drain, by assuming ~5 temp files per call and matching 22,000
-- calls to 211 GB. dealloc = 0 disproves that: there were only 361 calls.
--
-- If the delta below is flat, Postgres is doing almost no disk IO of any kind,
-- and the drain is outside the database process — other services on the same
-- instance (the log shipper is the usual one, and log volume tracks request
-- volume, which stepped up ~5x on 8 Sep). The dashboard's hourly Disk IO chart
-- is then the instrument: it shows WHEN, which separates cron-driven spikes
-- (16:00, 06:00, 03:00 UTC daily; Sat 10:00) from traffic-shaped load.
-- ═════════════════════════════════════════════════════════════════════════════

-- NEXT STEP: the current temp-file rate. Run this now, again in an hour, and
-- again tomorrow. The DELTA is the only meaningful figure — the totals are
-- lifetime since 12 Feb and cannot be time-sliced.
select now(),
       temp_files,
       pg_size_pretty(temp_bytes) as temp_bytes,
       blks_read,
       stats_reset
from pg_stat_database
where datname = current_database();

-- Context for the delta: reloads are DDL-driven, so a migration run inflates
-- it. These event triggers are enabled ('O'), confirmed 2026-09-17.
--   select evtname, evtevent, evtenabled from pg_event_trigger
--   where evtname like 'pgrst%';

-- HELD, not applied: raising work_mem (default here is 2184 kB) would stop the
-- 9 MB introspection spill, but at ~2 calls/day that is ~18 MB/day and not
-- worth the per-connection memory on a 1 GB instance. Reconsider only if the
-- delta above shows temp files climbing AND 10f attributes them.
--   alter role authenticator set work_mem = '16MB';   -- undo: ... reset work_mem;


-- ═════════════════════════════════════════════════════════════════════════════
-- ADDENDUM (2026-09-17, 19:25 and 20:14 UTC) — the delta came back CLIMBING
--
--   19:25  temp_files 110,818   blks_read 1,739
--   20:14  temp_files 110,875   blks_read 1,739
--
-- 57 files in 49 minutes ≈ 70/hour ≈ 1,675/day; at the ~1.9 MB average that
-- is ~3 GB/day. So the temp total is NOT stale history — spilling is live.
-- And pg_stat_statements accounts for ~2.1 introspection calls/day, so ~1,665
-- files/day come from statements it never records. blks_read did not move at
-- all: still no read IO.
--
-- What is not recorded by pg_stat_statements: statements that fail or are
-- cancelled (statement_timeout) AFTER they have already spilled. That is the
-- leading candidate — but ~70/hour of failing queries should be visible as
-- PostgREST errors, which we are not seeing, so it is not a comfortable fit.
--
-- STILL UNEXAMINED: block 8 was never actually run (the reply came back as the
-- SQL text, no rows). It is also the one hypothesis that would explain IO with
-- no statement to attribute it to: wal_level is `logical` on Supabase, so
-- Realtime's replication slot decodes every change whether or not anything
-- subscribes. Block 8 was missing the counter for that — pg_stat_replication_slots
-- below. Run 11 before anything else.
-- ═════════════════════════════════════════════════════════════════════════════

-- 11a. Logical-decoding spills. spill_bytes is work the reorder buffer pushed
--      to disk; these files live under pg_replslot and may not be counted in
--      pg_stat_database.temp_files at all, which would explain the gap.
select slot_name, spill_txns, spill_count,
       pg_size_pretty(spill_bytes) as spill_bytes,
       total_txns, total_bytes, stats_reset
from pg_stat_replication_slots;

-- 11b. The slots themselves (block 8, which never ran). An inactive slot with
--      growing retained_wal is pure waste — we have no realtime subscriptions
--      anywhere in the app.
select slot_name, slot_type, active, wal_status,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) as retained_wal
from pg_replication_slots;

select current_setting('wal_level') as wal_level,
       current_setting('archive_timeout') as archive_timeout;

-- 11c. The current rate, three weeks on. The 2026-09-17 figure was ~70/hour,
--      measured while the autumn ad campaign was running; that campaign ended
--      2026-10-10, so request-driven load is about to drop regardless.
select now(), temp_files, pg_size_pretty(temp_bytes) as temp_bytes, blks_read
from pg_stat_database where datname = current_database();


-- ═════════════════════════════════════════════════════════════════════════════
-- ADDENDUM 2 (2026-10-10, 18:30 UTC) — the rate is real, and too small to matter
--
--                 17 Sep 20:14   10 Oct 18:30      rate
--   temp_files        110,875        151,688   +40,813 = 74/hour = 1,780/day
--   temp_bytes         211 GB         327 GB   +116 GB = 5.1 GB/day (~2.9 MB/file)
--   blks_read           1,739          1,740   +1 physical read in 23 DAYS
--
-- So spilling is sustained, not a burst. But do the arithmetic that settles it:
--   5.1 GB/day  = 60 kB/s      vs Micro's 11 MB/s baseline  = 0.5%
--   ~7 writes/s + read-back ≈ 15 IOPS  vs 500 IOPS baseline = ~3%
-- Averaged, the temp files CANNOT deplete the IO budget. They would have to be
-- arriving in tight bursts to do it, and nothing here shows that.
--
-- Which means the database is largely innocent: no read IO, 33 bytes/s of WAL,
-- temp load at 3% of baseline IOPS. Four rounds of Postgres counters all point
-- the same way. The hourly Disk IO chart (dashboard → reports/database) is now
-- the right instrument, because it shows WHEN — steady vs cron-clustered
-- (03:00/06:00/16:00 UTC) vs request-shaped (UK afternoons).
--
-- WORKING CONCLUSION: most likely a transient burst that has already recovered —
-- the 13–15 Sep migration batch (schools / invitations / RLS), where every DDL
-- statement fires a 9 MB PostgREST re-introspection. No further Supabase warning
-- is known to have arrived since 17 Sep, and nothing user-facing has shown up.
-- Treat as closed-unless-it-recurs. Do NOT upgrade compute for this.
--
-- If it recurs, in order: (1) the hourly chart, (2) blocks 11a/11b — still never
-- run, and still the only clean explanation for IO with no statement behind it,
-- (3) the definitive instrument, which logs every temp file WITH its statement:
--      alter database postgres set log_temp_files = 0;   -- new connections
--      ... read Logs → Postgres for "temporary file: path ... size ..." ...
--      alter database postgres reset log_temp_files;
-- ═════════════════════════════════════════════════════════════════════════════


-- ═════════════════════════════════════════════════════════════════════════════
-- ADDENDUM 3 (2026-10-10, later) — WARNINGS ARE STILL ARRIVING
--
-- Addendum 2's "transient burst, closed unless it recurs" was WRONG. It has
-- recurred, repeatedly. The arithmetic in addendum 2 still holds, though: the
-- temp files are ~3% of baseline IOPS and cannot be the drain. So the IO is
-- coming from somewhere no counter in this file can see.
--
-- THE GAP IN EVERYTHING ABOVE: block 1 "ruled out memory pressure" using the
-- Postgres buffer cache hit ratio. That is the wrong instrument. A perfect hit
-- ratio means Postgres is not re-reading ITS OWN pages — it says nothing about
-- the OS swapping. This instance has 1 GB of RAM shared between Postgres (224 MB
-- of it in shared_buffers), PostgREST, GoTrue, Realtime, Storage, Kong,
-- Supavisor and the log shipper. If the box is swapping, that is disk IO no
-- Postgres counter will ever attribute, which matches everything measured here:
-- sustained IO, no statement behind it, no reads, no WAL. Swap is also the FIRST
-- cause Supabase's own troubleshooting guide lists.
--
-- NEXT, in order (the first two are dashboard, not SQL — SQL has been exhausted):
--   1. Database Health → Memory usage + SWAP. Non-zero active swap = the answer.
--   2. The hourly Disk IO chart: steady vs spiky, and if spiky, clustered when.
--   3. Blocks 11a/11b above — STILL never run, still the only database-side
--      hypothesis left (logical decoding spills land under pg_replslot, where
--      pg_stat_database.temp_files may not count them).
--   4. alter database postgres set log_temp_files = 0;  -- names each statement
--      ... read Logs → Postgres, then: alter database postgres reset log_temp_files;
--
-- LIKELY OUTCOME: compute → Small (2 GB RAM, 22 MB/s, 1,000 IOPS). If the box is
-- swapping, that is the fix and not a workaround — 1 GB cannot hold those
-- services plus a 224 MB buffer pool. There is no code-level fix waiting here:
-- the app's queries were cleared in blocks 1–10f.
-- ═════════════════════════════════════════════════════════════════════════════


-- ═════════════════════════════════════════════════════════════════════════════
-- ADDENDUM 4 (2026-10-13) — dashboard read, and TWO CORRECTIONS. Case closed.
--
-- CORRECTION 1: the project is on the FREE plan, i.e. Nano compute — baseline
--   5 MB/s and 250 IOPS, HALF what every calculation above assumed. I inferred
--   "Micro" from shared_buffers = 224 MB instead of reading the plan badge.
--   Redo the temp-file arithmetic on the real baseline: 5.1 GB/day = 60 kB/s
--   = ~1.2% of throughput, ~15 IOPS = ~6% of 250. Still not the drain, but
--   twice the share, and it explains why so little activity registers at all.
--
-- CORRECTION 2: swap, promoted to prime suspect in addendum 3, is DEMOTED.
--   Dashboard shows MEMORY 48%, CPU 12%. The box is not memory-starved.
--
-- WHAT THE PANEL SHOWS (Settings → Infrastructure, 2026-10-13):
--   COMPUTE 48%   CPU 12%   MEMORY 48%   DISK IO 44%   DISK 4% used
--   DATABASE 56.4 MB   WAL 96 MB   SYSTEM 169.2 MB
--   Disk IO trace over Oct 6→13 oscillates ~25–50% and TRENDS DOWN.
--
-- CONCLUSION: there is no bug. Ordinary background activity — analytics inserts,
-- cron, PostgREST re-introspection after migrations, plus Supabase's own
-- services — is a meaningful fraction of a very small free-tier allowance, and
-- bursts cross the threshold that sends the email. The database does almost
-- nothing on disk: 1 physical read in 23 days, 33 bytes/s of WAL, 56 MB total.
--
-- FREE WIN, worth taking regardless: the app has ZERO Realtime subscriptions,
-- but wal_level is `logical` and Realtime runs as a service decoding every
-- change. Database → Replication: remove any tables from the `supabase_realtime`
-- publication. Removes decoding work, a slot, and a service's memory. Blocks
-- 11a/11b would confirm in ten seconds (still never run).
--
-- UPGRADE, if it ever matters: Free → Pro is $25/mo and includes Micro, which
-- doubles the baseline. Not worth it against a 44%-and-falling gauge and ~£4.50/mo
-- of subscription revenue. work_mem on `authenticator` stays HELD.
-- ═════════════════════════════════════════════════════════════════════════════
