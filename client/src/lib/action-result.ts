/** What every data server action returns. Errors carry a safe message only, never SQL. */
export type ActionError = "unauthorized" | "forbidden" | "not_found" | "conflict" | "invalid" | "offline" | "plan" | "failed";
/** On a conflict, `latest` holds the record as it is now, so the screen can show it. */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError; message: string; latest?: T };

export const fail = (error: ActionError, message: string): { ok: false; error: ActionError; message: string } => ({ ok: false, error, message });
export const ok = <T>(data: T): { ok: true; data: T } => ({ ok: true, data });
