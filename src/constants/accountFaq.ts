import { AuthRequirements } from "./authRequirements";
import { ChatGptCopy } from "./chatGptConnection";
import { EmailAuthCopy } from "./emailAuth";
import { SubscriptionConfig } from "./subscription";

export const AccountFaqGroups = [
  {
    id: "plus",
    title: "알뜰 plus와 ChatGPT",
    items: [
      {
        id: "plan-limits",
        question: "가계부는 몇 개까지, 몇 명이 함께 쓸 수 있나요?",
        answer:
          `직접 만든 가계부와 참여한 가계부를 합쳐 무료는 ${SubscriptionConfig.freeAccessibleLedgerBookLimit}개, 알뜰 plus는 ${SubscriptionConfig.plusAccessibleLedgerBookLimit}개까지 사용할 수 있어요.\n\n` +
          `가계부마다 함께 쓸 수 있는 인원은 소유자의 플랜을 따라요. 소유자 본인을 포함해 무료는 ${SubscriptionConfig.freeSharedMemberLimit}명, 알뜰 plus는 ${SubscriptionConfig.plusSharedMemberLimit}명까지예요.`,
      },
      {
        id: "chatgpt-connect",
        question: "ChatGPT에 가계부를 어떻게 연결하나요?",
        answer:
          `알뜰 plus 계정으로 메뉴의 ‘계정 관리’ → ‘ChatGPT 연결’ → ‘${ChatGptCopy.connect}’를 누르세요. ChatGPT에서 ‘알뜰 가계부’를 연결하고 같은 알뜰 계정으로 로그인하세요.\n\n` +
          `기본 가계부와 필요한 권한만 선택한 뒤 ‘선택한 가계부 연결’을 누르세요. ${ChatGptCopy.sharedBookNotice}`,
      },
      {
        id: "chatgpt-permissions",
        question: "‘연결됨’인데 ChatGPT에서 조회나 등록이 안 돼요.",
        answer:
          "‘계정 관리’ → ‘ChatGPT 연결’에서 새로고침한 뒤 기본 가계부와 ‘허용한 작업’을 확인하세요. 조회, 등록, 내 내역 수정·삭제에는 각각 권한이 필요해요. ‘자산·구성원 권한’이 보이면 허용 범위도 확인하세요.\n\n" +
          `ChatGPT에서 “${ChatGptCopy.check}”라고 물어보세요. 계속 실패하면 ChatGPT에서 연결을 해제한 뒤 다시 연결하세요. 등록을 재시도하기 전에는 이미 저장됐는지 확인하세요.`,
      },
    ],
  },
  {
    id: "ads",
    title: "광고와 후원",
    items: [
      {
        id: "daily-entry-ad",
        question: "내역을 등록할 때 광고가 안 떠도 저장되나요?",
        answer:
          "네. 무료 이용 시 이 기기에서 그날 처음으로 새 내역을 저장하고 입력창을 닫을 때 전면 광고가 한 번 나올 수 있어요. ‘저장 후 계속’으로 입력하는 동안에는 나오지 않아요. 광고를 불러오지 못하면 건너뛰며, 광고를 닫아도 저장한 내역은 그대로예요.",
      },
      {
        id: "share-code-ad",
        question: "공유 코드를 복사할 때도 광고가 나오나요?",
        answer:
          "네, 무료로 이용 중이라면 공유 코드를 복사할 때마다 광고가 나올 수 있어요. 복사가 끝나면 다른 사람에게 공유할지 물어봐요. ‘공유하기’를 누르면 공유창이 열리고, ‘복사만 할게요’를 누르면 코드만 복사된 상태로 끝나요. 클립보드에는 설명 문구 없이 코드만 들어가요. 광고를 불러오지 못해도 복사는 진행돼요.",
      },
      {
        id: "ad-free",
        question: "광고 없이 쓰려면 구독과 후원 중 어느 쪽을 골라야 하나요?",
        answer:
          "광고 없이 이용하려면 ‘알뜰 plus’를 구독하세요. ‘개발자 후원’은 일회성 후원으로 구독 혜택이 적용되지 않아요. 무료로 이용하면 내역 등록, 공유 코드 복사, 참여 요청 전송, 엑셀 내보내기 등에서 광고가 나올 수 있어요.",
      },
    ],
  },
  {
    id: "troubleshooting",
    title: "계정과 문제 해결",
    items: [
      {
        id: "restore-subscription",
        question: "구독했는데 알뜰 plus가 적용되지 않아요.",
        answer:
          "먼저 ‘알뜰 plus’ 화면에서 ‘구매 복원’을 눌러 보세요. 이용 중인 구독을 다시 확인할 수 있어요. 복원할 구독이 없다고 나오면 구독할 때 쓴 스토어 계정이 맞는지, 구독이 아직 유지되고 있는지 확인해 주세요. 그래도 해결되지 않으면 메뉴의 ‘개발자 문의’로 알려 주세요.",
      },
      {
        id: "cancel-subscription",
        question: "알뜰 plus 구독은 어떻게 해지하나요?",
        answer:
          "‘알뜰 plus’ 화면의 ‘구독 관리’에서 처음 결제한 스토어로 이동해 구독을 취소하세요. 구독이 보이지 않으면 결제할 때 사용한 스토어 계정인지 확인해 주세요. 앱이나 알뜰 계정을 삭제해도 구독은 자동으로 취소되지 않아요.",
      },
      {
        id: "missing-book",
        question: "로그인했는데 예전 가계부가 안 보여요.",
        answer:
          "메뉴의 ‘계정 관리’에서 이메일과 ‘로그인 방식’이 이전과 같은지 확인하세요. Apple로 로그인했다면 ‘Apple 비공개 이메일’이 표시될 수 있어요. 계정이 다르면 로그아웃하고 원래 쓰던 방식과 계정으로 다시 로그인하세요.\n\n" +
          "계정이 맞다면 ‘가계부 공유’ → ‘가계부·멤버 관리’의 ‘다른 가계부’도 확인하세요. 공유가 끊겼다면 소유자의 승인을 받아 다시 참여해야 해요.",
      },
      {
        id: "sign-up",
        question: "이메일 가입 인증 코드는 어디에 입력하나요?",
        answer:
          `‘${EmailAuthCopy.signUp.title}’에서 약관에 동의하고 이메일과 비밀번호를 입력하세요. 비밀번호는 영문 대문자·소문자와 숫자를 모두 포함해 ${AuthRequirements.passwordMinimumLength}자 이상이어야 해요.\n\n` +
          `‘${EmailAuthCopy.signUp.requestOtpAction}’를 누르고 메일로 받은 ${AuthRequirements.emailOtpLength}자리 코드를 ${AuthRequirements.emailOtpExpirationMinutes}분 안에 앱에 입력한 뒤 ‘${EmailAuthCopy.signUp.verifyOtpAction}’를 누르세요. 메일이 없으면 주소와 스팸함을 확인하고 ‘${EmailAuthCopy.signUp.resendOtpAction}’을 눌러 가장 최근에 받은 코드를 사용하세요.`,
      },
      {
        id: "password-reset",
        question: "비밀번호를 어떻게 재설정하나요?",
        answer:
          `‘${EmailAuthCopy.signIn.emailTitle}’에서 ‘${EmailAuthCopy.signIn.forgotPasswordAction}’를 누르고 가입한 이메일로 재설정 메일을 요청하세요. 회원가입 때 쓰는 ${AuthRequirements.emailOtpLength}자리 코드는 필요 없어요.\n\n` +
          `${AuthRequirements.emailOtpExpirationMinutes}분 안에 메일의 ‘비밀번호 재설정하기’를 눌러 앱에서 새 비밀번호를 설정하고 다시 로그인하세요. 앱이 열리지 않으면 웹에서 계속할 수 있어요.\n\n` +
          "링크는 한 번만 사용할 수 있어요. 만료됐거나 이미 사용했다면 새 메일을 요청해 주세요.",
      },
      {
        id: "delete-account",
        question: "계정을 삭제하려면 어떻게 하나요?",
        answer:
          "삭제한 계정은 복구할 수 없어요. 필요한 내역은 먼저 엑셀로 보관하고, 구독 중이면 스토어에서 자동 갱신 여부를 확인하세요.\n\n" +
          "메뉴의 ‘계정 관리’에서 ‘계정 삭제’를 누르고 안내를 확인한 뒤 ‘삭제’를 입력하세요. Apple로 로그인했다면 iPhone에서 Apple 재인증이 필요해요.",
      },
      {
        id: "notifications",
        question: "공유 가계부나 지출 알림이 오지 않아요.",
        answer:
          "메뉴의 ‘푸시 알림 설정’에서 ‘기기 알림’을 확인하세요. 차단돼 있다면 휴대폰 설정에서 알림을 허용해 주세요. 공유 가계부의 새 내역은 ‘다른 멤버가 내역을 등록할 때’를 켜면 알려 드려요.\n\n" +
          "‘지출 금액 초과 알림’은 하루·한 주·한 달 중 한 기간을 고르고 기준 금액을 설정하세요. 내역을 저장해 합계가 기준에 도달할 때 알려 드려요.",
      },
      {
        id: "startup-error",
        question: "앱을 시작하지 못했거나 응답 시간이 초과됐다고 나와요.",
        answer:
          "앱을 여는 데 필요한 로그인 정보나 프로필을 확인하지 못했을 때 나오는 안내예요. 인터넷에 연결돼 있는지 확인하고 오류 화면에서 ‘다시 시도’를 눌러 보세요. 잠시 기다려도 같은 안내가 계속 나오면 앱을 다시 실행해 주세요. 프로필을 확인하지 못했다고 해서 닉네임을 새로 설정할 필요는 없어요.",
      },
    ],
  },
] as const;
