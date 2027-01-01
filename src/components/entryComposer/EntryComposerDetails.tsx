import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { type ReactNode, useState } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";

import { EntryComposerCopy as Copy } from "../../constants/entryComposer";
import { EntryRegistrationCopy } from "../../constants/entryRegistration";
import {
  EntryDetailFieldStyle,
  EntryDetailSectionsStyle,
  getEntryDetailLabelStyle,
  getEntryDetailValueStyle,
  EntryDetailRowStyle,
} from "../../constants/entryDetailStyles";
import { formatInstallmentLabel } from "../../lib/installments";
import type { useEntryComposer } from "../../hooks/useEntryComposer";
import { EntryDateSelector } from "../EntryDateSelector";
import { EntryInstallmentSelector } from "../EntryInstallmentSelector";
import { EntryTargetMemberSelector } from "../EntryTargetMemberSelector";
import { EntryPhotoAttachmentField } from "../EntryPhotoAttachmentField";
import { InstallmentPickerModal } from "../InstallmentPickerModal";
import { ActionButton } from "../ActionButton";
import { InstallmentConversionCopy } from "../../constants/installmentConversion";
import { AssetLinkConfig } from "../../constants/assetLink";
import { ONE_TIME_INSTALLMENT_MONTHS } from "../../utils/ledgerEntries";
import { LedgerMembersCopy } from "../../constants/messages";
import { EntryDetailCaption, EntryDetailCard } from "./EntryDetailCard";

export function EntryComposerDetails({
  composer,
  editing = false,
  onConvert,
  showDate = true,
  expanded = true,
  children: assetFields,
}: {
  children?: ReactNode;
  expanded?: boolean;
  composer: ReturnType<typeof useEntryComposer>;
  editing?: boolean;
  onConvert?: () => void;
  showDate?: boolean;
}) {
  const styles = getStyles();
  useAppTheme();
  const [installmentOpen, setInstallmentOpen] = useState(false);
  const { draft, members, update, pickPhotos } = composer;
  const chooseTarget = !editing && composer.targetMemberMissing;
  const installment = draft.installmentMonths > ONE_TIME_INSTALLMENT_MONTHS;
  const payment =
    expanded && draft.categoryId !== AssetLinkConfig.loanCategoryId ? (
      <EntryDetailCard
        key={EntryRegistrationCopy.paymentMethodLabel}
        description={editing && !onConvert ? Copy.paymentReadOnly : undefined}
      >
        {editing ? (
          <View style={styles.paymentInfo}>
            <View style={styles.paymentRow}>
              <Text style={styles.label}>{EntryRegistrationCopy.paymentMethodLabel}</Text>
              <Text style={styles.value}>{formatInstallmentLabel(draft.installmentMonths)}</Text>
            </View>
            {onConvert ? (
              <ActionButton
                label={InstallmentConversionCopy.action}
                onPress={onConvert}
                size="inline"
              />
            ) : null}
          </View>
        ) : (
          <EntryInstallmentSelector
            installmentMonths={draft.installmentMonths}
            onSelectInstallmentMonths={(months) => update("installmentMonths", months)}
            onRequestCustom={() => {
              Keyboard.dismiss();
              setInstallmentOpen(true);
            }}
          />
        )}
        <InstallmentPickerModal
          isOpen={installmentOpen}
          installmentMonths={draft.installmentMonths}
          onClose={() => setInstallmentOpen(false)}
          onSelectInstallmentMonths={(months) => update("installmentMonths", months)}
        />
      </EntryDetailCard>
    ) : null;
  return (
    <View style={expanded ? EntryDetailSectionsStyle : styles.hidden}>
      {expanded && showDate ? (
        <EntryDetailCard>
          <EntryDateSelector
            selectedDate={draft.date}
            onSelectDate={(date) => update("date", date)}
          />
        </EntryDetailCard>
      ) : null}
      {installment ? payment : null}
      {composer.membersFailed ? (
        <EntryDetailCard description={LedgerMembersCopy.error} warning>
          <ActionButton
            label={LedgerMembersCopy.retry}
            onPress={composer.retryMembers}
            size="inline"
          />
        </EntryDetailCard>
      ) : composer.membersLoading ? (
        <EntryDetailCaption>{LedgerMembersCopy.loading}</EntryDetailCaption>
      ) : (
        assetFields
      )}
      {installment ? null : payment}
      {expanded && (members.length > 1 || chooseTarget) ? (
        <EntryDetailCard
          warning={chooseTarget}
          description={chooseTarget ? LedgerMembersCopy.selectAgain : undefined}
        >
          <EntryTargetMemberSelector
            members={members}
            selectedMemberId={draft.targetMemberId}
            onSelectMember={(member) => {
              update("targetMemberId", member.userId);
              update("targetMemberName", member.displayName);
            }}
          />
        </EntryDetailCard>
      ) : null}
      {expanded ? (
        <EntryDetailCard>
          <EntryPhotoAttachmentField
            attachments={draft.photoAttachments}
            onPickAttachments={() => {
              void pickPhotos();
            }}
            onRemoveAttachment={(id) =>
              update(
                "photoAttachments",
                draft.photoAttachments.filter((photo) => (photo.id ?? photo.uri) !== id),
              )
            }
          />
        </EntryDetailCard>
      ) : null}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    hidden: { display: "none" },
    paymentInfo: EntryDetailFieldStyle,
    paymentRow: EntryDetailRowStyle,
    label: getEntryDetailLabelStyle(),
    value: getEntryDetailValueStyle(),
  }),
);
