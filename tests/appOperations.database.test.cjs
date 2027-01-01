const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { PGlite } = require("@electric-sql/pglite");
const { modules } = require("./annualReportHelpers.cjs");

test("editable content is scoped, scheduled and read-only from the app", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    grant usage on schema public to anon,authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
    create publication supabase_realtime;
  `);
  for (const migration of [
    "1_app_promotions",
    "2_app_operations",
    "3_app_guide_defaults",
    "4_app_settings_snapshot",
  ]) {
    const file = join(__dirname, "../supabase/migrations", `20261226000${migration}.sql`);
    await db.exec(new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(file)));
    if (migration.startsWith("1_")) {
      await db.exec(
        "update app_promotions set title='운영 중인 문구' where placement='menu_banner'",
      );
    }
  }
  const read = async (env = "production", os = "ios", version = "1.2.9", rev = null) =>
    (await db.query("select get_app_operations($1,$2,$3,$4) as data", [env, os, version, rev]))
      .rows[0].data;

  const before = await read();
  await db.exec(
    "update app_guides set body='미리보기 전용 문구' where environment='preview' and item_key='create-entry'",
  );
  const refreshGuides = [
    "202612270004_refresh_ledger_guides",
    "202612290003_ledger_search_guide",
    "202612310001_password_reset_faq",
    "202612310002_sync_app_faq",
  ]
    .map((name) =>
      new TextDecoder("utf-8", { fatal: true }).decode(
        readFileSync(join(__dirname, "../supabase/migrations", name + ".sql")),
      ),
    )
    .join("\n");
  const previewBeforeRefresh = await read("preview");
  await db.exec(`
    begin;
    update app_guides set body='직접 수정한 답변'
      where environment='production' and kind='faq' and item_key='create-entry';
    insert into app_guides (environment,kind,section,item_key,title,body,enabled)
      values ('production','faq','assets','asset-link','숨긴 질문','보관한 답변',false);
  `);
  await db.exec(refreshGuides);
  const custom = (await read()).guides;
  assert.equal(custom.find((row) => row.item_key === "create-entry").body, "직접 수정한 답변");
  assert.equal(custom.find((row) => row.item_key === "asset-link").enabled, false);
  await db.exec("rollback");
  await db.exec(refreshGuides);
  const original = await read();
  assert.notEqual(original.guides_revision, before.guides_revision);
  assert.equal((await read("preview")).guides_revision, previewBeforeRefresh.guides_revision);
  assert.equal(
    (await read("preview")).guides.find((x) => x.item_key === "create-entry").body,
    "미리보기 전용 문구",
  );
  await db.exec(refreshGuides);
  assert.equal((await read()).guides_revision, original.guides_revision);
  const load = modules();
  const { resolveGuides, validGuideRows, offlineGuides } = load("src/lib/operations/guides.ts");
  const { parseCampaigns } = load("src/lib/appPromotions.ts");
  const { parseAdPolicies } = load("src/lib/operations/adRules.ts");
  assert.equal(parseCampaigns(original.campaigns, "1.2.9").length, 7);
  assert.equal(
    original.campaigns.find((item) => item.placement === "menu_banner").title,
    "운영 중인 문구",
  );
  assert.equal(
    original.campaigns.find((item) => item.placement === "launch_popup").hide_if_connected,
    true,
  );
  assert.equal(Object.keys(parseAdPolicies(original.ads)).length, 7);
  assert.equal(validGuideRows(original.guides), true);
  const guides = resolveGuides(original.guides);
  assert.equal(guides.tutorial.size, 17);
  const { ScreenTutorials, TutorialCopy } = load("src/constants/screenTutorial.ts");
  assert.equal(guides.tutorial.get("assets.assets").body, ScreenTutorials.assets[0].body);
  const search = guides.tutorial.get("all-entries.search");
  assert.equal(search.title, ScreenTutorials["all-entries"][0].title);
  assert.equal(search.body, ScreenTutorials["all-entries"][0].body);
  assert.equal(guides.tutorial.get("calendar.clipboardEntry").body, TutorialCopy.clipboardEntry);
  assert.deepEqual(guides.chat, offlineGuides.chat);
  const faqCopy = (groups) =>
    Array.from(groups).flatMap((group) =>
      Array.from(group.items, ({ question, answer }) => [question, answer]),
    );
  assert.deepEqual(faqCopy(guides.faq), faqCopy(offlineGuides.faq));
  assert.deepEqual(
    original.guides
      .filter((row) => row.kind === "faq")
      .map(({ section, item_key, title, body }) => [section, item_key, title, body]),
    Array.from(offlineGuides.faq).flatMap(({ id, items }) =>
      Array.from(items, (item) => [id, item.id, item.question, item.answer]),
    ),
  );
  assert.equal((await read("production", "ios", "1.2.9", original.guides_revision)).guides, null);
  assert.equal(await read("invalid"), null);
  assert.equal(await read("production", "web"), null);
  assert.equal(await read("production", "ios", "invalid"), null);
  assert.deepEqual(
    (
      await db.query(
        "select tablename from pg_publication_tables where pubname='supabase_realtime'",
      )
    ).rows,
    [{ tablename: "app_settings_revision" }],
  );

  await db.exec(`
    update app_promotions set enabled=true, latest_version='1.2.10'
      where environment='preview' and placement='update_prompt';
    insert into app_promotions (placement,title,description,enabled,starts_at)
      values ('service_notice','예약','비공개 문구',true,now()+ interval '1 day');
    insert into app_promotions (placement,title,description,enabled,ends_at)
      values ('service_notice','종료','만료 문구',true,now()- interval '1 day');
    insert into app_promotions (placement,title,description,enabled,platform,priority,audience,min_version,max_version)
      values ('menu_banner','iOS 우선 안내','설명',true,'ios',10,'plus','1.2.9','1.2.10');
    insert into app_ad_settings(platform,placement,enabled) values ('ios','daily-first-entry-save',false);
  `);
  const preview = await read("preview");
  assert.notEqual(preview.revision, original.revision);
  assert.equal((await read()).revision, original.revision);
  assert.equal(preview.campaigns[0].title, "iOS 우선 안내");
  assert.equal(preview.campaigns[0].audience, "plus");
  assert.equal(
    preview.campaigns.some((item) => item.placement === "service_notice"),
    false,
  );
  assert.ok(Date.parse(preview.next_change) > Date.parse(preview.server_time));
  assert.equal(
    preview.campaigns.some((item) => item.placement === "update_prompt"),
    true,
  );
  assert.equal(
    (await read("preview", "ios", "1.2.10")).campaigns.some(
      (item) => item.placement === "update_prompt",
    ),
    false,
  );
  for (const [platform, version] of [
    ["ios", "1.2.8"],
    ["ios", "1.2.11"],
    ["android", "1.2.9"],
  ]) {
    assert.ok(
      !(await read("preview", platform, version)).campaigns.some(
        (item) => item.title === "iOS 우선 안내",
      ),
    );
  }
  assert.equal(parseAdPolicies(preview.ads)["daily-first-entry-save"], undefined);
  assert.ok(parseAdPolicies((await read("preview", "android")).ads)["daily-first-entry-save"]);
  await db.exec(`
    insert into app_guides (kind,section,item_key,platform,enabled,title,body)
      values ('faq','entries','create-entry','ios',false,'숨김','표시하지 않는 답변');
    insert into app_guides (kind,section,item_key,title,body,position)
      values ('faq','entries','first','첫 질문','먼저 표시',-1);
  `);
  const edited = await read("preview", "ios", "1.2.9", preview.guides_revision);
  assert.notEqual(edited.guides_revision, preview.guides_revision);
  assert.equal(edited.guides.find((item) => item.item_key === "create-entry").body, null);
  assert.equal(resolveGuides(edited.guides).faq[0].items[0].answer, "먼저 표시");
  assert.ok(
    (await read("preview", "android")).guides.find((item) => item.item_key === "create-entry").body,
  );
  assert.equal((await read()).revision, original.revision);
  await db.exec("update app_guides set environment='production' where item_key='first'");
  assert.notEqual((await read("preview")).guides_revision, edited.guides_revision);
  const moved = await read();
  assert.notEqual(moved.guides_revision, original.guides_revision);
  await db.exec("delete from app_guides where item_key='first'");
  assert.notEqual((await read()).guides_revision, moved.guides_revision);

  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    assert.equal((await read()).campaigns.length, 7);
    assert.equal((await db.query("select revision from app_settings_revision")).rows.length, 2);
    for (const table of [
      "app_promotions",
      "app_guides",
      "app_ad_settings",
      "app_settings_revision",
    ]) {
      if (table !== "app_settings_revision")
        await assert.rejects(db.exec(`select * from ${table}`), { code: "42501" });
      for (const statement of [
        `delete from ${table}`,
        `insert into ${table} default values`,
        `update ${table} set environment='preview'`,
        `truncate ${table}`,
      ]) {
        await assert.rejects(db.exec(statement), { code: "42501" });
      }
    }
    await db.exec("reset role");
  }

  const retire = new TextDecoder("utf-8", { fatal: true }).decode(
    readFileSync(
      join(__dirname, "../supabase/migrations/202612280001_end_chatgpt_launch_popup.sql"),
    ),
  );
  const active = await read();
  const beforePreview = await read("preview");
  await db.exec(retire);
  const retired = await read();
  const expected = active.campaigns.filter(
    (item) => !(item.placement === "launch_popup" && item.campaign_id === "chatgpt-plugin"),
  );
  assert.equal(expected.length, active.campaigns.length - 1);
  assert.notEqual(active.revision, retired.revision);
  assert.deepEqual(retired.campaigns, expected);
  assert.deepEqual(retired.ads, active.ads);
  assert.equal(retired.guides_revision, active.guides_revision);
  assert.equal((await read("preview")).revision, beforePreview.revision);
  assert.deepEqual((await read("production", "android")).campaigns, expected);
  await db.exec(retire);
  assert.deepEqual((await read()).campaigns, expected);
});
