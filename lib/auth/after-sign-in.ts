// Where to go after signing in, when someone started from a page like
// firdam.com/women, created an account, confirmed their email and came back.
const KEY = 'firdam_after_sign_in';

const safe = (p: string | null | undefined): string | null => (p && p.startsWith('/') && !p.startsWith('//') ? p : null);

/** Remember a same-site page to return to after the next sign-in. */
export function rememberAfterSignIn(path: string | null | undefined): void {
  const p = safe(path);
  if (!p) return;
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* private mode: nothing to remember */
  }
}

/** The remembered page (used once), or the fallback. */
export function afterSignIn(fallback = '/dashboard'): string {
  try {
    const p = safe(localStorage.getItem(KEY));
    localStorage.removeItem(KEY);
    return p ?? fallback;
  } catch {
    return fallback;
  }
}
