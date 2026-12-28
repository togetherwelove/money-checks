const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { PGlite } = require("@electric-sql/pglite");

const migration = (name) =>
  new TextDecoder("utf-8", { fatal: true }).decode(
    readFileSync(join(__dirname, "../supabase/migrations", name + ".sql")),
  );
const book = "00000000-0000-0000-0000-000000000001";
const member = "00000000-0000-0000-0000-000000000002";
const other = "00000000-0000-0000-0000-000000000003";
const schema = `
  create role authenticated;
  create role anon;
  create schema auth;
  create schema private;
  create function auth.uid() returns uuid language sql stable as $$ select '${member}'::uuid $$;
  create table ledger_book_members(book_id uuid,user_id uuid, primary key(book_id,user_id));
  insert into ledger_book_members values ('${book}','${member}');
  create function private.is_book_member(target uuid) returns boolean language sql stable security definer
    set search_path='' as $$ select exists(select 1 from public.ledger_book_members
    where user_id=auth.uid() and book_id=target) $$;
  create table ledger_entries (
    book_id uuid,id uuid primary key,user_id uuid,source_type text,entry_type text,occurred_on date,
    amount numeric(12,2),currency text,content text,category text,category_id text,installment_group_id text,
    installment_months integer,installment_order integer,note text,metadata jsonb,created_at timestamptz,
    updated_at timestamptz,target_member_id uuid);
  create index on ledger_entries(book_id,created_at desc,id desc);
  create index on ledger_entries(book_id,occurred_on);
  create index on ledger_entries(book_id,target_member_id);
  create table profiles(id uuid primary key, display_name text);
  create table ledger_entry_attachments(id uuid, ledger_entry_id uuid, installment_group_id text,receipt_file_id uuid,created_at timestamptz);
  create table receipt_files(id uuid primary key,content_type text,original_filename text,storage_bucket text,storage_path text);
  alter table ledger_entries enable row level security;
  create policy member_access on ledger_entries for select using (private.is_book_member(book_id));
  grant usage on schema auth,private to authenticated;
  grant select on ledger_entries to authenticated;
  insert into ledger_entries(book_id,id,user_id,entry_type,occurred_on,amount,currency,category_id,content,note,created_at,metadata,target_member_id)
    select '${book}',md5(g::text)::uuid,'${member}',case when g%4=0 then 'income' else 'expense' end,
      date '2026-01-01'+g%31,g::numeric/10,case when g%3=0 then 'USD' else 'KRW' end,
      case when g%2=0 then 'food' else 'shop' end,case when g%3=0 then '커피' else '차' end,
      case when g%7=0 then 'Coffee' else '' end,timestamptz '2026-01-01 00:00:00+00'+g*interval '1 second',
      jsonb_build_object('target_member_id',target),target
    from generate_series(1,1205) g
    cross join lateral (select case when g%5=0 then '${other}'::uuid else '${member}'::uuid end as target) m;
  insert into ledger_entries(book_id,id,user_id,entry_type,amount,currency,category_id,occurred_on)
    values ('${other}',md5('hidden')::uuid,'${member}','expense',99999,'KRW','food','2026-01-01');
`;

const aggregate = "select * from public.get_filtered_ledger_totals($1,'KRW',$2,$3,$4,$5,$6,$7)";
const original = `select currency,
    coalesce(sum(amount) filter (where entry_type='expense'),0) expense,
    coalesce(sum(amount) filter (where entry_type='income'),0) income
  from public.get_enriched_ledger_entries_v2($1,$2,$3,$4,null,$5,'created_at',false)
  where ($6::text is null or entry_type=$6)
    and ($7::uuid[] is null or (metadata->>'target_member_id')::uuid=any($7))
  group by currency`;

test("the aggregate matches enriched pages across filters and respects ledger RLS", async () => {
  const db = new PGlite();
  try {
    await db.exec(schema);
    const legacy = migration("202606060004_preserve_ledger_entries_on_account_delete");
    await db.exec(
      legacy.slice(
        legacy.indexOf("create or replace function private.get_enriched_ledger_entries("),
      ),
    );
    await db.exec(migration("202607260002_fix_multi_category_filter_ambiguity"));
    await db.exec(migration("202612150001_filtered_ledger_totals"));
    await db.exec("set role authenticated");
    const totals = async (sql, params) =>
      (await db.query(sql, params)).rows.sort((a, b) => a.currency.localeCompare(b.currency));
    for (const filters of [
      [null, null, null, "", null, null],
      ["2026-01-02", "2026-01-17", ["food", " food ", "shop"], "커피", null, null],
      [null, null, ["food"], "COFFEE", "income", [member]],
      [null, null, [], "1,2", null, [member, other]],
      [null, null, ["shop"], null, "expense", [other]],
      ["2026-01-01", "2026-01-01", null, null, null, null],
      [null, null, null, "no match", null, null],
    ]) {
      const params = [book, ...filters];
      assert.deepEqual(await totals(aggregate, params), await totals(original, params));
    }
    const params = [other, null, null, null, null, null, null];
    assert.deepEqual(await totals(aggregate, params), []);
    await db.exec("reset role; set role anon");
    await assert.rejects(totals(aggregate, [book, ...params.slice(1)]), (e) => e.code === "42501");
  } finally {
    await db.close();
  }
});

