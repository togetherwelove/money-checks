export const RECOVERY_TYPE = "recovery";

export function readRecoveryToken(url: URL): string | null {
  const params = new URLSearchParams(url.hash.slice(1));
  const token = params.get("token_hash");
  if (
    url.search ||
    params.get("type") !== RECOVERY_TYPE ||
    params.getAll("type").length !== 1 ||
    params.getAll("token_hash").length !== 1 ||
    !token ||
    !/^[a-zA-Z0-9_-]+$/.test(token)
  ) {
    return null;
  }
  for (const key of params.keys()) {
    if (key !== "type" && key !== "token_hash") return null;
  }
  return token;
}
