import { useAppTheme } from "../../hooks/useAppTheme";
import { useEffect, useRef } from "react";
import { randomUUID } from "expo-crypto";
import { Pressable, Text, View } from "react-native";
import { AssetLinkConfig as Config, AssetLinkCopy as Copy } from "../../constants/assetLink";
import { getAssetStyles } from "../../constants/assetStyles";
import type { useAssetLinkOptions } from "../../hooks/useAssetLinkOptions";
import type { useEntryComposer } from "../../hooks/useEntryComposer";
import { assetBalance, latestValuation } from "../../utils/assets";
import { ONE_TIME_INSTALLMENT_MONTHS } from "../../utils/ledgerEntries";
import {
  entryAssetLinkError,
  estimateLoanFromSettings,
  repaymentInterest,
} from "../../utils/loanRepayment";
import { AssetLinkMenu } from "../assets/AssetLinkMenu";
import { resolveDisplayCurrency } from "../../lib/currencyPreference";
import { AssetConfig, AssetCopy } from "../../constants/assets";
import { EntryDetailSectionsStyle } from "../../constants/entryDetailStyles";
import { EntryDetailCaption, EntryDetailCard } from "./EntryDetailCard";
import { EntryRepaymentFields } from "./EntryRepaymentFields";

const disconnectDescription = `${Copy.personalOnly}\n${Copy.disconnectHint}`;

