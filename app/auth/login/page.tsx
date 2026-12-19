'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { signIn, getAuthErrorMessage } from '@/lib/auth/auth-service';
import { emailSchema } from '@/lib/auth/validation';
import { Turnstile, TURNSTILE_SITE_KEY } from '@/components/auth/turnstile';
import { afterSignIn } from '@/lib/auth/after-sign-in';
import { tr, trn } from '@/lib/i18n';
import { GOOGLE_CLIENT_ID, GoogleIdentityButton } from '@/components/auth/google-identity-button';

export default function LoginPage() {
  return (
    <React.Suspense fallback={null}>
      <LoginForm />
    </React.Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [errors, setErrors] = React.useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [captcha, setCaptcha] = React.useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = React.useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      setErrors({ email: emailResult.error.issues[0].message });
      return;
    }
    if (!password) {
      setErrors({ password: 'Password is required.' });
      return;
    }

    if (TURNSTILE_SITE_KEY && !captcha) {
      toast.message(tr('One moment — we’re checking you’re not a bot.'));
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await signIn(supabase, email, password, captcha);

      // Force a session read so @supabase/ssr commits the auth cookies to the
      // browser before we navigate. Without this, the middleware on /dashboard
      // can run before the cookies are set and bounce the user back to login.
      await supabase.auth.getSession();

      const redirect = searchParams.get('redirect') ?? afterSignIn();
      // Two-step verification: ask for the code from the authenticator app.
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
        router.push(`/verify-2fa?redirect=${encodeURIComponent(redirect)}`);
        return;
      }
      router.push(redirect);
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
      setCaptchaReset((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  // Coming back from an email link that expired or was already used.
  React.useEffect(() => {
    if (searchParams.get('link') === 'expired') toast.error(tr('This link has expired or was already used. Sign in, or ask for a new link.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const googleDone = React.useCallback(() => {
    const next = searchParams.get('redirect') ?? afterSignIn();
    router.push(next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
    router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirect = searchParams.get('redirect') ?? afterSignIn();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirect)}`,
        },
      });
      if (error) throw error;
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
      setGoogleLoading(false);
    }
  };

  return (
    <AuthShell
      title={tr('Welcome back')}
      description={tr('Sign in to your Firdam account to continue.')}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="email">{tr('Email')}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder={tr('you@example.com')}
              className="pl-9"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!errors.email}
            />
          </div>
          {errors.email && (
            <p className="text-xs text-destructive">{errors.email}</p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{tr('Password')}</Label>
            <Link
              href="/auth/forgot-password"
              className="text-xs font-medium text-primary hover:underline"
            >
              {tr('Forgot password?')}
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              className="pl-9"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!errors.password}
            />
          </div>
          {errors.password && (
            <p className="text-xs text-destructive">{trn(errors.password)}</p>
          )}
        </div>

        <Turnstile onToken={setCaptcha} resetKey={captchaReset} />

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {tr('Signing in…')}
            </>
          ) : (
            <>
              {tr('Sign in')}
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          {tr('or')}
        </span>
        <Separator className="flex-1" />
      </div>

      {GOOGLE_CLIENT_ID ? (
        <GoogleIdentityButton text="continue_with" onSignedIn={googleDone} />
      ) : (
        <Button
          variant="outline"
          className="w-full"
          size="lg"
          onClick={handleGoogleSignIn}
          disabled={loading || googleLoading}
        >
          {googleLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {tr('Connecting…')}
            </>
          ) : (
            tr('Continue with Google')
          )}
        </Button>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {tr('Don\'t have an account?')}{' '}
        <Link
          href="/auth/register"
          className="font-medium text-primary hover:underline"
        >
          {tr('Create one')}
        </Link>
      </p>
    </AuthShell>
  );
}
