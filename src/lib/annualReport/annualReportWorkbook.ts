import { AnnualReportCopy, AnnualReportQuery } from "../../constants/annualReport";
import { InstallmentStatuses } from "../../constants/installments";
import { parseIsoDate } from "../../utils/calendar";
import type {
  AnnualReportCategoryRow,
  AnnualReportData,
  AnnualReportMemberRow,
  AnnualReportMonthRow,
} from "./annualReportData";
import { addAnnualReportXlsxCharts } from "./annualReportXlsxCharts";
import { type WorkbookWriter, writeXlsxZip } from "./xlsxZip";
import { buildReportStylesXml, ReportSheetStyle } from "./annualReportStyles";

type SheetCellValue = Date | number | string;
type SheetFormat = "currency" | "percent";

type WorkbookSheet = {
  table: boolean;
  autoFilterRef: string | null;
  columnWidths: number[];
  formattedColumns: Map<number, SheetFormat>;
  name: string;
  rows: SheetCellValue[][];
};

const SpreadsheetNamespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RelationshipNamespace = "http://schemas.openxmlformats.org/package/2006/relationships";
const OfficeRelationshipNamespace =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const WorkbookRelationshipType =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument";
const WorksheetRelationshipType =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet";
const StylesRelationshipType =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles";
const XmlContentType = "application/xml";
const RelationshipsContentType = "application/vnd.openxmlformats-package.relationships+xml";
const WorkbookContentType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml";
const WorksheetContentType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";
const StylesContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml";
const CurrencyStyleIndex = 1;
const PercentStyleIndex = 2;

const LedgerSheetColumnWidths = [12, 10, 8, 22, 14, 14, 14, 14, 18, 12, 24, 8, 12, 26, 26, 38, 14];
const MonthlySummaryColumnWidths = [14, 14, 14, 14, 10];
const CategorySummaryColumnWidths = [16, 14, 12, 10];
const MemberSummaryColumnWidths = [16, 14, 14, 14, 10];
const SummaryColumnWidths = [24, 90];
const ChartSheetColumnWidths = Array.from({ length: 16 }, () => 12);

export async function writeAnnualReportWorkbook(
  report: AnnualReportData,
  write: WorkbookWriter,
  onProgress?: (count: number, total: number) => void,
) {
  const sheets = buildWorkbookSheets(report);
  const files = new Map<string, string>([
    ["[Content_Types].xml", buildContentTypesXml(sheets.length)],
    ["_rels/.rels", buildRootRelationshipsXml()],
    ["xl/workbook.xml", buildWorkbookXml(sheets)],
    ["xl/_rels/workbook.xml.rels", buildWorkbookRelationshipsXml(sheets.length)],
    ["xl/styles.xml", buildReportStylesXml()],
  ]);
  const ledgerIndex = sheets.findIndex((sheet) => sheet.name === AnnualReportCopy.ledgerSheetName);
  const sheetPath = (index: number) => `xl/worksheets/sheet${index + 1}.xml`;
  for (const [index, sheet] of sheets.entries()) {
    if (index !== ledgerIndex)
      files.set(sheetPath(index), Array.from(worksheetXml(sheet)).join(""));
  }
  addAnnualReportXlsxCharts(files, report);
  const parts = new Map<string, string | Iterable<string>>(files);
  parts.set(sheetPath(ledgerIndex), worksheetXml(sheets[ledgerIndex], report.entries, onProgress));
  await writeXlsxZip(parts, write);
}

export function buildAnnualReportFileName(
  bookName: string,
  dateFrom: string,
  dateTo: string,
): string {
  const normalizedBookName = bookName.replace(/[^\w가-힣-]+/g, "-");
  const normalizedDateFrom = dateFrom.replaceAll("-", "");
  const normalizedDateTo = dateTo.replaceAll("-", "");

  return `${normalizedBookName}-${normalizedDateFrom}-${normalizedDateTo}.xlsx`;
}