export function EntryAssetLinkFields({
  composer,
  visible,
  options: { portfolio, loading, error, retry },
  cashShortcut,
  disabled = false,
  editingEntryId,
}: {
  composer: ReturnType<typeof useEntryComposer>;
  visible: boolean;
  options: ReturnType<typeof useAssetLinkOptions>;
  cashShortcut: boolean;
  disabled?: boolean;
  editingEntryId?: string;
}) {
  useAppTheme();
  const { draft, userId, members, update } = composer;
  const canLinkAssets = members.some((member) => member.userId === userId);
  const link = draft.assetLink;
  const cash = portfolio.assets.filter((asset) => asset.kind === "cash" && !asset.deleted_on);
  const loans = portfolio.assets.filter((asset) => asset.kind === "loan" && !asset.deleted_on);
  const repayment = draft.categoryId === Config.loanCategoryId && draft.type === "expense";
  const installment = draft.installmentMonths > ONE_TIME_INSTALLMENT_MONTHS;
  function change(values: Partial<NonNullable<typeof link>>) {
    update("assetLink", {
      requestId: link?.requestId || randomUUID(),
      cashAssetId: null,
      loanAssetId: null,
      principal: "0",
      fee: "0",
      ...link,
      ...values,
    });
  }
  function selectLoan(id: string | null) {
    const selectedLoan = loans.find((loan) => loan.id === id);
    const previousLoan = loans.find((loan) => loan.id === link?.loanAssetId);
    if (selectedLoan && (!draft.content.trim() || draft.content === previousLoan?.name)) {
      update("content", selectedLoan.name);
    }
    const settings = id ? latestValuation(portfolio.valuations, id)?.details : undefined;
    const estimate =
      id && settings
        ? estimateLoanFromSettings(
            assetBalance(portfolio, id, editingEntryId),
            settings,
            draft.date,
          )
        : null;
    if (estimate && !draft.amount) update("amount", estimate.total);
    change({
      loanAssetId: id,
      principal: estimate
        ? draft.amount
          ? Math.max(0, Number(draft.amount) - Number(estimate.interest)).toFixed(
              Config.moneyDecimals,
            )
          : estimate.principal
        : id
          ? ""
          : "0",
      fee: "0",
      cashAssetId:
        settings?.defaultCashAssetId &&
        cash.some((asset) => asset.id === settings.defaultCashAssetId)
          ? settings.defaultCashAssetId
          : (link?.cashAssetId ?? null),
    });
  }
  const autoSelected = useRef(false);
  useEffect(() => {
    if (!repayment) {
      autoSelected.current = false;
      return;
    }
    if (
      !visible ||
      disabled ||
      editingEntryId ||
      !canLinkAssets ||
      error ||
      resolveDisplayCurrency() !== AssetConfig.currency ||
      installment ||
      autoSelected.current
    )
      return;
    if (link?.loanAssetId) {
      autoSelected.current = true;
      return;
    }
    if (loans.length !== 1 || !latestValuation(portfolio.valuations, loans[0].id)) return;
    autoSelected.current = true;
    selectLoan(loans[0].id);
  }, [
    repayment,
    visible,
    disabled,
    editingEntryId,
    canLinkAssets,
    installment,
    error,
    draft,
    link,
    loans,
    portfolio,
    selectLoan,
  ]);
  // Preserve the auto-selection guard if the user folds and reopens a repayment.
  if (!visible) return null;
  const supportsCurrency = resolveDisplayCurrency() === AssetConfig.currency;
  if (!supportsCurrency && !cashShortcut)
    return repayment || link ? <EntryDetailCaption>{Copy.currency}</EntryDetailCaption> : null;
  if (!canLinkAssets || !supportsCurrency)
    return link ? (
      <EntryDetailCard description={supportsCurrency ? disconnectDescription : Copy.currency}>
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => update("assetLink", undefined)}
          style={getAssetStyles().row}
        >
          <Text style={getAssetStyles().action}>{Copy.disconnect}</Text>
        </Pressable>
      </EntryDetailCard>
    ) : null;
  if (loading) {
    if (cashShortcut)
      return (
        <EntryDetailCard>
          <View style={getAssetStyles().row}>
            <Text style={getAssetStyles().label}>{AssetCopy.loading}</Text>
          </View>
        </EntryDetailCard>
      );
    return repayment || link ? <EntryDetailCaption>{AssetCopy.loading}</EntryDetailCaption> : null;
  }
  if (
    !cashShortcut &&
    link &&
    [link.cashAssetId, link.loanAssetId].some(
      (id) => id && !portfolio.assets.some((asset) => asset.id === id),
    ) &&
    !error
  )
    return <EntryDetailCaption>{AssetCopy.privateLink}</EntryDetailCaption>;
  if (!cash.length && !loans.length && !error && !link)
    return repayment && members.length <= 1 ? (
      <EntryDetailCaption warning>{Copy.loanRequired}</EntryDetailCaption>
    ) : null;
  const valuation = link?.loanAssetId
    ? latestValuation(portfolio.valuations, link.loanAssetId)
    : undefined;
  const balance = link?.loanAssetId ? assetBalance(portfolio, link.loanAssetId, editingEntryId) : 0;
  const details = valuation?.details;
  const suggestion = details ? estimateLoanFromSettings(balance, details, draft.date) : null;
  const validationError = entryAssetLinkError(
    draft,
    portfolio,
    editingEntryId,
    members.length <= 1,
  );
  const recent =
    cashShortcut && Boolean(link?.cashAssetId) && link?.cashAssetId === composer.recentCashAssetId;
  const cashLabel =
    draft.type === "income"
      ? recent
        ? Copy.recentDeposit
        : Copy.deposit
      : recent
        ? Copy.recentWithdrawal
        : Copy.withdrawal;
  const showCash = cash.length > 0 || Boolean(link?.cashAssetId);
  if (!showCash && !repayment && !installment && !error && !validationError) return null;

  function applySuggestion() {
    if (!suggestion || !link) return;
    const principal = draft.amount
      ? Math.max(
          0,
          Number(draft.amount) - Number(suggestion.interest) - Number(link.fee || 0),
        ).toFixed(Config.moneyDecimals)
      : suggestion.principal;
    if (!draft.amount) update("amount", suggestion.total);
    change({ principal });
  }

  return (
    <View style={EntryDetailSectionsStyle} pointerEvents={disabled ? "none" : "auto"}>
      {error ? (
        <EntryDetailCard description={Copy.loadError} warning>
          <Pressable accessibilityRole="button" onPress={retry} style={getAssetStyles().row}>
            <Text style={getAssetStyles().action}>{Copy.retry}</Text>
          </Pressable>
        </EntryDetailCard>
      ) : null}
      {installment ? (
        <EntryDetailCaption warning={Boolean(validationError)}>{Copy.oneTime}</EntryDetailCaption>
      ) : (
        <>
          {showCash ? (
            <EntryDetailCard>
              <AssetLinkMenu
                inline
                label={cashLabel}
                value={link?.cashAssetId}
                options={cash}
                disabled={disabled}
                onChange={(id) => {
                  if (!id && !link?.loanAssetId) update("assetLink", undefined);
                  else change({ cashAssetId: id });
                }}
              />
            </EntryDetailCard>
          ) : null}
          {repayment ? (
            <>
              <EntryDetailCard
                description={link?.loanAssetId && !suggestion ? Copy.manual : undefined}
              >
                <AssetLinkMenu
                  inline
                  label={Copy.loan}
                  value={link?.loanAssetId}
                  options={loans}
                  disabled={disabled}
                  onChange={selectLoan}
                />
                {link?.loanAssetId && suggestion ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={disabled}
                    style={getAssetStyles().row}
                    onPress={applySuggestion}
                  >
                    <Text style={getAssetStyles().action}>{Copy.suggest}</Text>
                  </Pressable>
                ) : null}
              </EntryDetailCard>
              {link?.loanAssetId ? (
                <EntryRepaymentFields
                  link={link}
                  balance={balance}
                  interest={repaymentInterest(draft)}
                  disabled={disabled}
                  onChange={change}
                />
              ) : null}
            </>
          ) : null}
        </>
      )}
      {!error && validationError && validationError !== Copy.oneTime ? (
        <EntryDetailCaption warning>{validationError}</EntryDetailCaption>
      ) : null}
    </View>
  );
}
