import type { LedgerEntryType } from "../../types/ledger";
import type { ReactNode, Ref } from "react";
import type { ViewInstance } from "react-native";

export type EntryComposerHeaderProps = {
  title?: string;
  centerContent?: ReactNode;
  type?: LedgerEntryType;
  onSelectType?: (type: LedgerEntryType) => void;
  typeDisabled?: boolean;
  saving?: boolean;
  actionDisabled?: boolean;
  actionLabel?: string;
  actionRef?: Ref<ViewInstance>;
  actionIcon?: "check" | "plus";
  onAction?: () => void;
  onClose: () => void;
};