function buildWorkbookSheets(report: AnnualReportData): WorkbookSheet[] {
  return [
    createSheet(AnnualReportCopy.summarySheetName, buildSummaryRows(report), SummaryColumnWidths, {
      currencyColumns: [1],
      table: false,
    }),
    createSheet(
      AnnualReportCopy.ledgerSheetName,
      [[...AnnualReportCopy.ledgerHeaders]],
      LedgerSheetColumnWidths,
      {
        currencyColumns: [5, 6, 7],
      },
    ),
    createSheet(
      AnnualReportCopy.monthlySummarySheetName,
      buildMonthlySummaryRows(report.monthlyRows),
      MonthlySummaryColumnWidths,
      { currencyColumns: [1, 2, 3] },
    ),
    createSheet(
      AnnualReportCopy.expenseCategorySheetName,
      [
        [...AnnualReportCopy.expenseCategoryHeaders],
        ...buildCategoryRows(report.expenseCategories, "expense"),
      ],
      CategorySummaryColumnWidths,
      { currencyColumns: [1], percentColumns: [2] },
    ),
    createSheet(
      AnnualReportCopy.incomeCategorySheetName,
      [
        [...AnnualReportCopy.incomeCategoryHeaders],
        ...buildCategoryRows(report.incomeCategories, "income"),
      ],
      CategorySummaryColumnWidths,
      { currencyColumns: [1], percentColumns: [2] },
    ),
    createSheet(
      AnnualReportCopy.authorSummarySheetName,
      buildMemberSummaryRows(report.memberRows),
      MemberSummaryColumnWidths,
      { currencyColumns: [1, 2, 3] },
    ),
    createSheet(
      AnnualReportCopy.chartSheetName,
      [[`${report.bookName} ${AnnualReportCopy.chartTitleSuffix}`]],
      ChartSheetColumnWidths,
      { table: false },
    ),
  ];
}

function createSheet(
  name: string,
  rows: SheetCellValue[][],
  columnWidths: number[],
  options: {
    table?: boolean;
    currencyColumns?: number[];
    percentColumns?: number[];
  } = {},
): WorkbookSheet {
  return {
    table: options.table !== false,
    autoFilterRef: options.table === false ? null : resolveAutoFilterRef(rows),
    columnWidths,
    formattedColumns: createFormattedColumnMap(options),
    name,
    rows,
  };
}

function createFormattedColumnMap(options: {
  currencyColumns?: number[];
  percentColumns?: number[];
}) {
  const formattedColumns = new Map<number, SheetFormat>();
  for (const columnIndex of options.currencyColumns ?? []) {
    formattedColumns.set(columnIndex, "currency");
  }
  for (const columnIndex of options.percentColumns ?? []) {
    formattedColumns.set(columnIndex, "percent");
  }
  return formattedColumns;
}

function resolveAutoFilterRef(rows: SheetCellValue[][]) {
  const header = rows[0];
  if (rows.length <= 1 || !header || header.length === 0) {
    return null;
  }
  return `A1:${encodeColumnName(header.length - 1)}${rows.length}`;
}

function buildLedgerRow(entry: AnnualReportData["entries"][number]): SheetCellValue[] {
  return [
    parseIsoDate(entry.date),
    entry.date.slice(0, 7),
    entry.type === "income"
      ? AnnualReportCopy.typeLabels.income
      : AnnualReportCopy.typeLabels.expense,
    entry.content || "-",
    entry.category,
    entry.type === "income" ? entry.amount : 0,
    entry.type === "expense" ? entry.amount : 0,
    entry.type === "income" ? entry.amount : -entry.amount,
    entry.targetMemberName || "-",
    entry.authorName || "-",
    entry.note || "-",
    entry.photoAttachments.length,
    buildInstallmentLabel(entry.installmentOrder, entry.installmentMonths),
    entry.createdAt ?? "-",
    entry.updatedAt ?? "-",
    entry.id,
    entry.installmentStatus === InstallmentStatuses.prepaid
      ? AnnualReportCopy.installmentStatuses.prepaid
      : entry.installmentStatus === InstallmentStatuses.proceeding
        ? AnnualReportCopy.installmentStatuses.proceeding
        : AnnualReportCopy.installmentStatuses.none,
  ];
}

function buildMonthlySummaryRows(monthlyRows: AnnualReportMonthRow[]): SheetCellValue[][] {
  return [
    [...AnnualReportCopy.monthlySummaryHeaders],
    ...monthlyRows.map((row) => [row.monthLabel, row.income, row.expense, row.balance, row.count]),
  ];
}

function buildMemberSummaryRows(memberRows: AnnualReportMemberRow[]): SheetCellValue[][] {
  return [
    [...AnnualReportCopy.memberSummaryHeaders],
    ...memberRows.map((row) => [row.memberName, row.income, row.expense, row.balance, row.count]),
  ];
}

