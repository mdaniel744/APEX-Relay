export async function ask<T = Record<string, string>>(
  action: string,
  fields: object = {},
): Promise<T> {
  const r = await fetch("/api/store", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action }),
  });
  const data = await r.json().catch(() => null);
  if (!data)
    throw Error(
      r.status === 403
        ? "Please open the store at its configured address and try again."
        : "The store could not confirm your request. Check your connection and try again.",
    );
  if (!r.ok) throw Error(data.error || "Please try again.");
  return data;
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Please retry";
