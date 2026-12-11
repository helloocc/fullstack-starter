import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { db } from '@starter/db';
const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 32) throw new Error('BETTER_AUTH_SECRET must contain at least 32 characters');
const positiveSeconds = (value: string | undefined, fallback: number, name: string) => {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`${name} must be a positive integer`);
  return parsed;
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
export const auth = betterAuth({
  basePath: '/api/v1/auth',
  baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  secret,
  database: prismaAdapter(db, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    disableSignUp: process.env.ALLOW_SIGN_UP !== 'true',
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: positiveSeconds(process.env.PASSWORD_RESET_EXPIRES_IN_SECONDS, 3600, 'PASSWORD_RESET_EXPIRES_IN_SECONDS'),
    sendResetPassword: async ({ user, url }) => {
      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.EMAIL_FROM;
      if (!apiKey || !from) {
        if (process.env.NODE_ENV !== 'production') console.info(`[auth] Password setup/reset link for ${user.email}: ${url}`);
        else console.error('[auth] Password reset email is not configured; set RESEND_API_KEY and EMAIL_FROM');
        return;
      }
      try {
        const expiresInMinutes = positiveSeconds(process.env.PASSWORD_RESET_EXPIRES_IN_SECONDS, 3600, 'PASSWORD_RESET_EXPIRES_IN_SECONDS') / 60;
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from,
            to: [user.email],
            subject: '重置管理后台密码',
            text: `你好 ${user.name}，请打开以下链接设置新密码。链接有效期为 ${expiresInMinutes} 分钟：${url}`,
            html: `<p>你好 ${escapeHtml(user.name)}，</p><p>请点击下方链接设置新密码。链接将在 ${expiresInMinutes} 分钟后失效。</p><p><a href="${escapeHtml(url)}">设置新密码</a></p><p>如果你没有发起此请求，请忽略本邮件。</p>`,
          }),
        });
        if (!response.ok) console.error('[auth] Password reset email delivery failed', response.status, await response.text().catch(() => ''));
      } catch (error) {
        console.error('[auth] Password reset email delivery failed', error);
      }
    },
    onPasswordReset: async ({ user }, request) => {
      await db.auditLog.create({ data: { userId: user.id, action: 'password_reset', module: 'auth', ip: request?.headers.get('x-forwarded-for'), userAgent: request?.headers.get('user-agent') } }).catch((error) => console.error('[auth] Failed to record password reset audit event', error));
    },
  },
  session: {
    expiresIn: positiveSeconds(process.env.SESSION_EXPIRES_IN_SECONDS, 8 * 60 * 60, 'SESSION_EXPIRES_IN_SECONDS'),
    updateAge: positiveSeconds(process.env.SESSION_UPDATE_AGE_SECONDS, 60 * 60, 'SESSION_UPDATE_AGE_SECONDS'),
  },
  rateLimit: {
    enabled: true,
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: positiveSeconds(process.env.LOGIN_RATE_LIMIT_PER_MINUTE, 5, 'LOGIN_RATE_LIMIT_PER_MINUTE') },
      '/request-password-reset': { window: 60, max: positiveSeconds(process.env.PASSWORD_RESET_RATE_LIMIT_PER_MINUTE, 3, 'PASSWORD_RESET_RATE_LIMIT_PER_MINUTE') },
      '/reset-password': { window: 60, max: 5 },
    },
  },
  user: { additionalFields: { disabled: { type: 'boolean', defaultValue: false, input: false } } },
  trustedOrigins: (process.env.TRUSTED_ORIGINS ?? 'http://localhost:3000').split(','),
  advanced: { useSecureCookies: process.env.BETTER_AUTH_URL?.startsWith('https://') ?? false },
  databaseHooks: { session: { create: { before: async (session) => {
    const user = await db.user.findUnique({ where: { id: session.userId }, select: { disabled: true } });
    if (!user || user.disabled) return false;
  } } } },
});
