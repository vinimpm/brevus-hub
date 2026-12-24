import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/prisma';

export const hashEmail = (email: string) => createHash('sha256').update(email.trim().toLowerCase()).digest('hex');

function sign(emailHash: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET ausente.');
  return createHmac('sha256', secret).update(`unsubscribe:${emailHash}`).digest('hex');
}

// O link leva o hash, nunca o e-mail, e a assinatura impede descadastrar terceiros.
export function unsubscribeUrl(email: string) {
  const hash = hashEmail(email);
  const base = (process.env.NEXTAUTH_URL || 'http://localhost:3100').replace(/\/$/, '');
  return `${base}/api/unsubscribe?t=${hash}.${sign(hash)}`;
}

/** Devolve o hash do e-mail se o token for válido. */
export function readToken(token: string | null): string | null {
  const match = /^([0-9a-f]{64})\.([0-9a-f]{64})$/.exec(token ?? '');
  if (!match) return null;
  return timingSafeEqual(Buffer.from(match[2]), Buffer.from(sign(match[1]))) ? match[1] : null;
}

export async function unsubscribe(emailHash: string) {
  await prisma.prospectSuppression.upsert({ where: { emailHash }, update: {}, create: { emailHash } });
  await prisma.$executeRaw`
    UPDATE prospects SET status = 'UNSUBSCRIBED', "updatedAt" = now()
    WHERE encode(sha256(convert_to(lower(email), 'UTF8')), 'hex') = ${emailHash}`;
}
