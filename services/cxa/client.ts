export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api/cxa/${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    cache: "no-store",
  }).catch((error: Error) => {
    if (error.name === "AbortError") throw error;
    throw new Error("تعذر الاتصال بالخدمة. تحقق من اتصالك ثم أعد المحاولة.");
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error || "تعذر إكمال العملية. أعد المحاولة.");
  return data as T;
}
export const send = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
});