function buildSummaryRows(report: AnnualReportData): SheetCellValue[][] {
  const topExpenseCategory = report.expenseCategories[0]?.category ?? "-";
  const topIncomeCategory = report.incomeCategories[0]?.category ?? "-";

  return [
    [AnnualReportCopy.summaryRows.ledger, report.bookName],
    [AnnualReportCopy.summaryRows.period, report.periodLabel],
    [AnnualReportCopy.summaryRows.generatedAt, report.generatedAtLabel],
    [AnnualReportCopy.summaryRows.income, report.totalIncome],
    [AnnualReportCopy.summaryRows.expense, report.totalExpense],
    [AnnualReportCopy.summaryRows.balance, report.totalIncome - report.totalExpense],
    [AnnualReportCopy.summaryRows.entryCount, report.entries.length],
    [AnnualReportCopy.summaryRows.topIncomeCategory, topIncomeCategory],
    [AnnualReportCopy.summaryRows.topExpenseCategory, topExpenseCategory],
    [AnnualReportCopy.summaryRows.note, AnnualReportCopy.summaryRows.noteValue],
  ];
}

function buildCategoryRows(
  rows: AnnualReportCategoryRow[],
  type: "expense" | "income",
): SheetCellValue[][] {
  if (rows.length === 0) {
    return [[AnnualReportCopy.emptyCategoryLabels[type], 0, 0, 0]];
  }

  return rows.map((row) => [row.category, row.amount, row.share, row.count]);
}

function buildInstallmentLabel(order?: number | null, months?: number | null) {
  if (!order || !months || months <= 1) {
    return "-";
  }

  return `${order}/${months}`;
}

function buildContentTypesXml(sheetCount: number) {
  const worksheetOverrides = Array.from({ length: sheetCount }, (_, index) => {
    const sheetNumber = index + 1;
    return `<Override PartName="/xl/worksheets/sheet${sheetNumber}.xml" ContentType="${WorksheetContentType}"/>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="${RelationshipsContentType}"/><Default Extension="xml" ContentType="${XmlContentType}"/><Override PartName="/xl/workbook.xml" ContentType="${WorkbookContentType}"/><Override PartName="/xl/styles.xml" ContentType="${StylesContentType}"/>${worksheetOverrides}</Types>`;
}

function buildRootRelationshipsXml() {
  return buildRelationshipsXml([[WorkbookRelationshipType, "xl/workbook.xml", "rId1"]]);
}

function buildWorkbookRelationshipsXml(sheetCount: number) {
  const sheetRelationships = Array.from({ length: sheetCount }, (_, index) => {
    const sheetNumber = index + 1;
    return [
      WorksheetRelationshipType,
      `worksheets/sheet${sheetNumber}.xml`,
      `rId${sheetNumber}`,
    ] as [string, string, string];
  });

  return buildRelationshipsXml([
    ...sheetRelationships,
    [StylesRelationshipType, "styles.xml", `rId${sheetCount + 1}`],
  ]);
}

function buildRelationshipsXml(relationships: Array<[string, string, string]>) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${RelationshipNamespace}">${relationships
    .map(([type, target, id]) => `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`)
    .join("")}</Relationships>`;
}

function buildWorkbookXml(sheets: WorkbookSheet[]) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${SpreadsheetNamespace}" xmlns:r="${OfficeRelationshipNamespace}"><sheets>${sheets
    .map(
      (sheet, index) =>
        `<sheet name="${escapeXmlAttribute(sheet.name)}" sheetId="${index + 1}" r:id="rId${
          index + 1
        }"/>`,
    )
    .join("")}</sheets></workbook>`;
}

function* worksheetXml(
  sheet: WorkbookSheet,
  entries?: AnnualReportData["entries"],
  onProgress?: (count: number, total: number) => void,
) {
  const dimensionRef = resolveSheetDimension(sheet.rows, entries?.length ?? 0);
  const columnXml = buildColumnXml(sheet.columnWidths);
  const rowXml = sheet.rows
    .map((row, rowIndex) => buildRowXml(row, rowIndex, sheet.formattedColumns, sheet.table))
    .join("");
  const filter = entries?.length ? dimensionRef : sheet.autoFilterRef;
  const autoFilterXml = filter ? `<autoFilter ref="${escapeXmlAttribute(filter)}"/>` : "";

  yield `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${SpreadsheetNamespace}" xmlns:r="${OfficeRelationshipNamespace}"><dimension ref="${dimensionRef}"/><sheetViews><sheetView workbookViewId="0">${sheet.table ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ""}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="24"/>${columnXml}<sheetData>${rowXml}`;
  if (entries) {
    const size = AnnualReportQuery.rowsPerChunk;
    for (let start = 0; start < entries.length; start += size) {
      const end = Math.min(start + size, entries.length);
      const rows: string[] = [];
      for (let i = start; i < end; i++)
        rows.push(
          buildRowXml(
            buildLedgerRow(entries[i]),
            sheet.rows.length + i,
            sheet.formattedColumns,
            sheet.table,
          ),
        );
      yield rows.join("");
      onProgress?.(end, entries.length);
    }
  }
  yield `</sheetData>${autoFilterXml}</worksheet>`;
}

