import { translate } from '@venue/shared';

/** Map a server error code from the URL to a readable English message. */
export function errorText(code?: string | null): string | null {
  if (!code) return null;
  const msg = translate('en', `errors.${code}`);
  return msg.startsWith('errors.') ? translate('en', 'errors.generic') : msg;
}
