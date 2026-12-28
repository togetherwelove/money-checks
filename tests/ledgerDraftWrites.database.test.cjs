const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { PGlite } = require("@electric-sql/pglite");
const { modules, currencyMock } = require("./annualReportHelpers.cjs");

const actor = randomUUID(),
  book = randomUUID();
const migration = (name) =>
  new TextDecoder("utf-8", { fatal: true }).decode(
    readFileSync(join(__dirname, "../supabase/migrations", name + ".sql")),
  );

async function database(t) {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = migration("202604010001_initial_schema");
  const table = (name) =>
    schema.match(
      new RegExp("create table if not exists public\\." + name + " \\([\\s\\S]*?\\n\\);"),
    )[0];
  await db.exec(`
 create schema auth;create schema private;create schema storage;
 create role anon;create role authenticated;
 create table auth.users(id uuid primary key);
 insert into auth.users values('${actor}');
 create function auth.uid() returns uuid language sql as $$select '${actor}'::uuid$$;
 create table public.ledger_books(id uuid primary key);
 insert into ledger_books values('${book}');
 create function private.is_book_editor(uuid) returns boolean language sql as $$select $1='${book}'::uuid$$;
 create table storage.objects(bucket_id text,name text unique);
 ${table("ledger_entries")}
 ${table("receipt_files")}
 alter table ledger_entries add book_id uuid, add content text, add category_id text;
 ${migration("202604150003_add_ledger_entry_installments")}
 ${migration("202604170001_add_ledger_entry_attachments").split("alter table public.ledger_entry_attachments")[0].split("create policy")[0]}
 create function touch() returns trigger language plpgsql as $$begin new.updated_at:=clock_timestamp();return new;end$$;
 create trigger touch before update on ledger_entries for each row execute function touch();
 ${migration("202612270001_atomic_ledger_writes")}
 `);
  return db;
}

