'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Loader2, Users } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { inviteLink } from '@/features/family/shared-household-card';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { tr } from '@/lib/i18n';

/**
 * "Share this plan with your family": joins them to the household (made here if
 * there is none yet), where they see the same Ramadan plan, tonight's steps and the
 * shopping list. The invite is tied to their email, like every household invite.
 */
export function RamadanShareCard() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      toast.error(tr('Enter a valid email address.'));
      return;
    }
    setBusy(true);
    try {
      let { data: hh } = await supabase.from('households').select('id').maybeSingle();
      if (!hh) {
        const { data: id, error } = await supabase.rpc('create_household', { household_name: tr('Our family') });
        if (error) throw error;
        hh = { id: id as string };
      }
      const { data: inv, error } = await supabase
        .from('household_invites')
        .insert({ household_id: hh.id, email: value })
        .select('token')
        .single();
      if (error || !inv) throw error ?? new Error(tr('Something went wrong. Please try again.'));
      const url = inviteLink(inv.token);
      setLink(url);
      setEmail('');
      const text = tr('Assalamu alaikum! Here is our Ramadan plan on Firdam: tonight’s steps and the shopping list. Sign in with {0}, then open this link: {1}', [value, url]);
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ text }).catch(() => {});
      } else {
        await navigator.clipboard.writeText(text).catch(() => {});
        toast.success(tr('Invite copied: send it to them by message or email.'));
      }
    } catch (e) {
      const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : '';
      toast.error(/full/i.test(msg) ? tr('Your household is full. Firdam Family lets up to 8 people share it.') : msg || tr('Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
          <Users className="h-5 w-5 text-primary" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{tr('Share this plan with your family')}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{tr('They see the same plan, tonight’s steps and the shopping list. Everyone’s allergies are checked.')}</p>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              share();
            }}
          >
            <label htmlFor="ramadan-share-email" className="sr-only">
              {tr('Their email')}
            </label>
            <Input id="ramadan-share-email" type="email" inputMode="email" autoComplete="off" placeholder={tr('Their email')} value={email} onChange={(e) => setEmail(e.target.value)} className="min-w-0 flex-[1_1_200px]" />
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tr('Share')}
            </Button>
          </form>
          {link && (
            <button type="button" onClick={copy} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? tr('Copied') : tr('Copy the invite link')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
