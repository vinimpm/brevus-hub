import { NextRequest, NextResponse } from 'next/server';
import { readToken, unsubscribe } from '@/lib/prospects/unsubscribe';

export const dynamic = 'force-dynamic';

// Rota pública: é o link do e-mail. O acesso é validado pela assinatura do token.
function page(title: string, body: string, status = 200) {
  return new NextResponse(
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;background:#f4f2fb;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#2b2740"><main style="max-width:420px;margin:64px auto;padding:32px;background:#fff;border-radius:12px">
<h1 style="font-size:20px;margin:0 0 12px">${title}</h1>${body}</main></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer' } },
  );
}

const invalid = () => page('Link inválido', '<p>Não foi possível reconhecer este link. Responda ao e-mail e nós removemos você.</p>', 400);

// GET só pergunta: antivírus de e-mail abrem links sozinhos e descadastrariam a pessoa.
export async function GET(req: NextRequest) {
  if (!readToken(req.nextUrl.searchParams.get('t'))) return invalid();
  return page(
    'Parar de receber e-mails da Brevus?',
    '<form method="post"><button style="background:#4a28bd;color:#fff;border:0;border-radius:8px;padding:12px 20px;font-size:15px;cursor:pointer">Sim, descadastrar</button></form>',
  );
}

export async function POST(req: NextRequest) {
  const hash = readToken(req.nextUrl.searchParams.get('t'));
  if (!hash) return invalid();
  await unsubscribe(hash);
  return page('Pronto', '<p>Você não vai mais receber e-mails da Brevus.</p>');
}