test("real draft writes commit once and keep the prior row and photo through failures", async (t) => {
  const db = await database(t);
  const rows = async () =>
    (
      await db.query(
        "select id,amount::int as amount,installment_order from ledger_entries order by installment_order",
      )
    ).rows;
  let loseReply = false,
    uploadsFail = false;
  const service = {
    rpc: async (name, p) => {
      if (name === "missing_ledger_photos")
        return (
          await db.query("select public.missing_ledger_photos($1,$2,$3,$4,$5) as data", [
            p.p_book,
            p.p_request,
            p.p_edit,
            p.p_version,
            p.p_uploads,
          ])
        ).rows[0];
      const result =
        name === "save_ledger_draft"
          ? await db.query("select public.save_ledger_draft($1,$2,$3,$4,$5,$6,$7) as data", [
              p.p_book,
              p.p_request,
              JSON.stringify(p.p_entries),
              p.p_edit,
              p.p_version,
              p.p_before,
              p.p_photos ? JSON.stringify(p.p_photos) : null,
            ])
          : await db.query("select public.delete_ledger_entry_with_photos($1) as data", [
              p.p_entry,
            ]);
      if (loseReply) {
        loseReply = false;
        throw Error("response lost");
      }
      return result.rows[0];
    },
    storage: {
      from: (bucket) => ({
        async upload(path) {
          if (uploadsFail) throw Error("offline");
          const r = await db.query(
            "insert into storage.objects values($1,$2) on conflict do nothing returning name",
            [bucket, path],
          );
          return { error: r.rows.length ? null : { statusCode: "409" } };
        },
        async remove(paths) {
          await db.query("delete from storage.objects where name=any($1::text[])", [paths]);
          return {};
        },
      }),
    },
  };
  const load = modules({
    "src/lib/supabase.ts": { supabase: service },
    "src/lib/currencyPreference.ts": currencyMock,
    "src/lib/logAppError.ts": { logAppWarning() {} },
    "src/lib/performanceTrace.ts": { createPerformanceTrace: () => () => {} },
    "expo-file-system": {
      File: class {
        async arrayBuffer() {
          return new ArrayBuffer(1);
        }
      },
    },
  });
  const { persistLedgerEntryDraft } = load(
    "src/hooks/ledgerScreenState/persistLedgerEntryDraft.ts",
  );
  const { deleteLedgerEntry } = load("src/lib/ledgerWrites.ts");
  const { createDraft, createDraftFromEntry } = load("src/utils/ledgerEntries.ts");
  const options = {
    session: { user: { id: actor, user_metadata: { display_name: "Demo" } } },
    activeBook: { id: book },
    entries: [],
    setEntries() {},
    trackBusyTask: (work) => work(),
    blockReadOnlyEditIfNeeded: () => false,
  };
  const draft = {
    ...createDraft("2026-12-10", actor),
    amount: "12000",
    content: "test",
    category: "식비",
    categoryId: "food",
    requestId: randomUUID(),
  };
  const save = (value, source) => persistLedgerEntryDraft(options, value, source);
  const photo = () => ({ uri: "file:///photo.jpg", fileName: "photo.jpg", uploadId: randomUUID() });
  const photos = async () =>
    (await db.query("select receipt_file_id from ledger_entry_attachments")).rows.map(
      (x) => x.receipt_file_id,
    );
  const files = async () =>
    (await db.query("select name from storage.objects")).rows.map((x) => x.name);
  const request = { ...draft, photoAttachments: [photo()] };
  uploadsFail = true;
  await assert.rejects(save(request), /offline/);
  assert.equal((await rows()).length, 0);
  uploadsFail = false;
  loseReply = true;
  await assert.rejects(save(request), /response lost/);
  uploadsFail = true; // The committed file must not be uploaded a second time.
  const [original] = await save(request);
  assert.equal((await rows()).length, 1);
  assert.deepEqual(await photos(), [request.photoAttachments[0].uploadId]);
  assert.equal((await files()).length, 1);
  await assert.rejects(save({ ...request, amount: "9000" }), /ledger_request_changed/);
  const edit = {
    ...createDraftFromEntry(original, actor),
    amount: "15000",
    photoAttachments: [photo()],
    requestId: randomUUID(),
  };
  uploadsFail = true;
  await assert.rejects(save(edit, original), /offline/);
  assert.equal((await rows())[0].amount, 12000);
  assert.deepEqual(await photos(), [request.photoAttachments[0].uploadId]);
  uploadsFail = false;
  await db.exec(`create function stop_attachment() returns trigger language plpgsql as $$begin raise exception 'attachment interrupted';end$$;
    create trigger stop_attachment before insert on ledger_entry_attachments for each row execute function stop_attachment();`);
  await assert.rejects(save(edit, original), /attachment interrupted/);
  assert.equal((await rows())[0].amount, 12000);
  assert.deepEqual(await photos(), [request.photoAttachments[0].uploadId]);
  await db.exec("drop trigger stop_attachment on ledger_entry_attachments");
  uploadsFail = true;
  loseReply = true;
  await assert.rejects(save(edit, original), /response lost/);
  const [edited] = await save(edit, original);
  assert.equal((await rows())[0].amount, 15000);
  assert.deepEqual(await photos(), [edit.photoAttachments[0].uploadId]);
  assert.equal((await files()).length, 1);
  await assert.rejects(
    save({ ...edit, requestId: randomUUID(), note: "stale" }, original),
    /ledger_entry_conflict/,
  );
  await db.exec(`create function stop_delete() returns trigger language plpgsql as $$begin raise exception 'interrupted'; end$$;
 create trigger stop_delete before delete on ledger_entries for each row execute function stop_delete();`);
  await assert.rejects(deleteLedgerEntry(edited.id), /interrupted/);
  assert.equal((await rows()).length, 1);
  assert.equal((await files()).length, 1);
  assert.equal((await photos()).length, 1);
  await db.exec("drop trigger stop_delete on ledger_entries");
  await deleteLedgerEntry(edited.id);
  assert.equal((await files()).length, 0);
  assert.equal((await rows()).length, 0);
  await assert.rejects(save(edit, original), /ledger_entry_conflict/);
  assert.equal((await files()).length, 0, "a stale retry cannot recreate deleted photos");
  uploadsFail = false;
  const installment = {
    ...draft,
    requestId: randomUUID(),
    installmentMonths: 3,
    photoAttachments: [photo()],
  };
  loseReply = true;
  await assert.rejects(save(installment), /response lost/);
  const saved = await save(installment);
  assert.deepEqual(
    (await rows()).map((item) => item.amount),
    [4000, 4000, 4000],
  );
  assert.equal(new Set(saved.map((item) => item.installmentGroupId)).size, 1);
  await save({ ...draft, requestId: randomUUID() });
  await save({ ...draft, requestId: randomUUID() });
  assert.equal((await rows()).length, 5);
  await deleteLedgerEntry(saved[0].id);
  await deleteLedgerEntry(saved[1].id);
  assert.equal((await files()).length, 1, "later installments still need the shared file");
  await deleteLedgerEntry(saved[2].id);
  assert.equal((await files()).length, 0);
  await assert.rejects(
    persistLedgerEntryDraft({ ...options, activeBook: { id: randomUUID() } }, draft),
    /Book unavailable/,
  );
});
