import nodemailer, { type Transporter } from 'nodemailer';

const REQUIRED = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'] as const;

export const smtpConfigured = () => REQUIRED.every((k) => process.env[k]);

export function createMailer(): Transporter {
  const port = Number(process.env.SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    // Fora da 465, exige criptografia antes de mandar a senha.
    requireTLS: port !== 465 && process.env.SMTP_HOST !== 'localhost',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}