function resolveSheetDimension(rows: SheetCellValue[][], additionalRows: number) {
  const rowCount = Math.max(rows.length + additionalRows, 1);
  const columnCount = rows.reduce((maximum, row) => Math.max(maximum, row.length), 1);
  return `A1:${encodeColumnName(columnCount - 1)}${rowCount}`;
}

function buildColumnXml(widths: number[]) {
  if (widths.length === 0) {
    return "";
  }

  return `<cols>${widths
    .map((width, index) => {
      const columnNumber = index + 1;
      return `<col min="${columnNumber}" max="${columnNumber}" width="${width}" customWidth="1"/>`;
    })
    .join("")}</cols>`;
}

function buildRowXml(
  row: SheetCellValue[],
  rowIndex: number,
  formattedColumns: Map<number, SheetFormat>,
  table: boolean,
) {
  const rowNumber = rowIndex + 1;
  const cells = row
    .map((value, columnIndex) =>
      buildCellXml(
        value,
        encodeCellReference(columnIndex, rowNumber),
        formattedColumns,
        table && rowIndex === 0
          ? ReportSheetStyle.header
          : !table && columnIndex === 0
            ? ReportSheetStyle.label
            : undefined,
      ),
    )
    .join("");
  const isNote = row[0] === AnnualReportCopy.summaryRows.note;
  return `<row r="${rowNumber}"${isNote ? ' ht="90" customHeight="1"' : ""}>${cells}</row>`;
}

function buildCellXml(
  value: SheetCellValue,
  cellReference: string,
  formattedColumns: Map<number, SheetFormat>,
  style?: number,
) {
  if (value instanceof Date) {
    const millisecondsPerDay = 86_400_000;
    const excelEpoch = Date.UTC(1899, 11, 30);
    const serial =
      (Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) - excelEpoch) /
      millisecondsPerDay;
    return `<c r="${cellReference}" s="${ReportSheetStyle.date}"><v>${serial}</v></c>`;
  }
  if (typeof value === "number") {
    return `<c r="${cellReference}"${resolveStyleAttribute(cellReference, formattedColumns)}><v>${value}</v></c>`;
  }

  return `<c r="${cellReference}" s="${style ?? ReportSheetStyle.text}" t="inlineStr"><is><t xml:space="preserve">${escapeXmlText(value)}</t></is></c>`;
}

function resolveStyleAttribute(cellReference: string, formattedColumns: Map<number, SheetFormat>) {
  const columnIndex = decodeColumnIndex(cellReference);
  const format = formattedColumns.get(columnIndex);
  if (format === "currency") {
    return ` s="${CurrencyStyleIndex}"`;
  }
  if (format === "percent") {
    return ` s="${PercentStyleIndex}"`;
  }
  return "";
}

function encodeCellReference(columnIndex: number, rowNumber: number) {
  return `${encodeColumnName(columnIndex)}${rowNumber}`;
}

function encodeColumnName(columnIndex: number) {
  let dividend = columnIndex + 1;
  let columnName = "";

  while (dividend > 0) {
    const modulo = (dividend - 1) % 26;
    columnName = String.fromCharCode(65 + modulo) + columnName;
    dividend = Math.floor((dividend - modulo) / 26);
  }

  return columnName;
}

function decodeColumnIndex(cellReference: string) {
  const columnName = cellReference.match(/^[A-Z]+/)?.[0] ?? "A";
  return (
    [...columnName].reduce(
      (columnIndex, character) => columnIndex * 26 + character.charCodeAt(0) - 64,
      0,
    ) - 1
  );
}

function escapeXmlText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeXmlAttribute(value: string) {
  return escapeXmlText(value).replace(/"/g, "&quot;");
}
