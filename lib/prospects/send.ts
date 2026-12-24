import { resolveMx } from 'dns/promises';
import { prisma } from '@/lib/prisma';
import { createMailer, smtpConfigured } from '@/delivery/smtp';
import { renderMessage } from './message';
import { hashEmail } from './unsubscribe';
import { STATUS_LABEL, type Message, type PreviewResult, type SendResult } from './types';

const NO_SMTP = 'Falta configurar a caixa de e-mail (variáveis SMTP).';

const testTo = () => process.env.HUB_OWNER_EMAIL || null;

export function testBlocker(): string | null {
  if (!testTo()) return 'Falta configurar HUB_OWNER_EMAIL.';
  return smtpConfigured() ? null : NO_SMTP;
}

/** O envio real nasce travado: só abre por variável, depois do app publicado. */
export function realBlocker(): string | null {
  if (process.env.PROSPECTS_SEND_ENABLED !== 'true') return 'Envio real travado até o app estar publicado.';
  return smtpConfigured() ? null : NO_SMTP;
}

async function hasMailServer(domain: string): Promise<boolean> {
  try {
    return (await resolveMx(domain)).some((r) => r.exchange && r.exchange !== '.');
  } catch (e) {
    // Só reprova quando o DNS responde que não existe; falha de rede não condena o lead.
    return !['ENOTFOUND', 'ENODATA'].includes((e as NodeJS.ErrnoException).code ?? '');
  }
}

/** Leads escolhidos, na ordem da seleção, com o motivo de quem não pode receber. */
async function loadSelection(ids: string[]) {
  const rows = await prisma.prospect.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, email: true, sources: true, status: true },
  });
  const hashes = rows.flatMap((r) => (r.email ? [hashEmail(r.email)] : []));
  const suppressed = new Set(
    (await prisma.prospectSuppression.findMany({ where: { emailHash: { in: hashes } } })).map((s) => s.emailHash),
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  return Promise.all(
    ids.flatMap((id) => byId.get(id) ?? []).map(async (lead) => {
      let blocked: string | null = null;
      if (!lead.email) blocked = 'Sem e-mail';
      else if (suppressed.has(hashEmail(lead.email))) blocked = 'Descadastrado';
      else if (lead.status !== 'NEW') blocked = STATUS_LABEL[lead.status];
      else if (!(await hasMailServer(lead.email.split('@')[1] ?? ''))) blocked = 'Domínio não recebe e-mail';
      return { ...lead, blocked };
    }),
  );
}

export async function previewSend(ids: string[], message: Message): Promise<PreviewResult> {
  const items = (await loadSelection(ids)).map(({ id, name, email, sources, blocked }) => {
    const { subject, html } = email ? renderMessage(message, { name, email, sources }) : { subject: '', html: '' };
    return { id, name, email, blocked, subject, html };
  });
  return { items, testTo: testTo(), testBlocked: testBlocker(), realBlocked: realBlocker() };
}

/** Quantos envios reais ainda cabem hoje (dia de São Paulo, UTC-3). */
async function remainingToday(): Promise<number> {
  const limit = Number(process.env.PROSPECTS_DAILY_LIMIT || 20);
  const day = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const used = await prisma.prospectSend.count({
    where: { test: false, ok: true, createdAt: { gte: new Date(`${day}T03:00:00Z`) } },
  });
  return Math.max(0, (Number.isFinite(limit) ? limit : 20) - used);
}

export class SendError extends Error {}

/**
 * Teste: o e-mail de cada lead vai para o dono e nada muda no lead.
 * Real: reserva o lead (NEW -> QUEUED) antes de enviar, então ninguém recebe duas vezes.
 */
export async function sendSelection(ids: string[], message: Message, test: boolean): Promise<SendResult> {
  const blocker = test ? testBlocker() : realBlocker();
  if (blocker) throw new SendError(blocker);

  const selection = await loadSelection(ids);
  const allowed = selection.filter((l) => !l.blocked);
  if (!test) {
    const left = await remainingToday();
    if (allowed.length > left) throw new SendError(`O limite de hoje permite mais ${left}. Você selecionou ${allowed.length}.`);
  }

  const result: SendResult = { sent: 0, failed: [], skipped: selection.length - allowed.length };
  const mailer = createMailer();
  try {
    for (const lead of allowed) {
      if (!test) {
        const { count } = await prisma.prospect.updateMany({
          where: { id: lead.id, status: 'NEW' },
          data: { status: 'QUEUED' },
        });
        if (count === 0) {
          result.skipped++;
          continue;
        }
      }
      const email = lead.email!;
      const to = test ? testTo()! : email;
      // O link de descadastro é de quem recebe: clicar no teste não descadastra o lead.
      const { subject, html, text, unsubscribe } = renderMessage(message, { ...lead, email: to });
      let error: string | null = null;
      let invalidAddress = false;
      try {
        await mailer.sendMail({
          from: process.env.SMTP_FROM,
          to,
          subject: test ? `[TESTE] ${subject}` : subject,
          html,
          text,
          headers: {
            'List-Unsubscribe': `<${unsubscribe}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        });
      } catch (e) {
        const err = e as Error & { code?: string; responseCode?: number };
        error = err.message.slice(0, 300);
        invalidAddress = err.code === 'EENVELOPE' && [550, 551, 553].includes(err.responseCode ?? 0);
      }
      if (!test) {
        await prisma.prospect.updateMany({
          where: { id: lead.id, status: 'QUEUED' },
          data: { status: !error ? 'SENT' : invalidAddress ? 'BOUNCED' : 'NEW' },
        });
      }
      await prisma.prospectSend.create({ data: { prospectId: lead.id, message, test, ok: !error, error } });
      if (error) result.failed.push({ name: lead.name, error });
      else result.sent++;
    }
  } finally {
    mailer.close();
  }
  return result;
}
