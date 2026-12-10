// Owned by platform. Sends the account emails (GDPR export and deletion) over plain SMTP: Mailpit in Docker
// (SMTP_HOST, SMTP_PORT, MAIL_FROM in .env; MAIL_FROM may carry a name: "Stepzero <noreply@...>"). A small client on node:net, enough for one text message per connection.
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { connect, type Socket } from 'node:net';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  from: string;
  timeoutMs?: number;
}

const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();
const address = (s: string) => {
  const a = oneLine(s);
  if (!/^[^\s<>@]+@[^\s<>@]+$/.test(a)) throw new Error('Not an email address.');
  return a;
};

/** MAIL_FROM as "Stepzero <noreply@example.com>" or a bare address. */
export function parseFrom(s: string): { name: string; address: string } {
  const m = /^(.*)<([^<>]+)>$/.exec(oneLine(s));
  const name = (m?.[1] ?? '').replace(/["<>]/g, '').trim();
  return { name: name || 'Stepzero', address: address(m ? m[2]! : s) };
}

/** The message as sent after DATA: headers, a blank line, the body with CRLF line ends and dot-stuffing, the final dot. */
export function formatMessage(from: string, mail: Mail, date = new Date(), id = randomUUID()): string {
  const sender = parseFrom(from), domain = sender.address.split('@')[1] ?? 'localhost';
  const headers = [
    `From: ${sender.name} <${sender.address}>`,
    `To: <${mail.to}>`,
    `Subject: ${oneLine(mail.subject)}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: <${id}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
  ];
  const body = mail.text.replace(/\r?\n/g, '\r\n').split('\r\n').map((l) => (l.startsWith('.') ? `.${l}` : l));
  return `${[...headers, '', ...body].join('\r\n')}\r\n.\r\n`;
}

/** Reads SMTP replies from the socket: a reply ends with a line whose 4th character is a space ("250 OK"). */
function replies(socket: Socket) {
  let buffer = '', failure: Error | null = null;
  const ready: string[] = [];
  const waiting: { resolve: (r: string) => void; reject: (e: Error) => void }[] = [];
  const fail = (e: Error) => {
    const first = (failure ??= e);
    for (const w of waiting.splice(0)) w.reject(first);
  };
  socket.on('data', (chunk: Buffer | string) => {
    buffer += chunk.toString();
    for (let end = buffer.search(/^\d{3} .*\r\n/m); end !== -1; end = buffer.search(/^\d{3} .*\r\n/m)) {
      const lineEnd = buffer.indexOf('\r\n', end) + 2;
      const reply = buffer.slice(0, lineEnd);
      buffer = buffer.slice(lineEnd);
      const w = waiting.shift();
      if (w) w.resolve(reply);
      else ready.push(reply);
    }
  });
  socket.on('error', fail);
  socket.on('timeout', () => {
    fail(new Error('SMTP timeout.'));
    socket.destroy();
  });
  socket.on('close', () => fail(new Error('SMTP connection closed.')));
  return (): Promise<string> => {
    const r = ready.shift();
    if (r !== undefined) return Promise.resolve(r);
    if (failure) return Promise.reject(failure);
    return new Promise((resolve, reject) => waiting.push({ resolve, reject }));
  };
}

/** The code of a (possibly multi-line) reply: the first 3 characters of its last line. */
export const replyCode = (reply: string) => Number(reply.trimEnd().split('\r\n').pop()?.slice(0, 3));

export async function sendMail(cfg: SmtpConfig, mail: Mail): Promise<void> {
  const from = parseFrom(cfg.from).address, to = address(mail.to);
  const socket = connect(cfg.port, cfg.host);
  socket.setEncoding('utf8');
  socket.setTimeout(cfg.timeoutMs ?? 10_000);
  const next = replies(socket);
  const expect = async (codes: number[]) => {
    const reply = await next();
    if (!codes.includes(replyCode(reply))) throw new Error(`SMTP: unexpected reply ${oneLine(reply).slice(0, 120)}`);
  };
  const send = (data: string, codes: number[]) => {
    socket.write(data);
    return expect(codes);
  };
  try {
    await expect([220]);
    await send('EHLO stepzero\r\n', [250]);
    await send(`MAIL FROM:<${from}>\r\n`, [250]);
    await send(`RCPT TO:<${to}>\r\n`, [250, 251]);
    await send('DATA\r\n', [354]);
    await send(formatMessage(cfg.from, { ...mail, to }), [250]);
    socket.write('QUIT\r\n');
  } finally {
    socket.end();
  }
}

@Injectable()
export class Mailer {
  private readonly log = new Logger(Mailer.name);

  /** Sends, or returns false (and logs why, never the address) when mail is not configured or the server refuses. */
  async send(mail: Mail): Promise<boolean> {
    const host = process.env.SMTP_HOST, from = process.env.MAIL_FROM;
    if (!host || !from) {
      this.log.warn('Mail not sent: SMTP_HOST or MAIL_FROM is not set.');
      return false;
    }
    try {
      await sendMail({ host, port: Number(process.env.SMTP_PORT ?? 25), from }, mail);
      return true;
    } catch (e) {
      this.log.warn(`Mail not sent: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }
}
