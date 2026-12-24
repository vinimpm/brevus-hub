'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { Message, PreviewResult, SendResult } from '@/lib/prospects/types';
import { post, secondaryButton } from './prospects-ui';

const MESSAGES: Record<Message, string> = {
  A: 'Seguidores e horário vago',
  B: 'Pare de trocar mensagem',
};

const people = (v: number) => (v === 1 ? '1 pessoa' : `${v} pessoas`);

export function ProspectsReview({ ids, onRemove, onBack, onSent }: {
  ids: string[];
  onRemove: (id: string) => void;
  onBack: () => void;
  onSent: () => void;
}) {
  const [message, setMessage] = useState<Message>('A');
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [sending, setSending] = useState<'test' | 'real' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<(SendResult & { test: boolean }) | null>(null);
  const [finished, setFinished] = useState(false);
  // A prévia traz a seleção inicial; remover alguém não exige buscar tudo de novo.
  const [initialIds] = useState(ids);

  useEffect(() => {
    let current = true;
    setPreview(null);
    post<PreviewResult>('/api/prospects/send', { ids: initialIds, message, mode: 'preview' })
      .then((p) => current && setPreview(p))
      .catch((e: Error) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [initialIds, message]);

  const items = preview?.items.filter((i) => finished || ids.includes(i.id)) ?? [];
  const ready = items.filter((i) => !i.blocked);
  const open = items.find((i) => i.id === openId) ?? ready[0];

  async function send(mode: 'test' | 'real') {
    setSending(mode);
    setError('');
    setResult(null);
    setConfirming(false);
    try {
      const r = await post<SendResult>('/api/prospects/send', { ids: ready.map((i) => i.id), message, mode });
      setResult({ ...r, test: mode === 'test' });
      if (mode === 'real') {
        setFinished(true);
        onSent();
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setSending(null);
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} disabled={sending !== null} className={secondaryButton}>Voltar aos leads</button>
        <h2 className="text-base font-semibold">Revisar e-mails</h2>
        <fieldset className="ml-auto flex gap-2 text-xs" disabled={sending !== null || finished}>
          <legend className="sr-only">Mensagem</legend>
          {(Object.keys(MESSAGES) as Message[]).map((m) => (
            <button
              key={m}
              aria-pressed={message === m}
              onClick={() => {
                setMessage(m);
                setConfirming(false);
              }}
              className={cn('rounded-lg border px-3 py-2', message === m ? 'border-brevus-cyan/60 bg-brevus-cyan/10 text-white' : 'border-white/10 text-white/60 hover:text-white')}
            >
              {m}: {MESSAGES[m]}
            </button>
          ))}
        </fieldset>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      {result && (
        <div role="status" className={cn('rounded-lg px-3 py-2 text-sm', result.failed.length ? 'bg-amber-500/10 text-amber-200' : 'bg-emerald-500/10 text-emerald-300')}>
          {result.test ? `Teste: ${result.sent} e-mails enviados para ${preview?.testTo}.` : `Enviado para ${people(result.sent)}.`}
          {result.skipped > 0 && ` ${result.skipped} ignorados.`}
          {result.failed.map((f) => <p key={f.name}>Falhou em {f.name}: {f.error}</p>)}
        </div>
      )}

      {!preview ? (
        !error && <p className="text-sm text-white/40">Preparando a prévia…</p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <ul className="divide-y divide-white/5 self-start rounded-lg border border-white/10">
              {items.map((i) => (
                <li key={i.id} className={cn('flex items-start gap-2 px-3 py-2 text-[13px]', open?.id === i.id && 'bg-white/10')}>
                  <button onClick={() => setOpenId(i.id)} disabled={!i.html} className="min-w-0 flex-1 text-left">
                    <span className="block truncate">{i.name}</span>
                    <span className="block truncate text-white/50">{i.email ?? 'Sem e-mail'}</span>
                    {i.blocked && <span className="text-xs text-amber-300">Não recebe: {i.blocked}</span>}
                  </button>
                  {!finished && (
                    <button
                      onClick={() => {
                        setConfirming(false);
                        onRemove(i.id);
                      }}
                      disabled={sending !== null}
                      className="text-xs text-white/50 underline hover:text-white"
                      aria-label={`Remover ${i.name}`}
                    >
                      Remover
                    </button>
                  )}
                </li>
              ))}
              {items.length === 0 && <li className="px-3 py-4 text-sm text-white/40">Ninguém selecionado.</li>}
            </ul>
            {open?.html && (
              <div className="overflow-hidden rounded-lg border border-white/10 bg-white">
                <div className="border-b border-gray-200 px-4 py-3 text-sm text-gray-700">
                  <p className="font-semibold text-gray-900">{open.subject}</p>
                  <p>Para: {open.email}</p>
                </div>
                <iframe title="Prévia do e-mail" sandbox="" srcDoc={open.html} className="h-[460px] w-full" />
              </div>
            )}
          </div>

          {!finished && (
            <div className="space-y-3 rounded-lg border border-white/10 bg-white/5 p-4 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => send('test')} disabled={sending !== null || !!preview.testBlocked || ready.length === 0} className={secondaryButton}>
                  {sending === 'test' ? 'Enviando teste…' : `Enviar teste para mim (${ready.length})`}
                </button>
                <span className="text-xs text-white/60">
                  {preview.testBlocked ?? `Os e-mails acima chegam em ${preview.testTo}. Nenhum lead recebe.`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
                {confirming ? (
                  <>
                    <span>Enviar agora para {people(ready.length)}? Não dá para desfazer.</span>
                    <button onClick={() => send('real')} className="rounded-lg bg-brevus-cyan px-4 py-2 font-medium text-black">Sim, enviar</button>
                    <button onClick={() => setConfirming(false)} className={secondaryButton}>Cancelar</button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setConfirming(true)}
                      disabled={sending !== null || !!preview.realBlocked || ready.length === 0}
                      className="rounded-lg bg-brevus-cyan px-4 py-2 font-medium text-black disabled:opacity-40"
                    >
                      {sending === 'real' ? 'Enviando…' : `Enviar para ${people(ready.length)}`}
                    </button>
                    {preview.realBlocked && <span className="text-xs text-amber-300">{preview.realBlocked}</span>}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
