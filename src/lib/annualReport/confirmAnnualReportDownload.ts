import { Alert } from "react-native";
import { AnnualReportCopy } from "../../constants/annualReport";
import { formatCurrency } from "../../utils/currency";
import type { AnnualReportData } from "./annualReportData";

export async function confirmAnnualReportDownload(report: AnnualReportData) {
  const labels = AnnualReportCopy.summaryRows;
  const message = [
    report.bookName,
    report.periodLabel,
    "",
    `${labels.entryCount}: ${report.entries.length.toLocaleString()}건`,
    `${labels.income}: ${formatCurrency(report.totalIncome)}`,
    `${labels.expense}: ${formatCurrency(report.totalExpense)}`,
    `${labels.balance}: ${formatCurrency(report.totalIncome - report.totalExpense)}`,
  ].join("\n");

  return new Promise<boolean>((resolve) => {
    Alert.alert(
      AnnualReportCopy.previewTitle,
      message,
      [
        {
          style: "cancel",
          text: AnnualReportCopy.cancelAction,
          onPress: () => resolve(false),
        },
        {
          text: AnnualReportCopy.exportAction,
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
