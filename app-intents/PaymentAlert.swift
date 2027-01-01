import Foundation
import UserNotifications

// Match the Expo action category and use only the opaque invocation ID on the lock screen.
enum PaymentAlert {
  static let category = "moneyChecksPayment"
  static let withdrawalCategory = "moneyChecksWithdrawal"
  private static let withdrawalTitle = "출금 내역을 확인해 주세요"
  private static let depositTitle = "입금 내역을 확인해 주세요"
  private static let transferTitle = "이체 내역을 확인해 주세요"
  private static let reviewBody = "눌러서 내용을 확인한 뒤 가계부에 등록하세요."
  private static let title = "결제 알림이 도착했어요"
  private static let body = "눌러서 내용을 확인하거나 길게 눌러 바로 등록하세요."

  static func post(id: String, token: String, kind: PaymentNoticeFilter.Kind) async {
    let center = UNUserNotificationCenter.current()
    let status = await center.notificationSettings().authorizationStatus
    guard status == .authorized || status == .provisional || status == .ephemeral,
          PaymentNoticeStore.isLinked(token) else { return }

    let content = UNMutableNotificationContent()
    switch kind {
    case .purchase: content.title = title
    case .deposit: content.title = depositTitle
    case .transfer: content.title = transferTitle
    case .withdrawal: content.title = withdrawalTitle
    }
    content.body = kind == .purchase ? body : reviewBody
    content.categoryIdentifier = kind == .purchase ? category : withdrawalCategory
    content.threadIdentifier = category
    content.sound = .default
    let request = UNNotificationRequest(identifier: id, content: content, trigger: nil)
    // An unavailable banner must not fail the Shortcut or redeliver the payment.
    try? await center.add(request)
    if !PaymentNoticeStore.isLinked(token) {
      center.removeDeliveredNotifications(withIdentifiers: [id])
    }
  }

  static func clear(before cutoff: Date) {
    Task {
      let center = UNUserNotificationCenter.current()
      let delivered = await center.deliveredNotifications()
      let ids = delivered.filter {
        let identifier = $0.request.content.categoryIdentifier
        return (identifier == category || identifier == withdrawalCategory) && $0.date <= cutoff
      }.map { $0.request.identifier }
      if !ids.isEmpty { center.removeDeliveredNotifications(withIdentifiers: ids) }
    }
  }
}
