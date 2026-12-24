/** The message of an error, without what Paseo adds to the errors of calls to the host. */
export function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/^Request failed: /, "").replace(/ requestType=.*$/s, "");
}
