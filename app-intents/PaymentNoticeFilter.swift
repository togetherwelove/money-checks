import Foundation

enum PaymentNoticeFilter {
  enum Kind: String { case purchase, withdrawal, deposit, transfer }

  private static let maxLength = 1024
  private static let ignore = #"인증|비밀번호|보안코드|otp|https?:|광고|취소|거절|실패|차단|환불|반려|해외|할부|정지|취소요청|충전|현금서비스|카드론|결제예정|납부예정|미승인|승인요청|승인실패|승인불가|승인번호입력|승인대기|결제대기|승인보류|한도초과|카드대금|명세서|입금예정|청구|납부|예정|결제요청|이벤트|캐시백|포인트사용|대출|카드발급|출금예정|출금신청|출금한도|발급안내|[¥$€]|usd|eur|jpy|\d(?:천|만|억)(?:\d|원)"#
  private static let transfer = #"입금|이체|송금|계좌출금"#
  private static let approval = #"승인|결제|일시불|카드사용|카드이용|체크(?:카드)?출금|사용했|이용했"#
  private static let won = #"[0-9]원|[₩￦][0-9]"#
  private static let cardNumber = #"(?<!\d)(?:\d[ -]?){13,19}(?!\d)"#
  private static let approvalNumber = #"승인번호\s*[:：]?\s*[\d*-]+"#

  // Only pass the transaction fields required by the editor to the on-device queue.
  private static func transferSummary(_ text: String, pattern: String?) -> String? {
    guard let pattern, let fields = try? NSRegularExpression(pattern: pattern) else { return nil }
    let source = text as NSString
    let values = fields.matches(in: text, range: NSRange(location: 0, length: source.length))
      .map { source.substring(with: $0.range) }
    return values.joined(separator: "\n")
  }

  static func candidate(_ text: String, source: String, rules: [String: String]) -> (text: String, kind: Kind)? {
    guard text.count <= maxLength else { return nil }
    let compact = text.lowercased().replacingOccurrences(of: #"\s+"#, with: "", options: .regularExpression)
    guard compact.range(of: ignore, options: .regularExpression) == nil,
          compact.range(of: won, options: .regularExpression) != nil else { return nil }

    func matches(_ name: String, in value: String) -> Bool {
      guard let pattern = rules[name] else { return false }
      return value.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil
    }
    let bank = matches("source", in: source)
    if bank && matches("informational", in: compact) { return nil }
    let deposit = bank && matches("deposit", in: compact)
    let isTransfer = deposit || (bank && matches("transfer", in: compact))
    let withdrawal = bank && (matches("withdrawal", in: compact) || matches("withdrawalHeading", in: text))
    let debit = bank && (matches("debit", in: compact) || (withdrawal && matches("debitMarker", in: compact)))
    let approved = compact.range(of: approval, options: .regularExpression) != nil
    guard approved || debit || withdrawal || isTransfer else { return nil }
    if isTransfer && (debit || matches("debitMarker", in: compact) || (deposit && withdrawal)) {
      return nil
    }
    if !bank && compact.range(of: transfer, options: .regularExpression) != nil { return nil }

    var filtered = text
    if bank {
      guard let privateFields = rules["privateFields"] else { return nil }
      filtered = filtered.replacingOccurrences(of: privateFields, with: " ", options: [.regularExpression, .caseInsensitive])
      if isTransfer {
        guard !matches("invalidAmount", in: filtered),
              let summary = transferSummary(filtered, pattern: rules["transferFields"]) else { return nil }
        filtered = summary
      }
      guard filtered.replacingOccurrences(of: #"\s+"#, with: "", options: .regularExpression)
              .range(of: won, options: .regularExpression) != nil else { return nil }
    }
    filtered = filtered
      .replacingOccurrences(of: cardNumber, with: "", options: .regularExpression)
      .replacingOccurrences(of: approvalNumber, with: "", options: .regularExpression)
    if isTransfer { return (filtered, deposit ? .deposit : .transfer) }
    return (filtered, withdrawal && !debit ? .withdrawal : .purchase)
  }
}
