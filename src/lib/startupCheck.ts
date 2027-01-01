import { StartupCheck, StartupCopy } from "../constants/startup";

export async function runStartupCheck<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
  timeoutMs: number = StartupCheck.timeoutMs,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel = () => {};
  try {
    return await new Promise<T>((resolve, reject) => {
      cancel = () => {
        reject(new Error(StartupCopy.failed));
        controller.abort();
      };
      if (signal.aborted) {
        cancel();
        return;
      }
      signal.addEventListener("abort", cancel, { once: true });
      timer = setTimeout(() => {
        reject(new Error(StartupCopy.timedOut));
        controller.abort();
      }, timeoutMs);
      Promise.resolve()
        .then(async () => {
          if (!controller.signal.aborted) resolve(await operation(controller.signal));
        })
        .catch(reject);
    });
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

export function startupErrorMessage(error: unknown): string {
  return error instanceof Error && error.message === StartupCopy.timedOut
    ? StartupCopy.timedOut
    : StartupCopy.failed;
}
