export const LedgerQueryConfig = {
  allEntriesPageSize: 30,
  // Maximum page supported by get_ledger_list_page for revalidating a scrolled list.
  listRefreshBatchSize: 2000,
  filteredTotalsPageSize: 500,
  summaryPageSize: 500,
  calendarHeatmapPageSize: 500,
  // Keep at most one full month of detailed rows, including attachment URLs.
  selectedDateCacheSize: 31,
  calendarBackgroundPreloadDelayMs: 600,
  realtimeRefreshDelayMs: 250,
  // Give the visible ledger priority over automatic badge and widget reads.
  badgeWarmupDelayMs: 400,
  widgetRefreshDelayMs: 800,
} as const;

export const LedgerRealtimeConfig = {
  allEntriesChannelScope: "all-entries",
  calendarChannelScope: "calendar",
  ledgerEntriesAllEvents: "*",
  ledgerEntriesBookIdFilterColumn: "book_id",
  ledgerEntriesChannelPrefix: "ledger-entries",
  ledgerEntriesTable: "ledger_entries",
  postgresChangesEvent: "postgres_changes",
  publicSchema: "public",
} as const;

export const LedgerEntrySelectColumns = {
  calendarExpense: "id,occurred_on,amount",
} as const;
