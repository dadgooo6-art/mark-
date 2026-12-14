import nodemailer from 'nodemailer';
import { db } from './db';
import { decryptSettingSecret, encryptSettingSecret } from './security';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  source: 'env' | 'db' | 'none';
}

export function getEffectiveSmtpConfig(): SmtpConfig {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return {
      host: process.env.SMTP_HOST.trim(),
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true' || Number(process.env.SMTP_PORT) === 465,
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS,
      from: (process.env.SMTP_FROM || process.env.SMTP_USER).trim(),
      source: 'env',
    };
  }

  const row = db
    .prepare('SELECT value_json FROM system_settings WHERE key = ?')
    .get('smtp_config') as { value_json: string } | undefined;

  if (row) {
    try {
      const parsed = JSON.parse(row.value_json) as {
        host?: string;
        port?: number;
        secure?: boolean;
        user?: string;
        encryptedPass?: string;
        from?: string;
      };
      const pass = parsed.encryptedPass ? decryptSettingSecret(parsed.encryptedPass) : '';
      if (parsed.host && parsed.user && pass) {
        return {
          host: parsed.host.trim(),
          port: Number(parsed.port || 587),
          secure: Boolean(parsed.secure),
          user: parsed.user.trim(),
          pass,
          from: (parsed.from || parsed.user).trim(),
          source: 'db',
        };
      }
    } catch {
      // Ignore malformed stored settings
    }
  }

  return {
    host: '',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    from: '',
    source: 'none',
  };
}

export function saveDbSmtpConfig(
  input: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass?: string;
    from: string;
  },
  updatedByUserId: number
): void {
  const existingRow = db
    .prepare('SELECT value_json FROM system_settings WHERE key = ?')
    .get('smtp_config') as { value_json: string } | undefined;

  let encryptedPass = '';
  if (input.pass && input.pass.trim().length > 0) {
    encryptedPass = encryptSettingSecret(input.pass.trim());
  } else if (existingRow) {
    try {
      const prev = JSON.parse(existingRow.value_json) as { encryptedPass?: string };
      encryptedPass = prev.encryptedPass || '';
    } catch {
      encryptedPass = '';
    }
  }

  const payload = JSON.stringify({
    host: input.host.trim(),
    port: Number(input.port) || 587,
    secure: Boolean(input.secure),
    user: input.user.trim(),
    encryptedPass,
    from: (input.from || input.user).trim(),
  });

  db.prepare(`
    INSERT INTO system_settings (key, value_json, is_secret, updated_by, updated_at)
    VALUES ('smtp_config', ?, 1, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET
      value_json = excluded.value_json,
      updated_by = excluded.updated_by,
      updated_at = datetime('now')
  `).run(payload, updatedByUserId);
}

export async function verifySmtpConnection(): Promise<{
  ok: boolean;
  source: SmtpConfig['source'];
  message: string;
}> {
  const cfg = getEffectiveSmtpConfig();
  if (cfg.source === 'none') {
    return {
      ok: false,
      source: 'none',
      message: 'SMTP is not configured yet. Configure SMTP settings or environment variables first.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
    });
    await transporter.verify();
    return { ok: true, source: cfg.source, message: 'SMTP connection verified successfully.' };
  } catch (err) {
    return {
      ok: false,
      source: cfg.source,
      message: err instanceof Error ? err.message : 'SMTP verification failed',
    };
  }
}

export async function sendRecruitmentEmail(params: {
  applicationId: number;
  to: string;
  subject: string;
  text: string;
  html: string;
  notificationType: string;
}): Promise<{
  notificationId: number;
  status: 'sent' | 'failed';
  messageId?: string;
  errorMessage?: string;
}> {
  const insertRes = db
    .prepare(`
      INSERT INTO email_notifications (
        application_id, recipient_email, subject, body, notification_type, status
      ) VALUES (?, ?, ?, ?, ?, 'pending')
    `)
    .run(params.applicationId, params.to, params.subject, params.text, params.notificationType);

  const notificationId = Number(insertRes.lastInsertRowid);
  const cfg = getEffectiveSmtpConfig();

  if (cfg.source === 'none') {
    const errMsg = 'SMTP provider is not configured. Email was not marked as sent.';
    db.prepare(`
      UPDATE email_notifications
      SET status = 'failed', error_message = ?
      WHERE id = ?
    `).run(errMsg, notificationId);
    return { notificationId, status: 'failed', errorMessage: errMsg };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });

    const info = await transporter.sendMail({
      from: cfg.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    if (!info || !info.messageId) {
      throw new Error('SMTP provider did not confirm messageId');
    }

    db.prepare(`
      UPDATE email_notifications
      SET status = 'sent', provider_message_id = ?, sent_at = datetime('now'), error_message = NULL
      WHERE id = ?
    `).run(info.messageId, notificationId);

    return { notificationId, status: 'sent', messageId: info.messageId };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown SMTP error';
    db.prepare(`
      UPDATE email_notifications
      SET status = 'failed', error_message = ?
      WHERE id = ?
    `).run(errMsg, notificationId);
    return { notificationId, status: 'failed', errorMessage: errMsg };
  }
}
