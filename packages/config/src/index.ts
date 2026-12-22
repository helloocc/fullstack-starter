type Environment = Record<string, string | undefined>;

function parseUrl(value: string | undefined, name: string, protocols: string[], errors: string[]) {
  if (!value) {
    errors.push(`${name} is required`);
    return null;
  }
  try {
    const url = new URL(value);
    if (!protocols.includes(url.protocol) || !url.hostname) throw new Error('invalid URL');
    return url;
  } catch {
    errors.push(`${name} must be a valid ${protocols.join(' or ')} URL`);
    return null;
  }
}

export function validateApiEnvironment(environment: Environment): { warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const production = environment.NODE_ENV === 'production';

  for (const name of ['DATABASE_URL', 'DIRECT_URL'] as const) {
    const url = parseUrl(environment[name], name, ['postgresql:', 'postgres:'], errors);
    if (url && url.pathname === '/') errors.push(`${name} must include a database name`);
  }

  const secret = environment.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) errors.push('BETTER_AUTH_SECRET must contain at least 32 characters');
  else if (production && /replace-with|change.?me|your[-_]secret/i.test(secret)) errors.push('BETTER_AUTH_SECRET must be changed from the example value');

  const authUrl = parseUrl(environment.BETTER_AUTH_URL ?? (production ? undefined : 'http://localhost:3000'), 'BETTER_AUTH_URL', ['http:', 'https:'], errors);
  const origins = environment.TRUSTED_ORIGINS ?? (production ? undefined : 'http://localhost:3000');
  if (!origins) errors.push('TRUSTED_ORIGINS is required');
  else {
    const trusted = origins.split(',').map((value) => value.trim());
    for (const origin of trusted) {
      const url = parseUrl(origin, 'TRUSTED_ORIGINS entry', ['http:', 'https:'], errors);
      if (url && url.origin !== origin.replace(/\/$/, '')) errors.push('TRUSTED_ORIGINS entries must be origins without paths');
    }
    if (authUrl && !trusted.some((origin) => origin.replace(/\/$/, '') === authUrl.origin)) errors.push('TRUSTED_ORIGINS must include the BETTER_AUTH_URL origin');
  }

  for (const [name, fallback, maximum] of [
    ['API_PORT', 3001, 65535],
    ['SESSION_EXPIRES_IN_SECONDS', 28800, undefined],
    ['SESSION_UPDATE_AGE_SECONDS', 3600, undefined],
    ['LOGIN_RATE_LIMIT_PER_MINUTE', 5, undefined],
    ['PASSWORD_RESET_RATE_LIMIT_PER_MINUTE', 3, undefined],
    ['PASSWORD_RESET_EXPIRES_IN_SECONDS', 3600, undefined],
  ] as const) {
    const value = environment[name] === undefined ? fallback : Number(environment[name]);
    if (!Number.isSafeInteger(value) || value <= 0 || (maximum && value > maximum)) errors.push(`${name} must be a positive integer${maximum ? ` no greater than ${maximum}` : ''}`);
  }
  if (Number(environment.SESSION_UPDATE_AGE_SECONDS ?? 3600) >= Number(environment.SESSION_EXPIRES_IN_SECONDS ?? 28800)) errors.push('SESSION_UPDATE_AGE_SECONDS must be less than SESSION_EXPIRES_IN_SECONDS');

  if (Boolean(environment.RESEND_API_KEY) !== Boolean(environment.EMAIL_FROM)) errors.push('RESEND_API_KEY and EMAIL_FROM must be configured together');
  if (production && !environment.RESEND_API_KEY && !environment.EMAIL_FROM) warnings.push('Password reset email is disabled; set RESEND_API_KEY and EMAIL_FROM to enable it');
  if (errors.length) throw new Error(`Invalid API configuration:\n- ${errors.join('\n- ')}`);
  return { warnings };
}
