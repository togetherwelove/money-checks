import type { InstallmentStatus } from "../constants/installments";
import type { EntryAssetLink } from "./assetLink";
import type { PaymentAssetDraft } from "./paymentAsset";
import type { DailyExpenseComparison } from "./expenseComparison";

export type LedgerEntryType = "income" | "expense";

export type LedgerEntryPhotoAttachment = {
  uploadId?: string;
  fileName: string;
  id?: string;
  mimeType?: string | null;
  storageBucket?: string;
  storagePath?: string;
  uri: string;
};

export type LedgerEntry = {
  assetLink?: EntryAssetLink;
  authorId?: string;
  authorHasBookAccess?: boolean;
  authorName?: string;
  createdAt?: string;
  currency?: string;
  id: string;
  date: string;
  type: LedgerEntryType;
  amount: number;
  content: string;
  category: string;
  categoryId: string;
  installmentGroupId?: string | null;
  installmentMonths?: number | null;
  installmentOrder?: number | null;
  installmentStatus?: InstallmentStatus | null;
  note: string;
  photoAttachments: LedgerEntryPhotoAttachment[];
  sourceType?: string;
  targetMemberId?: string;
  targetMemberHasBookAccess?: boolean;
  targetMemberName?: string;
  updatedAt?: string;
};

export type InsightEntry = Pick<
  LedgerEntry,
  | "date"
  | "category"
  | "categoryId"
  | "type"
  | "amount"
  | "targetMemberId"
  | "targetMemberName"
  | "authorName"
  | "authorId"
>;

export type LedgerEntryDraft = {
  requestId?: string;
  payment?: PaymentAssetDraft;
  assetLink?: EntryAssetLink;
  date: string;
  type: LedgerEntryType;
  amount: string;
  targetMemberId: string;
  targetMemberName?: string;
  content: string;
  category: string;
  categoryId: string;
  installmentMonths: number;
  note: string;
  photoAttachments: LedgerEntryPhotoAttachment[];
};

export type CalendarDay = {
  isoDate: string;
  dayNumber: string;
  income: number;
  expense: number;
  balance: number;
  isCurrentMonth: boolean;
  isToday: boolean;
};

export type MonthlyLedgerSummary = {
  monthLabel: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  topExpenseCategory: string;
  days: CalendarDay[];
};

export type LedgerTotalSummary = {
  totalIncome: number;
  totalExpense: number;
  balance: number;
};

export type MonthlyChangeDirection = "increase" | "decrease" | "same";

export type MonthlyComparisonMetric = {
  currentAmount: number;
  previousAmount: number;
  deltaAmount: number;
  direction: MonthlyChangeDirection;
};

export type MonthlyCategoryBreakdown = {
  amount: number;
  category: string;
  categoryId: string;
  share: number;
};

export type MonthlyMemberBreakdown = {
  amount: number;
  memberKey: string;
  memberName: string;
  share: number;
};

export type MonthlyTrendPoint = {
  expenseAmount: number;
  incomeAmount: number;
  isCurrentMonth: boolean;
  key: string;
  monthLabel: string;
};

export type MonthlyInsightComparisonBasis = "month" | "period";

export type MonthlyInsights = {
  dailyExpenseComparison?: DailyExpenseComparison;
  comparisonBasis: MonthlyInsightComparisonBasis;
  currentMonthLabel: string;
  previousMonthLabel: string;
  expenseComparison: MonthlyComparisonMetric;
  incomeComparison: MonthlyComparisonMetric;
  categoryExpenses: MonthlyCategoryBreakdown[];
  categoryIncomes: MonthlyCategoryBreakdown[];
  memberExpenses: MonthlyMemberBreakdown[];
  memberIncomes: MonthlyMemberBreakdown[];
  trendMonths: MonthlyTrendPoint[];
};
