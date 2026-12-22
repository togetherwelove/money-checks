const status = {
  reject: "반려",
  pending: "검증 보류",
  develop: "추가 개발 필요",
  pass: "통과",
};

const followUp = {
  tests:
    "실패한 테스트의 기대값과 실제 결과를 비교하고 바뀐 동작을 재현하는 회귀 테스트를 추가하세요.",
  lint: "로그에 나온 변경 파일의 규칙 위반만 수정하고 같은 범위를 다시 검사하세요.",
  "ios-types":
    "호출부와 .ios 구현의 속성 및 공통 타입을 비교하세요. iOS 전용 분기와 Android 기본 분기의 전달값을 각각 검사하세요.",
  "android-types":
    "호출부와 Android 구현의 타입을 맞추고 같은 기능의 iOS 분기가 유지되는지 검사하세요.",
  screen:
    "첫 실패 단계의 화면과 로그를 비교하세요. 같은 글자 크기에서 다시 재현한 뒤 공통 화면과 플랫폼별 구현을 구분해 수정안을 작성하세요.",
  coverage:
    "연결된 검사가 없는 변경입니다. 실제 호출 경로와 기대 동작을 확인하고 누락된 회귀 테스트를 추가하세요. 삭제한 기능이라면 대체 경로를 확인하세요.",
  blocked:
    "환경이나 테스트 준비 단계가 실패했습니다. 로그에서 원인을 확인하고 같은 범위를 다시 검사하세요.",
  source: "실행 중 코드가 달라졌습니다. 편집이 끝난 뒤 변경 범위를 다시 계산해 검사하세요.",
};

function judge(results, missing) {
  if (results.some((item) => item.id === "source" && item.status === "blocked"))
    return status.pending;
  if (results.some((item) => item.status === "fail")) return status.reject;
  if (results.some((item) => item.status === "blocked")) return status.pending;
  if (
    missing.length ||
    results.some((item) => item.status === "existing") ||
    !results.some((item) => item.id === "tests" || item.steps)
  )
    return status.develop;
  return status.pass;
}

function tasks(results, missing) {
  const actions = results
    .filter((item) => item.status !== "pass")
    .map((item) => ({
      id: item.id,
      previous: item.status === "existing" ? item.id.split("-")[0] + "-base.log" : undefined,
      evidence: item.detail,
      reproduce: item.steps || "node tests/localQa/run.cjs --retry",
      instruction:
        item.id === "source"
          ? followUp.source
          : item.status === "blocked"
            ? followUp.blocked
            : (followUp[item.id] ?? followUp.screen),
      log: item.logFile,
    }));
  if (missing.length)
    actions.push({
      id: "coverage",
      evidence: missing.join("\n"),
      reproduce: "scope.json에서 missing과 tests를 비교하세요.",
      instruction: followUp.coverage,
    });
  return actions;
}
module.exports = { judge, status, tasks };
