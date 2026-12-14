type PerformanceTraceContext = Record<string, unknown>;
type PerformanceTrace = (step: string, context?: PerformanceTraceContext) => void;

const skipTrace: PerformanceTrace = () => {};
export const logDevelopmentTrace =
  process.env.EXPO_PUBLIC_VERBOSE_LOGS === "1" && __DEV__ ? printTrace : undefined;

function printTrace(scope: string, step: string, context?: PerformanceTraceContext) {
  let line = `[${scope}] ${step}`;
  for (const [key, value] of Object.entries(context ?? {})) {
    const isMetric = typeof value === "number" && (key.endsWith("Ms") || key.endsWith("Count"));
    if (isMetric || typeof value === "boolean") {
      line += ` ${key}=${value}`;
    }
  }
  console.info(line);
}

export function createPerformanceTrace(
  scope: string,
  context?: PerformanceTraceContext,
): PerformanceTrace {
  if (!logDevelopmentTrace) return skipTrace;
  const startedAt = Date.now();

  return (step, nextContext) => {
    logDevelopmentTrace(scope, step, {
      elapsedMs: Date.now() - startedAt,
      ...context,
      ...nextContext,
    });
  };
}
