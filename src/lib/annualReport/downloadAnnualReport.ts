import { Alert } from "react-native";
import { File, FileMode, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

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
  onProgress?: (completed: number, total: number) => void;
  isCurrent?: () => boolean;
};

export async function confirmAndDownloadAnnualReport(params: DownloadAnnualReportParams) {
  const { bookName, entries, onBeforeDownload = null, period } = params;
  const report = buildAnnualReportData(bookName, entries, period.dateFrom, period.dateTo);
  if (!report.entries.length) {
    Alert.alert(AnnualReportCopy.emptyPeriodMessage);
    return false;
  }
  if (!(await Sharing.isAvailableAsync())) {
    Alert.alert(AnnualReportCopy.sharingUnavailableMessage);
    return false;
  }
  const shouldDownload = await confirmAnnualReportDownload(report);
  if (!shouldDownload) {
    return false;
  }

  if (params.isCurrent?.() === false) return false;
  await onBeforeDownload?.();
  if (params.isCurrent?.() === false) return false;

  const fileName = buildAnnualReportFileName(bookName, period.dateFrom, period.dateTo);
  const reportFile = new File(Paths.cache, fileName);
  reportFile.create({ overwrite: true });
  let complete = false;
  try {
    const handle = reportFile.open(FileMode.WriteOnly);
    try {
      await writeAnnualReportWorkbook(
        report,
        async (bytes) => {
          if (params.isCurrent?.() === false)
            throw new Error(AnnualReportCopy.incompleteDataMessage);
          await handle.writeBytes(bytes);
        },
        params.onProgress,
      );
    } finally {
      handle.close();
    }
    if (params.isCurrent?.() === false) return false;
    complete = true;
  } finally {
    if (!complete && reportFile.exists) reportFile.delete();
  }

  await Sharing.shareAsync(reportFile.uri, {
    dialogTitle: fileName,
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    UTI: "org.openxmlformats.spreadsheetml.sheet",
  });

  showNativeToast(AnnualReportCopy.successMessage);
  return true;
}
