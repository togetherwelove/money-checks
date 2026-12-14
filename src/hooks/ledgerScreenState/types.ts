import type { MonthPage } from "../../components/monthCalendarPager/monthCalendarPagerUtils";
import type { AllEntriesDateRange } from "../../constants/allEntries";
import type {
  LedgerEntry,
  LedgerEntryDraft,
  LedgerEntryPhotoAttachment,
  LedgerEntryType,
  LedgerTotalSummary,
  MonthlyInsights,
  MonthlyLedgerSummary,
} from "../../types/ledger";
import type { AccessibleLedgerBook, LedgerBook } from "../../types/ledgerBook";
import type {
  JoinSharedLedgerBookAttempt,
  JoinSharedLedgerBookPreview,
  JoinSharedLedgerBookResolution,
  LedgerBookJoinApprovalAttempt,
  LedgerBookJoinRequest,
  LedgerBookJoinRequestCountByBookId,
} from "../../types/ledgerBookJoinRequest";
import type { LedgerEntryDeleteScope } from "../../types/ledgerEntryDeletion";
import type {
  InstallmentPrepaymentPreview,
  InstallmentPrepaymentResult,
} from "../../types/installmentTransactions";

export type BusyTaskTracker = <T>(task: () => Promise<T>) => Promise<T>;

export type ChartMonthData = {
  dateRange?: AllEntriesDateRange;
  key: string;
  monthlyInsights: MonthlyInsights;
  monthlyLedger: MonthlyLedgerSummary;
  scope: "all" | "periodic";
  title: string;
};

export type LedgerScreenState = {
  activeBook: LedgerBook | null;
  accessibleBooks: AccessibleLedgerBook[];
  currentChartMonth: ChartMonthData;
  draft: LedgerEntryDraft;
  editingEntryId: string | null;
  errorMessage: string | null;
  currentMonthPage: MonthPage;
  entries: LedgerEntry[];
  isBusy: boolean;
  isLoading: boolean;
  isLoadingChartEntries: boolean;
  isLoadingSelectedDateEntries: boolean;
  isLoadingTotalSummary: boolean;
  isReadOnlyDueToPlanLimit: boolean;
  isRefreshing: boolean;
  createLedgerBook: (nextName: string) => Promise<boolean>;
  deleteActiveLedgerBook: () => Promise<boolean>;
  joinSharedLedgerBookByCode: (
    shareCode: string,
    joinResolution?: JoinSharedLedgerBookResolution,
  ) => Promise<JoinSharedLedgerBookAttempt>;
  leaveSharedLedgerBook: () => Promise<boolean>;
  monthlyLedger: MonthlyLedgerSummary;
  monthlyInsights: MonthlyInsights;
  nextMonthPage: MonthPage;
  nextChartMonth: ChartMonthData;
  pendingJoinRequestCountsByBookId: LedgerBookJoinRequestCountByBookId;
  pendingJoinRequests: LedgerBookJoinRequest[];
  previousMonthPage: MonthPage;
  previousChartMonth: ChartMonthData;
  previewSharedLedgerBookJoinByCode: (shareCode: string) => Promise<JoinSharedLedgerBookPreview>;
  refreshExpiredShareCode: () => Promise<void>;
  approveLedgerJoinRequest: (requestId: string) => Promise<LedgerBookJoinApprovalAttempt>;
  rejectLedgerJoinRequest: (requestId: string) => Promise<boolean>;
  removeSharedLedgerMember: (targetUserId: string) => Promise<boolean>;
  renameActiveLedgerBook: (nextName: string) => Promise<boolean>;
  preloadChartEntries: () => Promise<void>;
  refreshLedger: (invalidateCachedMonths?: boolean) => Promise<void>;
  refreshSharedLedgerBook: () => Promise<void>;
  transferSharedLedgerOwnership: (targetUserId: string) => Promise<boolean>;
  totalLedgerSummary: LedgerTotalSummary | null;
  selectedDate: string;
  selectedEntries: LedgerEntry[];
  selectedMonthSummaryDate: string | null;
  selectedMonthSummaryLabel: string | null;
  setVisibleMonth: (nextMonth: Date) => void;
  setVisibleChartMonth: (nextMonth: Date) => void;
  visibleChartMonth: Date;
  switchLedgerBook: (bookId: string) => Promise<boolean>;
  visibleMonth: Date;
  handleDeleteEntry: (entry: LedgerEntry, scope: LedgerEntryDeleteScope) => Promise<LedgerEntry[]>;
  handleEditEntry: (entry: LedgerEntry) => void;
  handleSaveEntry: (
    newDraft?: LedgerEntryDraft,
    sourceEntry?: LedgerEntry,
    options?: { preserveCalendarDate?: boolean },
  ) => Promise<LedgerEntry[]>;
  prepayInstallmentEntry: (
    entry: LedgerEntry,
    prepaymentDate: string,
  ) => Promise<InstallmentPrepaymentResult | null>;
  previewInstallmentPrepayment: (
    entry: LedgerEntry,
    prepaymentDate: string,
  ) => Promise<InstallmentPrepaymentPreview | null>;
  handleSelectDate: (isoDate: string) => void;
  prepareDraftEntry: (draft: LedgerEntryDraft) => void;
  resetEditor: (isoDate: string) => void;
  updateDraftField: (field: keyof LedgerEntryDraft, value: string) => void;
  updateDraftInstallmentMonths: (installmentMonths: number) => void;
  updateDraftPhotoAttachments: (nextPhotoAttachments: LedgerEntryPhotoAttachment[]) => void;
  updateDraftType: (type: LedgerEntryType) => void;
};
