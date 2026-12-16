import { useState } from "react";

export function useSignUpAgreements() {
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const all = terms && privacy;
  function setAll(checked: boolean) {
    setTerms(checked);
    setPrivacy(checked);
  }
  return {
    all,
    terms,
    privacy,
    toggleAll: () => setAll(!all),
    toggleTerms: () => setTerms((checked) => !checked),
    togglePrivacy: () => setPrivacy((checked) => !checked),
    reset: () => setAll(false),
  };
}
