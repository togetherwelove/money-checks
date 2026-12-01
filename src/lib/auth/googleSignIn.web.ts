import { signInWithWebProvider } from "./webSocialSignIn";

export function canUseGoogleSignIn(): boolean {
  return true;
}

export function isGoogleSignInRedirectUrl(_redirectUrl: string): boolean {
  return false;
}

export function isGoogleSignInCancelled(_error: unknown): boolean {
  return false;
}

export async function completeGoogleSignInRedirect(_redirectUrl: string): Promise<void> {}

export function signInWithGoogle(): Promise<void> {
  return signInWithWebProvider("google");
}
