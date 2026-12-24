'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Save, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CATEGORIES, CATEGORY_KEYS, DEFAULT_RADIUS_KM, MAX_RADIUS_KM, SOURCE_LABEL,
  type Category, type ProspectDTO, type SearchResult,
} from '@/lib/prospects/types';

const STATUS: Record<string, string> = {
  NEW: 'Novo', QUEUED: 'Na fila', SENT: 'Enviado', REPLIED: 'Respondeu',
  CONVERTED: 'Cadastrou', BOUNCED: 'E-mail inválido', UNSUBSCRIBED: 'Descadastrado',
};

interface Filters {
  radiusKm: number;
  categories: Category[];
  onlyWithEmail: boolean;
}

interface Saved {
  total: number;
  withEmail: number;
  prospects: ProspectDTO[];
}

const n = (v: number) => v.toLocaleString('pt-BR');

function formatPhone(p: string | null) {
  if (!p) return '—';
  return `(${p.slice(0, 2)}) ${p.slice(2, -4)}-${p.slice(-4)}`;
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error || 'Não foi possível concluir. Tente de novo.');
  return data as T;
}

const th = 'px-3 py-2 text-left font-medium';
const td = 'px-3 py-2 align-top';

export function ProspectsView() {
  const [tab, setTab] = useState<'search' | 'saved'>('search');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({
    radiusKm: DEFAULT_RADIUS_KM,
    categories: ['barbearia', 'manicure', 'cabelo', 'salao'],
    onlyWithEmail: true,
  });
  // Guarda os filtros da busca exibida: "Salvar todos" grava o que está na
  // tela, mesmo que os campos tenham mudado depois.
  const [result, setResult] = useState<(SearchResult & { filters: Filters }) | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [busy, setBusy] = useState<'search' | 'save' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadSaved = useCallback(async () => {
    const res = await fetch('/api/prospects').catch(() => null);
    if (res?.ok) setSaved(await res.json());
    else setError('Não foi possível carregar os leads salvos.');
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  function toggleCategory(c: Category) {
    setFilters((f) => ({
      ...f,
      categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c],
    }));
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy('search');
    setError('');
    setNotice('');
    try {
      const data = await post<SearchResult>('/api/prospects/search', { query, ...filters });
      setResult({ ...data, filters });
    } catch (err) {
      setResult(null);
      setError((err as Error).message);
    }
    setBusy(null);
  }

  async function saveAll() {
    if (!result) return;
    setBusy('save');
    setError('');
    try {
      const { saved: count } = await post<{ saved: number }>('/api/prospects/save', {
        area: result.area,
        ...result.filters,
      });
      setNotice(`${n(count)} leads novos salvos.`);
      setResult({
        ...result,
        alreadySaved: result.total,
        leads: result.leads.map((l) => ({ ...l, saved: true })),
      });
      await loadSaved();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(null);
  }

  const toSave = result ? result.total - result.alreadySaved : 0;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-6">
        <h1 className="text-lg font-semibold">Prospects</h1>
        <div className="flex gap-1 text-sm" role="tablist">
          {([['search', 'Buscar'], ['saved', `Salvos${saved ? ` (${n(saved.total)})` : ''}`]] as const).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn('rounded-lg px-3 py-1.5', tab === id ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">{notice}</p>}

      {tab === 'search' ? (
        <>
          <form onSubmit={search} className="space-y-3 rounded-lg border border-white/10 bg-white/5 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-[260px] flex-1 text-xs text-white/60">
                Região ou endereço
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ex.: Tatuapé ou Rua Augusta, 1500"
                  required
                  minLength={3}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30"
                />
              </label>
              <label className="text-xs text-white/60">
                Raio (km)
                <input
                  type="number"
                  min={0.5}
                  max={MAX_RADIUS_KM}
                  step={0.5}
                  required
                  value={Number.isNaN(filters.radiusKm) ? '' : filters.radiusKm}
                  onChange={(e) => setFilters((f) => ({ ...f, radiusKm: e.target.valueAsNumber }))}
                  className="mt-1 block w-24 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white"
                />
              </label>
              <button
                type="submit"
                disabled={busy !== null || filters.categories.length === 0}
                className="flex items-center gap-2 rounded-lg bg-brevus-purple px-4 py-2 text-sm font-medium text-white hover:bg-brevus-purple-light disabled:opacity-50"
              >
                {busy === 'search' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Buscar
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {CATEGORY_KEYS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={filters.categories.includes(c)}
                  onClick={() => toggleCategory(c)}
                  className={cn(
                    'rounded-full border px-3 py-1',
                    filters.categories.includes(c)
                      ? 'border-brevus-cyan/60 bg-brevus-cyan/10 text-white'
                      : 'border-white/10 text-white/50 hover:text-white',
                  )}
                >
                  {CATEGORIES[c]}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-2 text-white/70">
                <input
                  type="checkbox"
                  checked={filters.onlyWithEmail}
                  onChange={(e) => setFilters((f) => ({ ...f, onlyWithEmail: e.target.checked }))}
                />
                Só com e-mail
              </label>
            </div>
          </form>

          {result && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-sm">
                  <p>
                    <strong>{n(result.total)}</strong> leads em até {result.filters.radiusKm.toLocaleString('pt-BR')} km de{' '}
                    {result.area.label}
                  </p>
                  <p className="text-xs text-white/50">
                    {n(result.withEmail)} com e-mail · {n(result.alreadySaved)} já na sua base
                    {result.total > result.leads.length && ` · mostrando os ${result.leads.length} primeiros`}
                  </p>
                </div>
                <button
                  onClick={saveAll}
                  disabled={busy !== null || toSave === 0}
                  className="ml-auto flex items-center gap-2 rounded-lg bg-brevus-cyan px-4 py-2 text-sm font-medium text-black hover:opacity-90 disabled:opacity-40"
                >
                  {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {toSave === 0 ? 'Todos já salvos' : `Salvar todos (${n(toSave)})`}
                </button>
              </div>
              {result.leads.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-white/10">
                  <table className="w-full text-[13px]">
                    <thead className="bg-white/5 text-xs text-white/50">
                      <tr>
                        <th className={th}>Nome</th><th className={th}>Categoria</th><th className={th}>E-mail</th>
                        <th className={th}>Telefone</th><th className={th}>Endereço</th><th className={th}>Distância</th>
                        <th className={th}>Fonte</th><th className={th}>Na base</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {result.leads.map((l) => (
                        <tr key={l.sourceKey}>
                          <td className={td}>
                            {l.social ? (
                              <a href={l.social} target="_blank" rel="noopener noreferrer" className="hover:underline">{l.name}</a>
                            ) : l.name}
                          </td>
                          <td className={td}>{CATEGORIES[l.category as Category] ?? l.category}</td>
                          <td className={td}>{l.email ?? '—'}</td>
                          <td className={cn(td, 'whitespace-nowrap')}>{formatPhone(l.phone)}</td>
                          <td className={cn(td, 'text-white/60')}>{[l.address, l.neighborhood].filter(Boolean).join(', ') || '—'}</td>
                          <td className={cn(td, 'whitespace-nowrap')}>{l.distanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km</td>
                          <td className={cn(td, 'whitespace-nowrap text-white/60')}>{l.sources.map((s) => SOURCE_LABEL[s] ?? s).join(' + ')}</td>
                          <td className={td}>{l.saved ? 'Sim' : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      ) : !saved ? (
        <p className="text-sm text-white/40">Carregando…</p>
      ) : saved.total === 0 ? (
        <p className="text-sm text-white/40">Nenhum lead salvo ainda. Busque uma região e clique em “Salvar todos”.</p>
      ) : (
        <section className="space-y-3">
          <p className="text-xs text-white/50">
            {n(saved.total)} leads, {n(saved.withEmail)} com e-mail
            {saved.total > saved.prospects.length && ` · mostrando os ${saved.prospects.length} mais recentes`}
          </p>
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-[13px]">
              <thead className="bg-white/5 text-xs text-white/50">
                <tr>
                  <th className={th}>Nome</th><th className={th}>Categoria</th><th className={th}>E-mail</th>
                  <th className={th}>Telefone</th><th className={th}>Busca</th><th className={th}>Fonte</th><th className={th}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {saved.prospects.map((p) => (
                  <tr key={p.id}>
                    <td className={td}>{p.name}</td>
                    <td className={td}>{CATEGORIES[p.category as Category] ?? p.category}</td>
                    <td className={td}>{p.email ?? '—'}</td>
                    <td className={cn(td, 'whitespace-nowrap')}>{formatPhone(p.phone)}</td>
                    <td className={cn(td, 'text-white/60')}>{p.searchLabel}</td>
                    <td className={cn(td, 'whitespace-nowrap text-white/60')}>{p.sources.map((s) => SOURCE_LABEL[s] ?? s).join(' + ')}</td>
                    <td className={td}>{STATUS[p.status] ?? p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
