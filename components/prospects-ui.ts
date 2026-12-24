// Pequenos utilitários comuns às telas de Prospects.
export const n = (v: number) => v.toLocaleString('pt-BR');

export function formatPhone(p: string | null) {
  if (!p) return '—';
  return `(${p.slice(0, 2)}) ${p.slice(2, -4)}-${p.slice(-4)}`;
}

export async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error || 'Não foi possível concluir. Tente de novo.');
  return data as T;
}

/** Marca ou desmarca vários itens, devolvendo um conjunto novo. */
export function toggleAll<T>(set: Set<T>, items: T[], on: boolean): Set<T> {
  const next = new Set(set);
  items.forEach((i) => (on ? next.add(i) : next.delete(i)));
  return next;
}

export const th = 'px-3 py-2 text-left font-medium';
export const td = 'px-3 py-2 align-top';
export const secondaryButton =
  'rounded-lg border border-white/15 px-4 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-40';
