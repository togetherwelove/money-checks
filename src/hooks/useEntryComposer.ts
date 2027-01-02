import { useEffect, useRef, useState } from "react";

import { ENTRY_PHOTO_LIMIT, EntryPhotoCopy } from "../constants/entryPhotos";
import { pickImageAttachments } from "../lib/imageAttachments";
import type { useEntryMembers } from "./useEntryMembers";
import { logAppError } from "../lib/logAppError";
import { showNativeToast } from "../lib/nativeToast";
import type { LedgerEntryDraft } from "../types/ledger";
import { createDraft } from "../utils/ledgerEntries";
import { AssetLinkConfig } from "../constants/assetLink";
import { appStorage } from "../lib/appStorage";
import { readEntryComposerDraft } from "../lib/entryComposerDraftStorage";
import {
  createRecentEntryAssetLink,
  readRecentEntryAsset,
  rememberEntryAsset,
} from "../lib/recentEntryAsset";

export function useEntryComposer(
  bookId: string | null,
  selectedDate: string,
  userId: string,
  memberOptions: ReturnType<typeof useEntryMembers>,
) {
  const [recentCashAssetId, setRecentCashAssetId] = useState(() =>
    readRecentEntryAsset(appStorage, userId, bookId),
  );
  const [draft, setDraft] = useState(
    () =>
      readEntryComposerDraft(appStorage, userId, bookId)?.draft ?? {
        ...createDraft(selectedDate, userId),
        assetLink: createRecentEntryAssetLink(recentCashAssetId),
      },
  );
  const { members } = memberOptions;
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!members.length) return;
    setDraft((current) => {
      const member = members.find((item) => item.userId === current.targetMemberId);
      return member && member.displayName !== current.targetMemberName
        ? { ...current, targetMemberName: member.displayName }
        : current;
    });
  }, [members]);

  useEffect(() => {
    setDraft((current) =>
      current.amount || current.content ? current : { ...current, date: selectedDate },
    );
  }, [selectedDate]);

  const update = <K extends keyof LedgerEntryDraft>(field: K, value: LedgerEntryDraft[K]) => {
    setDraft((current) => {
      let assetLink = current.assetLink;
      if (
        (field === "categoryId" && value !== AssetLinkConfig.loanCategoryId) ||
        (field === "type" && value !== "expense")
      ) {
        if (assetLink?.loanAssetId)
          assetLink = { ...assetLink, loanAssetId: null, principal: "0", fee: "0" };
      }
      if (field === "installmentMonths" && Number(value) > 1) assetLink = undefined;
      // A loan can supply its own repayment account. Do not carry it into a payment choice.
      const changePaymentType = current.payment && field === "type" && value !== current.type;
      if (
        changePaymentType ||
        (current.payment &&
          field === "categoryId" &&
          current.categoryId === AssetLinkConfig.loanCategoryId)
      )
        assetLink = undefined;
      return {
        ...current,
        ...(current.payment && changePaymentType
          ? { payment: { source: current.payment.source } }
          : {}),
        ...(assetLink !== current.assetLink ? { assetLink } : {}),
        [field]: value,
      };
    });
  };
  const pickPhotos = async () => {
    const remaining = ENTRY_PHOTO_LIMIT - draft.photoAttachments.length;
    if (remaining <= 0) {
      showNativeToast(EntryPhotoCopy.limitReachedError);
      return;
    }
    try {
      const photos = await pickImageAttachments({ selectionLimit: remaining });
      if (mounted.current && photos.length) {
        setDraft((current) => ({
          ...current,
          photoAttachments: [...current.photoAttachments, ...photos].slice(0, ENTRY_PHOTO_LIMIT),
        }));
      }
    } catch {
      showNativeToast(EntryPhotoCopy.imagePickerError);
    }
  };
  const reset = (rememberAsset = false, next?: Pick<LedgerEntryDraft, "date" | "type">) => {
    const cashAssetId = rememberAsset ? (draft.assetLink?.cashAssetId ?? null) : recentCashAssetId;
    if (rememberAsset) {
      setRecentCashAssetId(cashAssetId);
      try {
        rememberEntryAsset(appStorage, userId, bookId, cashAssetId);
      } catch (error) {
        logAppError("EntryComposer", error, { step: "remember_asset" });
      }
    }
    const member = members.find((item) => item.userId === userId);
    setDraft({
      ...createDraft(selectedDate, member?.userId ?? userId),
      ...next,
      assetLink: createRecentEntryAssetLink(cashAssetId),
      targetMemberName: member?.displayName,
    });
  };
  return {
    draft,
    ...memberOptions,
    targetMemberMissing:
      members.length > 0 && !members.some((member) => member.userId === draft.targetMemberId),
    pickPhotos,
    setDraft,
    update,
    reset,
    userId,
    recentCashAssetId,
  };
}
