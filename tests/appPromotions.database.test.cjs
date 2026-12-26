const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { PGlite } = require("@electric-sql/pglite");
const { modules } = require("./annualReportHelpers.cjs");

test("only currently published campaigns are readable and neither app role can write", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const file = join(__dirname, "../supabase/migrations/202612260001_app_promotions.sql");
  const migration = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(file));
  await db.exec(`
    create role anon;
    create role authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  await db.exec(migration);
  const load = modules({ "src/lib/supabase.ts": {} });
  const { PromotionPlacements } = load("src/constants/appPromotions.ts");
  const read = async () =>
    (await db.query("select * from public.app_promotions order by placement")).rows;
  const all = Object.fromEntries((await read()).map((row) => [row.placement, row]));
  assert.deepEqual(
    Object.keys(all).sort(),
    [...PromotionPlacements]
      .filter((slot) => !["service_notice", "update_prompt"].includes(slot))
      .sort(),
  );
  assert.equal(all.launch_popup.campaign_id, "chatgpt-plugin");
  assert.match(all.launch_popup.title, /ChatGPT에 알뜰 가계부\n플러그인/);
  assert.equal(all.launch_popup.path, "메뉴 → 계정 관리 → ChatGPT 연결");
  assert.equal(all.menu_banner.title, "ChatGPT로 쓰는 가계부");
  assert.match(all.plus_chatgpt.description, /ChatGPT.*연결.*수입과 지출.*기간별 합계/);
  for (const change of [
    "ends_at = now(), starts_at = now()",
    "campaign_id = null",
    "campaign_id = 'two words'",
    "title = '  '",
    "description = repeat('가', 241)",
  ]) {
    await assert.rejects(
      db.exec(`update app_promotions set ${change} where placement='launch_popup'`),
      { code: "23514" },
    );
  }
  await db.exec(`
    update app_promotions set enabled = false where placement = 'launch_popup';
    update app_promotions set starts_at = now() + interval '1 day' where placement = 'menu_banner';
    update app_promotions set ends_at = now() where placement = 'plus_intro';
    update app_promotions set title = '활성 안내', starts_at = now(), ends_at = now() + interval '1 day'
      where placement = 'plus_chatgpt';
  `);
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    const active = await read();
    assert.deepEqual(
      active.map((row) => row.placement),
      ["plus_books", "plus_chatgpt", "plus_members", "plus_no_ads"],
    );
    assert.equal(active[1].title, "활성 안내");
    for (const operation of [
      "insert into app_promotions(placement) values ('launch_popup')",
      "update app_promotions set enabled=false",
      "delete from app_promotions",
      "truncate app_promotions",
    ]) {
      await assert.rejects(db.exec(operation), { code: "42501" });
    }
    await db.exec("reset role");
  }
});
