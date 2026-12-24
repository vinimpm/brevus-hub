'use client';

import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  CATEGORIES, MAX_PER_SEND, SOURCE_LABEL, STATUS_KEYS, STATUS_LABEL,
  type Category, type ProspectDTO, type Status,
} from '@/lib/prospects/types';
import { ProspectsPager } from './ProspectsPager';
import { ProspectsReview } from './ProspectsReview';
import { formatPhone, n, td, th, toggleAll } from './prospects-ui';

interface Saved {
  total: number;
  matching: number;
  prospects: ProspectDTO[];
}

export function ProspectsSaved({ onTotal }: { onTotal: (total: number) => void }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status | ''>('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Saved | null>(null);
  const [error, setError] = useState('');
  // A seleção continua valendo ao trocar de página ou de filtro.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reviewing, setReviewing] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    const params = new URLSearchParams({ q, page: String(page), ...(status && { status }) });
    try {
      const res = await fetch(`/api/prospects?${params}`, { signal });
      if (!res.ok) throw new Error();
      const body: Saved = await res.json();
      setData(body);
      setError('');
      onTotal(body.total);
    } catch {
      if (!signal?.aborted) setError('Não foi possível carregar os leads salvos.');
    }
  }, [q, page, status, onTotal]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => load(controller.signal), 250); // espera a digitação
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  if (reviewing) {
    return (
      <ProspectsReview
        ids={[...selected]}
        onRemove={(id) => setSelected((s) => toggleAll(s, [id], false))}
        onBack={() => {
          setReviewing(false);
          load();
        }}
        onSent={() => setSelected(new Set())}
      />
    );
  }

  if (error) return <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>;
  if (!data) return <p className="text-sm text-white/40">Carregando…</p>;
  if (data.total === 0) {
    return <p className="text-sm text-white/40">Nenhum lead salvo ainda. Busque uma região e salve os que interessam.</p>;
  }

  const selectable = data.prospects.filter((p) => p.email && p.status === 'NEW').map((p) => p.id);
  const allOn = selectable.length > 0 && selectable.every((id) => selected.has(id));
  const tooMany = selected.size > MAX_PER_SEND;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[240px] flex-1 text-xs text-white/60">
          Procurar nos salvos
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="Nome, e-mail, bairro ou região buscada"
            className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30"
          />
        </label>
        <label className="text-xs text-white/60">
          Status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as Status | '');
              setPage(0);
            }}
            className="mt-1 block rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 text-sm text-white"
          >
            <option value="">Todos</option>
            {STATUS_KEYS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </label>
      </div>

      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-4 rounded-lg border border-white/10 bg-neutral-900 px-4 py-3 text-sm">
        <span><strong>{n(selected.size)}</strong> selecionados</span>
        {selected.size > 0 && (
          <button onClick={() => setSelected(new Set())} className="text-xs text-white/60 underline hover:text-white">
            Limpar seleção
          </button>
        )}
        {tooMany && <span className="text-xs text-amber-300">Escolha no máximo {MAX_PER_SEND} por envio.</span>}
        <button
          onClick={() => setReviewing(true)}
          disabled={selected.size === 0 || tooMany}
          className="ml-auto rounded-lg bg-brevus-cyan px-4 py-2 text-sm font-medium text-black hover:opacity-90 disabled:opacity-40"
        >
          Revisar e-mails
        </button>
      </div>

      <p className="text-xs text-white/50">{n(data.matching)} de {n(data.total)} leads salvos</p>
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
              <th className={th}>Telefone</th><th className={th}>Bairro</th><th className={th}>Fonte</th><th className={th}>Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.prospects.map((p) => (
              <tr key={p.id} className={cn(selected.has(p.id) && 'bg-brevus-cyan/5')}>
                <td className={td}>
                  <input
                    type="checkbox"
                    aria-label={`Selecionar ${p.name}`}
                    checked={selected.has(p.id)}
                    disabled={!selected.has(p.id) && !selectable.includes(p.id)}
                    onChange={(e) => setSelected((s) => toggleAll(s, [p.id], e.target.checked))}
                  />
                </td>
                <td className={td}>
                  {p.social ? (
                    <a href={p.social} target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 hover:decoration-white">{p.name}</a>
                  ) : p.name}
                </td>
                <td className={td}>{CATEGORIES[p.category as Category] ?? p.category}</td>
                <td className={td}>{p.email ?? '—'}</td>
                <td className={cn(td, 'whitespace-nowrap')}>{formatPhone(p.phone)}</td>
                <td className={cn(td, 'text-white/60')}>{p.neighborhood ?? '—'}</td>
                <td className={cn(td, 'whitespace-nowrap text-white/60')}>{p.sources.map((s) => SOURCE_LABEL[s] ?? s).join(' + ')}</td>
                <td className={cn(td, 'whitespace-nowrap')}>{STATUS_LABEL[p.status as Status] ?? p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ProspectsPager page={page} total={data.matching} disabled={false} onPage={setPage} />
    </section>
  );
}
