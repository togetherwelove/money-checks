import AppIntents
import Foundation
internal import ExpoAppIntents

@available(iOS 27.0, *)
struct PreparePaymentEntryIntent: AppIntent {
  static let title: LocalizedStringResource = "결제 내역 준비하기"
  static let description = IntentDescription("은행과 카드 앱의 원화 입출금·이체·결제 알림으로 알뜰에 등록할 내역을 준비해요.")
  static let supportedModes: IntentModes = [.background]

  @Parameter(title: "알림 앱")
  var sourceApp: String

  @Parameter(title: "제목")
  var notificationTitle: String?

  @Parameter(title: "부제목")
  var notificationSubtitle: String?

  @Parameter(title: "본문")
  var notificationBody: String?

  func perform() async throws -> some IntentResult {
    let text = [notificationTitle, notificationSubtitle, notificationBody]
      .compactMap { $0 }.joined(separator: "\n")
    guard let event = try PaymentNoticeStore.enqueue(app: sourceApp, text: text) else { return .result() }

    let invocationID = await AppIntentDispatcher.shared.dispatch(
      name: PaymentNoticeStore.action,
      params: ["token": .string(event.token), "noticeId": .string(event.id)]
    )
    await PaymentAlert.post(id: invocationID, token: event.token, kind: event.kind)
    return .result()
  }
}
