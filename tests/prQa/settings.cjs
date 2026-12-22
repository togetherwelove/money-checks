const { resolve } = require("node:path");

const root = resolve(__dirname, "../..");
const minute = 60_000;
const limits = {
  command: minute,
  check: 10 * minute,
  buffer: 32 * 1024 * 1024,
  examples: 5,
  parallelTests: 3,
  shortSha: 12,
  lineLength: 240,
};
const scenarios = {
  guest: {
    roots: ["src/app/GuestApp.tsx", "tests/prQa/flows/guest.yaml"],
    steps: "게스트 달력 → 튜토리얼 건너뛰기 → 내역 추가 → 로그인 → 메인으로 돌아가기",
    expected: "로그인 화면이 닫히고 달력의 내역 추가 버튼이 다시 표시됩니다.",
    suggestion: "게스트 로그인 전환과 뒤로 가기에서 선택 날짜와 화면 상태가 유지되는지 확인하세요.",
    image: "guest-return.png",
  },
  composer: {
    roots: [
      "src/components/entryComposer/EntryComposer.tsx",
      "maestro/memberFixtures.ts",
      "tests/prQa/flows/composer.yaml",
    ],
    steps: "샘플 내역 등록 → 추가 정보 → 대상 구성원 → 지민 → 긴 이름",
    expected: "선택한 구성원 이름이 바뀌고 긴 이름도 선택할 수 있습니다.",
    suggestion: "구성원 선택 키와 표시 이름, 큰 글자에서의 스크롤 영역을 함께 확인하세요.",
    image: "member-long.png",
  },
};
const labels = {
  lint: "Biome",
  ios: "iOS 타입",
  android: "Android 타입",
  tests: "연관 테스트",
};
const statusText = {
  pass: "통과",
  existing: "기존 오류",
  gap: "검사 공백",
  failed: "새 오류",
  blocked: "실행 실패",
};
const shaPattern = /^[a-f0-9]{40}$/;
const target = "main";
const workflow = "pr-qa.yml";
const qaJob = "PR QA";
const stepNames = { check: "변경 범위 검사", apk: "Android QA APK", screens: "Android 화면 검사" };
const githubPage = 100;
const runName = (number, head, base) => "QA #" + number + " " + head + " " + base;
module.exports = {
  root,
  limits,
  scenarios,
  labels,
  statusText,
  shaPattern,
  target,
  workflow,
  qaJob,
  stepNames,
  githubPage,
  runName,
};
