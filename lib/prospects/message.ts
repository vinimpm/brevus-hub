import type { Message } from './types';
import { unsubscribeUrl } from './unsubscribe';

// Uma promessa só, com duas entradas. Não prometer clientes novos nem falar de planos.
const COPY: Record<Message, { subject: string; opening: string }> = {
  A: {
    subject: 'Sua agenda tem horário vago?',
    opening: 'Seu Instagram tem seguidores. Sua agenda tem horário vago?',
  },
  B: {
    subject: 'Pare de trocar mensagem para marcar horário',
    opening: 'Pare de trocar mensagem para marcar horário.',
  },
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function origin(sources: string[]) {
  const names = [
    sources.includes('receita') && 'no cadastro público de empresas da Receita Federal',
    sources.includes('overture') && 'no mapa aberto Overture Maps',
  ].filter(Boolean);
  return names.join(' e ') || 'em uma base pública de empresas';
}

export function renderMessage(message: Message, lead: { name: string; email: string; sources: string[] }) {
  const { subject, opening } = COPY[message];
  const link = `https://brevus.com.br/agenda-gratis/?o=email&v=${message.toLowerCase()}`;
  const unsubscribe = unsubscribeUrl(lead.email);
  const promise =
    'Com a Brevus, você coloca seu link no Instagram e no WhatsApp. O cliente escolhe um horário livre e marca sozinho.';
  const founders =
    'Os 100 primeiros que receberem um agendamento pelo link usam de graça para sempre, com taxa 0%.';
  const why = `Somos a Brevus, um app de agendamento. Encontramos o contato de ${lead.name} ${origin(lead.sources)}.`;

  const p = 'margin:0 0 16px;font-size:15px;line-height:1.6;color:#3b3654';
  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;background-color:#ffffff;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;background-color:#ffffff">
<p style="margin:0 0 16px;font-size:18px;line-height:1.4;font-weight:700;color:#2b2740">${esc(opening)}</p>
<p style="${p}">${esc(promise)}</p>
<p style="${p}">${esc(founders)}</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background-color:#4a28bd;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:12px 22px;border-radius:8px">Criar meu link grátis</a></p>
<p style="margin:0;padding-top:16px;border-top:1px solid #e6e2f3;font-size:12px;line-height:1.6;color:#6b6480">${esc(why)} <a href="${esc(unsubscribe)}" style="color:#4a28bd">Não quero mais receber</a>.</p>
</div></body></html>`;
  const text = [opening, promise, founders, `Criar meu link grátis: ${link}`, `${why}\nNão quero mais receber: ${unsubscribe}`].join('\n\n');
  return { subject, html, text, unsubscribe };
}
