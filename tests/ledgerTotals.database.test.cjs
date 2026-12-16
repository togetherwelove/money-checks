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
