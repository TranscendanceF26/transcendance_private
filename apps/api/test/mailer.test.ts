// Owned by platform. The account emails: the message format, and a whole SMTP exchange against a fake server.
import { createServer, type Server } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { formatMessage, parseFrom, replyCode, sendMail } from '../src/platform/mailer';

describe('formatMessage', () => {
  const msg = formatMessage('noreply@stepzero.local', { to: 'alex@example.com', subject: 'Hi\r\nBcc: evil@example.com', text: 'line 1\n.starts with a dot\nend' }, new Date(Date.UTC(2026, 11, 10)), 'id-1');

  it('writes the headers, a blank line, then the body with CRLF and ends with a lone dot', () => {
    expect(msg).toContain('From: Stepzero <noreply@stepzero.local>\r\nTo: <alex@example.com>\r\n');
    expect(msg).toContain('Message-ID: <id-1@stepzero.local>\r\n');
    expect(msg).toContain('Content-Type: text/plain; charset=utf-8\r\n');
    expect(msg).toContain('\r\n\r\nline 1\r\n');
    expect(msg.endsWith('\r\nend\r\n.\r\n')).toBe(true);
  });

  it('doubles a leading dot, so a body line never ends the message', () => {
    expect(msg).toContain('\r\n..starts with a dot\r\n');
  });

  it('keeps a subject on one line: no header can be injected', () => {
    expect(msg).toContain('Subject: Hi Bcc: evil@example.com\r\n');
    expect(msg).not.toMatch(/^Bcc:/m);
  });
});

describe('parseFrom', () => {
  it('reads MAIL_FROM with or without a name', () => {
    expect(parseFrom('Stepzero <noreply@stepzero.local>')).toEqual({ name: 'Stepzero', address: 'noreply@stepzero.local' });
    expect(parseFrom('"Stepzero team" <noreply@stepzero.local>')).toEqual({ name: 'Stepzero team', address: 'noreply@stepzero.local' });
    expect(parseFrom('noreply@stepzero.local')).toEqual({ name: 'Stepzero', address: 'noreply@stepzero.local' });
    expect(() => parseFrom('Stepzero <not an address>')).toThrow('Not an email address.');
  });

  it('puts the name in From and only the address in MAIL FROM', () => {
    expect(formatMessage('Team <a@b.co>', { to: 'c@d.co', subject: 's', text: 't' })).toContain('From: Team <a@b.co>\r\n');
  });
});

describe('replyCode', () => {
  it('reads the code on the last line of a multi-line reply', () => {
    expect(replyCode('250-mailpit\r\n250-8BITMIME\r\n250 SMTPUTF8\r\n')).toBe(250);
    expect(replyCode('550 No such user\r\n')).toBe(550);
  });
});

describe('sendMail', () => {
  let server: Server | undefined;
  afterEach(() => server?.close());

  /** A fake SMTP server; `rcpt` is its answer to RCPT TO. Resolves the commands and the message it received. */
  function fakeSmtp(rcpt = '250 OK') {
    const got = { commands: [] as string[], data: '' };
    server = createServer((s) => {
      let inData = false, buf = '';
      s.write('220 fake ESMTP\r\n');
      s.on('data', (chunk) => {
        buf += chunk.toString();
        if (inData) {
          const end = buf.indexOf('\r\n.\r\n');
          if (end === -1) return;
          got.data = buf.slice(0, end + 5);
          buf = buf.slice(end + 5);
          inData = false;
          s.write('250 queued\r\n');
        }
        let i: number;
        while (!inData && (i = buf.indexOf('\r\n')) !== -1) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 2);
          got.commands.push(line);
          if (line.startsWith('EHLO')) s.write('250-fake\r\n250 8BITMIME\r\n');
          else if (line.startsWith('RCPT')) s.write(`${rcpt}\r\n`);
          else if (line === 'DATA') { inData = true; s.write('354 go ahead\r\n'); }
          else if (line === 'QUIT') { s.end('221 bye\r\n'); }
          else s.write('250 OK\r\n');
        }
      });
    });
    return new Promise<{ port: number; got: typeof got }>((resolve) => server!.listen(0, '127.0.0.1', () => resolve({ port: (server!.address() as { port: number }).port, got })));
  }

  it('sends one message through the whole SMTP exchange', async () => {
    const { port, got } = await fakeSmtp();
    await sendMail({ host: '127.0.0.1', port, from: 'Stepzero <noreply@stepzero.local>' }, { to: 'alex@example.com', subject: 'Your export', text: 'Hello' });
    expect(got.commands.slice(0, 4)).toEqual(['EHLO stepzero', 'MAIL FROM:<noreply@stepzero.local>', 'RCPT TO:<alex@example.com>', 'DATA']);
    expect(got.data).toContain('Subject: Your export\r\n');
    expect(got.data).toContain('\r\n\r\nHello\r\n.\r\n');
  });

  it('fails when the server refuses the recipient', async () => {
    const { port } = await fakeSmtp('550 No such user');
    await expect(sendMail({ host: '127.0.0.1', port, from: 'noreply@stepzero.local' }, { to: 'alex@example.com', subject: 'x', text: 'y' })).rejects.toThrow('550 No such user');
  });

  it('refuses an address that could smuggle a command', async () => {
    await expect(sendMail({ host: '127.0.0.1', port: 1, from: 'noreply@stepzero.local' }, { to: 'a@b.c>\r\nRCPT TO:<x@y.z', subject: 'x', text: 'y' })).rejects.toThrow('Not an email address.');
  });

  it('fails, without hanging, when nothing listens', async () => {
    const { port } = await fakeSmtp();
    await new Promise((r) => server!.close(r));
    server = undefined;
    await expect(sendMail({ host: '127.0.0.1', port, from: 'noreply@stepzero.local', timeoutMs: 2000 }, { to: 'alex@example.com', subject: 'x', text: 'y' })).rejects.toThrow();
  });
});