test("filtered lists select before paging and revalidate only changed bodies in a five-year ledger", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    schema +
      `
 truncate ledger_entries;
 insert into profiles values ('${member}','동명이인'), ('${other}','동명이인');
 insert into ledger_entries(book_id,id,user_id,entry_type,occurred_on,amount,currency,content,category_id,note,created_at,metadata,target_member_id,updated_at)
 select '${book}',md5(g::text)::uuid,'${member}',case when g%10=1 then 'income' else 'expense' end,
 date '2022-01-01'+g/10,g+1000,'KRW',case when g%3=0 then '커피' else '차' end,
 case when g%2=0 then 'food' else 'shop' end, 'note', timestamptz '2022-01-01'+(g/10)*interval '1 day',
 jsonb_build_object('target_member_id',target),target,timestamptz '2026-01-01'
 from generate_series(0,18259) g cross join lateral
 (select case when g%1000=0 then '${other}'::uuid else '${member}'::uuid end as target) m;`,
  );
  await db.exec(migration("202612270003_ledger_list_page"));
  const { modules } = require("./annualReportHelpers.cjs");
  const calls = [];
  const supabase = {
    rpc(name, p) {
      assert.equal(name, "get_ledger_list_page");
      return {
        abortSignal() {
          return this;
        },
        async returns() {
          const args = [
            p.p_book_id,
            p.p_date_from,
            p.p_date_to,
            p.p_category_ids,
            p.p_search,
            p.p_entry_type,
            p.p_member_ids,
            p.p_include_deleted,
            p.p_ascending,
            p.p_cursor_time,
            p.p_cursor_id,
            p.p_offset,
            p.p_limit,
            JSON.stringify(p.p_known),
          ];
          const data = (
            await db.query(
              "select public.get_ledger_list_page($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) as result",
              args,
            )
          ).rows[0].result;
          calls.push({
            bodies: data.filter((x) => typeof x !== "string").length,
            size: data.length,
          });
          return { data };
        },
      };
    },
  };
  const { fetchLedgerEntriesPage: page } = modules({
    "src/lib/supabase.ts": { supabase },
    "src/lib/performanceTrace.ts": {},
    "src/lib/ledgerEntryPhotoAttachments.ts": {},
  })("src/lib/ledgerEntries.ts");
  const params = { limit: 30, ascending: false, signal: new AbortController().signal };
  await db.exec("set role authenticated");
  const sparse = await page(book, { ...params, entryType: "expense", memberKeys: ["id:" + other] });
  assert.deepEqual(calls, [{ bodies: 19, size: 19 }]);
  assert.equal(sparse.hasMore, false);
  assert.ok(sparse.entries.every((e) => e.targetMemberId === other && e.type === "expense"));
  const search = {
    ...params,
    entryType: "income",
    dateFrom: "2026-12-01",
    dateTo: "2026-12-31",
    categoryIds: ["shop"],
    searchQuery: "커피",
    limit: 4,
  };
  const first = await page(book, search);
  const next = await page(book, { ...search, cursor: first.nextCursor });
  assert.equal(first.nextCursor.offset, 4);
  assert.equal(new Set([...first.entries, ...next.entries].map((e) => e.id)).size, 8);
  assert.ok(
    next.entries.every(
      (e) => e.content === "커피" && e.type === "income" && e.date >= "2026-12-01",
    ),
  );
  const deep = await page(book, { ...params, limit: 1500 });
  assert.equal(deep.entries.length, 1500);
  const more = await page(book, { ...params, cursor: deep.nextCursor });
  assert.equal(new Set([...deep.entries, ...more.entries].map((e) => e.id)).size, 1530);
  const changed = deep.entries[350].id;
  await db.exec(
    `reset role; update ledger_entries set amount=7890, updated_at=now() where id='${changed}'; set role authenticated`,
  );
  const refreshed = await page(book, { ...params, limit: 1500, previousEntries: deep.entries });
  // One changed entry and the previously unseen lookahead row.
  assert.deepEqual(calls.at(-1), { bodies: 2, size: 1501 });
  assert.equal(refreshed.entries[350].amount, 7890);
  assert.equal(refreshed.entries[349], deep.entries[349]);
  await db.exec(`reset role; update profiles set display_name='변경' where id='${other}';
 delete from ledger_entries where id='${changed}'; set role authenticated`);
  const revised = await page(book, { ...params, limit: 1500, previousEntries: refreshed.entries });
  assert.ok(!revised.entries.some((x) => x.id === changed));
  assert.ok(revised.entries.some((x) => x.targetMemberName === "변경"));
  await assert.rejects(page(other, params), /Book unavailable/);
  await db.exec("reset role;set role anon");
  await assert.rejects(page(book, params), (e) => e.code === "42501");
});
