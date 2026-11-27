let sessionPending: Promise<unknown> | null = null;
export function waitForMemberSession(pending: Promise<unknown>) { sessionPending = pending; pending.finally(() => { if (sessionPending === pending) sessionPending = null; }).catch(() => undefined); }
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (path !== "session" && sessionPending) await sessionPending;
  const timeout = AbortSignal.timeout(20000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const response = await fetch(`/api/cxa/${path}`, {
    ...options,
    signal,
    headers: { "Content-Type": "application/json", ...options.headers },
    cache: "no-store",
  }).catch((error: Error) => {
    if (options.signal?.aborted) throw options.signal.reason || error;
    if (timeout.aborted || error.name === "TimeoutError")
      throw new Error("استغرق الاتصال بالخدمة وقتًا أطول من المتوقع. أعد المحاولة.");
    if (error.name === "AbortError") throw error;
    throw new Error("الخدمة غير متاحة مؤقتًا. تأكد من تشغيل التطبيق ثم أعد المحاولة.");
  });
  const data = await response.json().catch(() => {
    throw new Error("تعذر قراءة استجابة الخدمة. أعد المحاولة.");
  });
  if (!response.ok)
    throw new Error(data.error || "تعذر إكمال العملية. أعد المحاولة.");
  return data as T;
}
export const send = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
});
