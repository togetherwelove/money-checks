const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { PGlite } = require("@electric-sql/pglite");

test("push totals match app reads across books, individual entries and pending requests", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const [owner, editor, book, second, first] = Array.from({ length: 5 }, () => randomUUID());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create schema private;
    grant usage on schema public, auth to anon, authenticated, service_role;
    alter default privileges in schema public grant select on tables to anon, authenticated, service_role;
    create function auth.uid() returns uuid language sql stable as
      $$ select current_setting('test.user_id')::uuid $$;
    create table auth.users(id uuid primary key);
    create table ledger_books(id uuid primary key);
    create table ledger_book_members(
      user_id uuid, book_id uuid, role text, created_at timestamptz default now(),
      primary key (user_id, book_id)
    );
    create function public.is_book_member(target uuid) returns boolean language sql stable as $$
      select exists (select from public.ledger_book_members where user_id=auth.uid() and book_id=target)
    $$;
    create table ledger_entries(
      id uuid primary key default gen_random_uuid(), book_id uuid, user_id uuid, created_at timestamptz
    );
    create table ledger_book_join_requests(book_id uuid, status text, created_at timestamptz);
  `);
  for (const name of [
    "202607230001_add_notification_badge_read_states",
    "202610030001_add_entry_notification_reads",
    "202701010001_push_notification_badge_counts",
  ]) {
    const bytes = readFileSync(join(__dirname, "../supabase/migrations", name + ".sql"));
    await db.exec(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  }

  await db.exec(`
    insert into auth.users values ('${owner}'), ('${editor}');
    insert into ledger_books values ('${book}'), ('${second}');
    insert into ledger_book_members(user_id,book_id,role) values
      ('${owner}','${book}','owner'), ('${editor}','${book}','editor'),
      ('${owner}','${second}','editor'), ('${editor}','${second}','owner');
    update notification_badge_read_states set last_read_at='2026-01-01';
    insert into ledger_entries values ('${first}','${book}','${editor}','2026-02-01');
    insert into ledger_entries(book_id,user_id,created_at) values
      ('${book}','${editor}','2026-01-01'), ('${book}','${editor}','2026-02-02'),
      ('${book}','${owner}','2026-02-02'), ('${second}','${editor}','2026-02-02');
    insert into ledger_book_join_requests values
      ('${book}','pending','2025-12-31'), ('${book}','pending','2026-02-01'),
      ('${book}','approved','2026-02-01'), ('${second}','rejected','2026-02-01');
  `);
  const totals = "select user_id, unread_count from public.push_notification_badge_counts";
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    await assert.rejects(db.query(totals), { code: "42501" });
  }
  async function check(ownerTotal, editorTotal) {
    await db.exec("set role service_role");
    const rows = (await db.query(totals)).rows;
    assert.equal(rows.length, 2);
    for (const [id, expected] of [
      [owner, ownerTotal],
      [editor, editorTotal],
    ]) {
      assert.equal(rows.find((row) => row.user_id === id).unread_count, expected);
      await db.exec(`set role authenticated; set test.user_id='${id}'`);
      const { rows: app } = await db.query(`
        select sum(ledger_entry_unread_count+join_request_unread_count)::bigint as total
        from get_notification_badge_state()
      `);
      assert.equal(app[0].total, expected);
    }
    await db.exec(`set test.user_id='${owner}'`);
  }
  await check(4, 1);
  const read = `select mark_entry_notifications_read('${book}', array['${first}'::uuid])`;
  await db.exec(`${read}; ${read}`);
  await check(3, 1);
  await db.exec(`select mark_notification_badges_read('${book}','ledger-entries')`);
  await check(2, 1);
  await db.exec(`select mark_notification_badges_read('${book}','join-requests')`);
  await check(1, 1);
  await db.exec(`select mark_notification_badges_read('${second}','ledger-entries')`);
  await check(0, 1);
  await db.exec(`reset role; delete from ledger_book_members where user_id='${owner}'`);
  await db.exec("set role service_role");
  assert.deepEqual((await db.query(totals)).rows, [{ user_id: editor, unread_count: 1 }]);
});
