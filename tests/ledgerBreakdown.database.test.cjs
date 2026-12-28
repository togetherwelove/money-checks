const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const { modules, currencyMock } = require("./annualReportHelpers.cjs");

const book = "00000000-0000-4000-8000-000000000001";
const user = "00000000-0000-4000-8000-000000000002";
const app = (supabase) =>
  modules({
    "src/lib/supabase.ts": { supabase },
    "src/lib/performanceTrace.ts": { createPerformanceTrace: () => () => {} },
    "src/lib/currencyPreference.ts": currencyMock,
    "src/lib/ledgerEntryPhotoAttachments.ts": {},
  });

test("five years of data are aggregated in one authorized response and include the last day", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const sql = readFileSync(
    join(__dirname, "../supabase/migrations/202612270002_ledger_breakdown.sql"),
    "utf8",
  );
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;
 create function auth.uid() returns uuid language sql as $$select '${user}'::uuid$$;
 create function private.is_book_member(uuid) returns boolean language sql as $$select $1='${book}'::uuid$$;
 create table profiles(id uuid primary key,display_name text);
 insert into profiles values('${user}','작성자');
 create table ledger_entries(book_id uuid,user_id uuid,target_member_id uuid,amount int,category_id text,category text,entry_type text,occurred_on date);
 insert into ledger_entries select '${book}', '${user}',null, case when n=1 then 10000 else 1000 end,
 n::text,case when d='2026-12-31' then '새 분류' else '옛 분류' end,case when n=1 then 'income' else 'expense' end,d::date
 from generate_series('2022-01-01'::date,'2026-12-31'::date,interval '1 day') as d cross join generate_series(1,10) as n;
 ${sql}`);
  let calls = 0;
  const load = app({
    rpc(name, params) {
      assert.equal(name, "get_ledger_breakdown");
      calls++;
      return {
        abortSignal() {
          return this;
        },
        async returns() {
          return (await db.query("select get_ledger_breakdown($1) as data", [params.p_book]))
            .rows[0];
        },
      };
    },
  });
  const { fetchLedgerBreakdown } = load("src/lib/ledgerEntries.ts");
  const { buildOverallInsights } = load("src/utils/monthlyInsights.ts");
  const { signal } = new AbortController();
  const data = await fetchLedgerBreakdown(book, signal);
  assert.equal(calls, 1);
  assert.equal(data.length, 20);
  const result = buildOverallInsights(data);
  assert.equal(result.memberExpenses[0].amount, 16434000);
  assert.equal(result.memberExpenses[0].memberName, "작성자");
  assert.equal(result.memberIncomes[0].amount, 18260000);
  assert.equal(
    result.categoryExpenses.reduce((a, x) => a + x.amount, 0),
    16434000,
  );
  assert.ok(result.categoryExpenses.every((x) => x.category === "새 분류"));
  await assert.rejects(fetchLedgerBreakdown(user, signal), /Book unavailable/);
});

test("month reads respect actual server caps and never accept missing or repeated pages", async () => {
  const all = Array.from({ length: 1220 }, (_, i) => ({
    id: String(i),
    occurred_on: "2026-09-01",
    entry_type: "expense",
    metadata: {},
  }));
  let mode = "ok",
    calls = 0;
  const load = app({
    rpc(_name, _params, options) {
      assert.equal(options.count, "exact");
      return {
        order() {
          return this;
        },
        range(from, to) {
          this.from = from;
          this.to = to;
          return this;
        },
        async returns() {
          calls++;
          const start = mode === "duplicate" ? 0 : this.from;
          const rows =
            mode === "short" && start > 0
              ? []
              : all.slice(start, Math.min(start + 200, this.to + 1));
          return { data: rows, count: all.length };
        },
      };
    },
  });
  const { fetchLedgerEntriesSummary } = load("src/lib/ledgerEntries.ts");
  const read = () => fetchLedgerEntriesSummary(book, "2026-06-01", "2026-09-30");
  const data = await read();
  assert.equal(data.length, 1220);
  assert.equal(calls, 7);
  mode = "short";
  await assert.rejects(read(), /Incomplete/);
  mode = "duplicate";
  await assert.rejects(read(), /Repeated/);
});
