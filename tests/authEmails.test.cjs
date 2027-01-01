const assert = require("node:assert/strict");
const test = require("node:test");
const { authEmailSettings } = require("../supabase/templates/authEmails.cjs");
const { modules } = require("./annualReportHelpers.cjs");

const recovery = require("../password-recovery.json");
const settings = authEmailSettings();
const code = "{{ .Token }}";
const link = "{{ .ConfirmationURL }}";
const hash = "{{ .TokenHash }}";
const resetUrl = `https://${recovery.host}${recovery.path}#type=recovery&amp;token_hash=${hash}`;
const destinations = { magic_link: link, recovery: resetUrl };
const variables = {
  confirmation: [code],
  magic_link: [link],
  reauthentication: [code],
  recovery: [hash],
  password_changed_notification: [],
};

test("hosted mail updates keep existing verification methods and touch only mail content", () => {
  assert.equal(Object.keys(settings).length, Object.keys(variables).length * 2);
  for (const [type, expected] of Object.entries(variables)) {
    const subject = settings[`mailer_subjects_${type}`];
    const message = settings[`mailer_templates_${type}_content`];
    assert.match(subject, /^\[알뜰\] [가-힣 ]+$/);
    assert.match(message, /<html lang="ko">/);
    assert.doesNotMatch(message.replace(resetUrl, ""), /\uFFFD|<script|<img|<form|\bhttps?:\/\//i);
    assert.deepEqual(message.match(/{{[^}]+}}/g) ?? [], expected);
    const urls = [...message.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(urls, destinations[type] ? [destinations[type]] : []);
    assert.ok(!message.split("</div>")[0].includes(code));
  }
});

test("sign-up copy matches the app and password reset remains link-only in production", () => {
  const { AuthRequirements } = modules()("src/constants/authRequirements.ts");
  const signup = settings.mailer_templates_confirmation_content;
  assert.ok(signup.includes(`${AuthRequirements.emailOtpLength}자리`));
  assert.ok(signup.includes(`${AuthRequirements.emailOtpExpirationMinutes}분`));
  assert.match(signup, /가입 완료/);
  const reset = settings.mailer_templates_recovery_content;
  assert.doesNotMatch(reset, /인증 코드|자리|\.ConfirmationURL|\.Token }}/);
  assert.ok(reset.includes(`${AuthRequirements.emailOtpExpirationMinutes}분`));
  assert.match(reset, /알뜰 앱에서 새 비밀번호/);
  assert.match(settings.mailer_templates_password_changed_notification_content, /개발자 문의/);
});
