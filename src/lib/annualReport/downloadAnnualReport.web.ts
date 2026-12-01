import { Alert } from "react-native";

import { AnnualReportCopy } from "../../constants/annualReport";
import { showNativeToast } from "../nativeToast";
import { buildAnnualReportData } from "./annualReportData";
import { confirmAnnualReportDownload } from "./confirmAnnualReportDownload";
import type { AnnualReportPeriod } from "./annualReportPeriods";
import { buildAnnualReportFileName, writeAnnualReportWorkbook } from "./annualReportWorkbook";

type DownloadAnnualReportParams = {
  bookName: string;
  entries: Parameters<typeof buildAnnualReportData>[1];
  onBeforeDownload?: (() => Promise<void> | void) | null;
  period: AnnualReportPeriod;
};

export async function confirmAndDownloadAnnualReport(params: DownloadAnnualReportParams) {
  const { bookName, entries, onBeforeDownload = null, period } = params;
  const report = buildAnnualReportData(bookName, entries, period.dateFrom, period.dateTo);
  if (!report.entries.length) {
    Alert.alert(AnnualReportCopy.emptyPeriodMessage);
    return false;
  }
  const shouldDownload = await confirmAnnualReportDownload(report);
  if (!shouldDownload) {
    return false;
  }

  await onBeforeDownload?.();

  const fileName = buildAnnualReportFileName(bookName, period.dateFrom, period.dateTo);
  const workbook = new Blob([new Uint8Array(writeAnnualReportWorkbook(report))], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(workbook);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showNativeToast(AnnualReportCopy.successMessage);
  return true;
}
