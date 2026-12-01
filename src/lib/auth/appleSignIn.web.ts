import { signInWithWebProvider } from "./webSocialSignIn";

export function canUseAppleSignIn(): boolean {
  return true;
}

export function isAppleSignInCancelled(_error: unknown): boolean {
  return false;
}

export function signInWithApple(): Promise<void> {
  return signInWithWebProvider("apple");
}
