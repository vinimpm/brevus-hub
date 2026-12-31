'use client';

import { useState } from 'react';
import { Loader2, Save, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CATEGORIES, DEFAULT_RADIUS_KM, MAX_RADIUS_KM, SEGMENTS, SOURCE_LABEL,
  type Category, type SearchResult,
} from '@/lib/prospects/types';
import { ProspectsPager } from './ProspectsPager';
import { ProspectsSaved } from './ProspectsSaved';
import { formatPhone, n, post, td, th, toggleAll } from './prospects-ui';

interface Filters {
  radiusKm: number;
  categories: Category[];
  onlyWithEmail: boolean;
}

export function ProspectsView() {
  const [tab, setTab] = useState<'search' | 'saved'>('search');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({
    radiusKm: DEFAULT_RADIUS_KM,
    categories: ['barbearia', 'manicure', 'cabelo', 'salao'],
    onlyWithEmail: true,
  });
  // Guarda a busca exibida: salvar e paginar valem para o que está na tela,
  // mesmo que os campos tenham mudado depois.
  const [result, setResult] = useState<(SearchResult & { filters: Filters; query: string; page: number }) | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [savedTotal, setSavedTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState<'search' | 'save' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function toggleCategory(c: Category) {
    setFilters((f) => ({
      ...f,
      categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c],
    }));
  }

  // Marca o segmento inteiro; se já estiver todo marcado, desmarca.
  function toggleSegment(cats: Category[]) {
    setFilters((f) => {
      const others = f.categories.filter((c) => !cats.includes(c));
      return { ...f, categories: cats.every((c) => f.categories.includes(c)) ? others : [...others, ...cats] };
    });
  }

  async function runSearch(q: string, f: Filters, page: number) {
    setBusy('search');
    setError('');
    setNotice('');
    try {
      const data = await post<SearchResult>('/api/prospects/search', { query: q, page, ...f });
      setResult({ ...data, filters: f, query: q, page });
      if (page === 0) setSelected(new Set());
    } catch (err) {
      if (page === 0) setResult(null);
      setError((err as Error).message);
    }
    setBusy(null);
  }

  async function save(sourceKeys?: string[]) {
    if (!result) return;
    setBusy('save');
    setError('');
    try {
      const { saved: count } = await post<{ saved: number }>('/api/prospects/save', {
        area: result.area,
        ...result.filters,
        sourceKeys,
      });
      setNotice(`${n(count)} leads novos salvos. Veja em “Salvos”.`);
      setSelected(new Set());
      setResult({
        ...result,
        alreadySaved: sourceKeys ? Math.min(result.total, result.alreadySaved + count) : result.total,
        leads: result.leads.map((l) => ({ ...l, saved: l.saved || !sourceKeys || sourceKeys.includes(l.sourceKey) })),
      });
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(null);
  }

  const toSave = result ? result.total - result.alreadySaved : 0;
  const selectable = result?.leads.filter((l) => !l.saved).map((l) => l.sourceKey) ?? [];
  const allOn = selectable.length > 0 && selectable.every((k) => selected.has(k));

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-6">
        <h1 className="text-lg font-semibold">Prospects</h1>
        <div className="flex gap-1 text-sm" role="tablist">
          {([['search', 'Buscar'], ['saved', `Salvos${savedTotal === null ? '' : ` (${n(savedTotal)})`}`]] as const).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                setError('');
                setNotice('');
              }}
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
          <form onSubmit={(e) => {
              e.preventDefault();
              runSearch(query, filters, 0);
            }} className="space-y-3 rounded-lg border border-white/10 bg-white/5 p-4">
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
            <div className="space-y-2 text-xs">
              {SEGMENTS.map((s) => (
                <div key={s.label} role="group" aria-label={s.label} className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    title="Marcar ou desmarcar todo o segmento"
                    aria-pressed={s.categories.every((c) => filters.categories.includes(c))}
                    onClick={() => toggleSegment(s.categories)}
                    className="w-36 text-left font-medium text-white/70 hover:text-white hover:underline"
                  >
                    {s.label}
                  </button>
                  {s.categories.map((c) => (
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
                </div>
              ))}
              <label className="flex w-fit items-center gap-2 text-white/70">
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
                    {n(result.withEmail)} com e-mail · {n(result.alreadySaved)} já na sua base · {n(selected.size)} selecionados
                  </p>
                </div>
                <button
                  onClick={() => save()}
                  disabled={busy !== null || toSave === 0}
                  className="ml-auto rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-40"
                >
                  {toSave === 0 ? 'Todos já salvos' : `Salvar todos (${n(toSave)})`}
                </button>
                <button
                  onClick={() => save([...selected])}
                  disabled={busy !== null || selected.size === 0}
                  className="flex items-center gap-2 rounded-lg bg-brevus-cyan px-4 py-2 text-sm font-medium text-black hover:opacity-90 disabled:opacity-40"
                >
                  {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Salvar selecionados ({n(selected.size)})
                </button>
              </div>
              {result.leads.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-white/10">
                  <table className="w-full text-[13px]">
                    <thead className="bg-white/5 text-xs text-white/50">
                      <tr>
                        <th className={th}>
                          <input
                            type="checkbox"
                            aria-label="Selecionar todos desta página"
                            checked={allOn}
                            disabled={selectable.length === 0}
                            onChange={(e) => setSelected((s) => toggleAll(s, selectable, e.target.checked))}
                          />
                        </th>
                        <th className={th}>Nome</th><th className={th}>Categoria</th><th className={th}>E-mail</th>
                        <th className={th}>Telefone</th><th className={th}>Endereço</th><th className={th}>Distância</th>
                        <th className={th}>Fonte</th><th className={th}>Na base</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {result.leads.map((l) => (
                        <tr key={l.sourceKey}>
                          <td className={td}>
                            <input
                              type="checkbox"
                              aria-label={`Selecionar ${l.name}`}
                              checked={selected.has(l.sourceKey)}
                              disabled={l.saved}
                              onChange={(e) => setSelected((s) => toggleAll(s, [l.sourceKey], e.target.checked))}
                            />
                          </td>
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
              <ProspectsPager
                page={result.page}
                total={result.total}
                disabled={busy !== null}
                onPage={(p) => runSearch(result.query, result.filters, p)}
              />
            </section>
          )}
        </>
      ) : (
        <ProspectsSaved onTotal={setSavedTotal} />
      )}
    </div>
  );
}
