// Browser-side helpers. Credits travel as integer units: 100 units = 1.00 credit.
export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: r.ok ? 'Bad response' : 'Something went wrong' }));
  if (!r.ok) throw new Error(j.error ?? 'Something went wrong');
  return j;
}

export const fmt = (units: number) => (units / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const toUnits = (credits: string) => Math.round(parseFloat(credits) * 100);
export const x = (m: number) => `${m.toFixed(2)}×`;
