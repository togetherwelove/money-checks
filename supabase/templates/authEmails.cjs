const { darkScreenBackground } = require("../../app-brand.json");
const { authMail, securityNote } = require("./authEmailCopy.cjs");

// Supabase substitutes these only when it sends the message. Never interpolate user input here.
const table = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const theme = {
  page: "#f7f8f7",
  card: "#ffffff",
  text: "#1f2a28",
  secondary: "#5f6d68",
  line: "#d9dfdc",
  tint: "#f2f7f4",
  brand: "#235347",
  accent: "#c96c50",
};

function mainAction(mail) {
  if (mail.code) {
    return `<td class="tint brand code" align="center" dir="ltr" style="background:${theme.tint};color:${theme.brand};border-radius:16px;padding:20px 0 20px 5px;font:700 34px/44px 'SFMono-Regular',Consolas,monospace;letter-spacing:5px;font-variant-numeric:tabular-nums;white-space:nowrap">{{ .Token }}</td>`;
  }
  if (mail.button) {
    return `<td class="action" bgcolor="${theme.brand}" align="center" style="background:${theme.brand};border-radius:30px;mso-padding-alt:15px 18px">
      <a href="${mail.href}" style="display:block;padding:15px 18px;color:${theme.card};font-size:16px;font-weight:700;line-height:24px;text-decoration:none">${mail.button}</a>
    </td>`;
  }
  return `<td class="tint text" style="background:${theme.tint};color:${theme.text};border-radius:16px;padding:20px;font-size:15px;line-height:24px">
    <strong class="brand" style="color:${theme.brand}">${mail.alert}</strong>
    <p style="margin:6px 0 0;text-wrap:balance">${mail.instruction}</p>
  </td>`;
}

function render(mail) {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${mail.subject}</title>
  <style>
    :root { color-scheme:light dark; supported-color-schemes:light dark }
    @media screen and (max-width:520px) {
      .outer { padding:16px 12px !important }
      .inner { padding:26px 22px !important }
      h1 { font-size:23px !important; line-height:32px !important }
      .code { font-size:30px !important; letter-spacing:4px !important; padding-left:4px !important }
    }
    @media screen and (max-width:350px) {
      .inner { padding:22px 16px !important }
      h1 { font-size:21px !important }
      .code { font-size:26px !important; letter-spacing:3px !important; padding-left:3px !important }
    }
    @media (prefers-color-scheme:dark) {
      .page { background:${darkScreenBackground} !important }
      .card { background:#1b2420 !important }
      .line { border-color:#3a4941 !important }
      .tint { background:#1b3026 !important }
      .text { color:#edf3ef !important }
      .muted { color:#b0beb6 !important }
      .brand { color:#8dccb5 !important }
      .action { background:#8dccb5 !important }
      .action a { color:#10281f !important }
    }
  </style>
</head>
<body class="page" style="margin:0;padding:0;background:${theme.page};-webkit-text-size-adjust:100%">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all" aria-hidden="true">${mail.preview}${"&zwnj;&nbsp;".repeat(48)}</div>
  <table ${table} class="page" bgcolor="${theme.page}"><tr>
    <td class="outer" align="center" style="padding:40px 16px">
      <!--[if mso]><table role="presentation" width="520" align="center"><tr><td><![endif]-->
      <table ${table} class="card line" bgcolor="${theme.card}" style="max-width:520px;border:1px solid ${theme.line};border-radius:24px;border-collapse:separate;background:${theme.card}">
        <tr><td lang="ko" class="inner text" align="left" style="padding:34px 36px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif;word-break:keep-all;overflow-wrap:break-word;text-wrap:pretty;color:${theme.text}">
          <table ${table}><tr>
            <td class="brand" style="color:${theme.brand};font-size:23px;font-weight:800;letter-spacing:-1px">알뜰<span aria-hidden="true" style="color:${theme.accent}">.</span></td>
            <td class="muted" align="right" style="font-size:14px;font-weight:600;color:${theme.secondary}">${mail.category}</td>
          </tr></table>
          <h1 style="margin:30px 0 10px;font-size:26px;font-weight:700;line-height:36px;letter-spacing:-0.8px">${mail.title}</h1>
          <p style="margin:0 0 24px;font-size:16px;line-height:26px;letter-spacing:-0.25px;text-wrap:balance">${mail.body}</p>
          <table ${table}><tr>${mainAction(mail)}</tr></table>
          ${mail.hint ? `<p class="muted" style="text-align:center;margin:12px 0 0;color:${theme.secondary};font-size:14px;line-height:22px">${mail.hint}</p>` : ""}
          <p class="line muted" style="border-top:1px solid ${theme.line};margin:26px 0 0;padding:18px 0 0;color:${theme.secondary};font-size:14px;line-height:22px">
            ${mail.safety}${mail.alert ? "" : `<br>${securityNote}`}
          </p>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr></table>
</body>
</html>`;
}

// Only mail fields go to the hosted Auth API.
function authEmailSettings() {
  const fields = {};
  for (const [type, mail] of Object.entries(authMail)) {
    fields[`mailer_subjects_${type}`] = mail.subject;
    fields[`mailer_templates_${type}_content`] = render(mail);
  }
  return fields;
}

module.exports = { authEmailSettings };
