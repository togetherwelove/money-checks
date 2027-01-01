const recovery = require("../../password-recovery.json");

const securityNote = "직접 요청하지 않았다면 무시해 주세요.";
const codeSafety = "인증 코드는 공유하지 마세요.";
const linkSafety = "이 링크는 공유하지 마세요.";

const linkValidity = "5분 안에 한 번만 사용할 수 있어요.";

const authMail = {
  confirmation: {
    subject: "[알뜰] 회원가입 인증 코드",
    category: "회원가입",
    title: "이메일을 인증해 주세요",
    preview: "알뜰 앱에서 이메일 인증을 마치면 가입이 완료돼요.",
    body: "알뜰 앱에 아래 8자리 코드를 입력한 뒤 ‘가입 완료’를 눌러 주세요.",
    code: true,
    hint: "마지막으로 받은 코드만 5분간 유효해요.",
    safety: codeSafety,
  },
  magic_link: {
    subject: "[알뜰] 로그인 링크가 도착했어요",
    category: "로그인",
    title: "로그인 링크가 도착했어요",
    preview: "요청하신 일회용 로그인 링크를 보내 드려요.",
    body: "아래 버튼을 누르면 비밀번호를 입력하지 않고 로그인할 수 있어요.",
    button: "로그인하기",
    href: "{{ .ConfirmationURL }}",
    hint: linkValidity,
    safety: linkSafety,
  },
  reauthentication: {
    subject: "[알뜰] 본인 확인 코드",
    category: "본인 확인",
    title: "본인 확인이 필요해요",
    preview: "진행 중인 작업을 마치려면 본인 확인이 필요해요.",
    body: "인증을 요청한 화면으로 돌아가 아래 코드를 입력해 주세요.",
    code: true,
    hint: "만료되면 새 코드를 요청해 주세요.",
    safety: codeSafety,
  },
  recovery: {
    subject: "[알뜰] 비밀번호 재설정 안내",
    category: "비밀번호 재설정",
    title: "새 비밀번호를 설정하세요",
    preview: "비밀번호 재설정 링크를 보내 드려요. 5분 안에 사용해 주세요.",
    body: "아래 버튼을 눌러 알뜰 앱에서 새 비밀번호를 설정해 주세요. 앱이 열리지 않으면 웹에서 계속할 수 있어요.",
    button: "비밀번호 재설정하기",
    href: `https://${recovery.host}${recovery.path}#type=recovery&amp;token_hash={{ .TokenHash }}`,
    hint: linkValidity,
    safety: linkSafety,
  },
  password_changed_notification: {
    subject: "[알뜰] 비밀번호가 변경됐어요",
    category: "보안 알림",
    title: "비밀번호가 변경됐어요",
    preview: "직접 변경하지 않으셨다면 계정을 확인해 주세요.",
    body: "이제 새 비밀번호로 로그인할 수 있어요.",
    alert: "직접 변경하지 않으셨나요?",
    instruction:
      "알뜰 로그인 화면에서 ‘비밀번호를 잊으셨나요?’를 눌러 즉시 비밀번호를 재설정해 주세요.",
    safety: "도움이 필요하시면 알뜰 앱 메뉴에서 ‘개발자 문의’를 선택해 주세요.",
  },
};

module.exports = { authMail, securityNote };
