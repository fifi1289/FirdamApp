'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Lock } from 'lucide-react';

import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { COUNTRIES } from '@/features/groceries/partners';
import {
  WOMEN_NOTE_MAX,
  WOMEN_OTHER_MAX,
  WOMEN_ROLES,
  WOMEN_SKILLS,
  womenProblem,
  type WomenAnswer,
  type WomenRole,
} from '@/features/women/women-network';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { tr, trn } from '@/lib/i18n';

const EMPTY: WomenAnswer = {
  role: 'work',
  skills: [],
  other_skill: null,
  country: null,
  online_ok: true,
  note: null,
  contact_ok: false,
};

/**
 * "Women helping women" sign-up: looking for work, hiring, or both. Needs a free
 * Firdam account so each sister can come back and change her answer. Only the
 * Firdam team sees the answers.
 */
export function WomenForm() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { user, loading } = useAuth();
  const [a, setA] = useState<WomenAnswer>(EMPTY);
  const [roleChosen, setRoleChosen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    supabase
      .from('women_network')
      .select('role, skills, other_skill, country, online_ok, note, contact_ok')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        setA(data as WomenAnswer);
        setRoleChosen(true);
        setSaved(true);
        setEditing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supabase, user]);

  const toggleSkill = (s: string) =>
    setA((cur) => ({ ...cur, skills: cur.skills.includes(s) ? cur.skills.filter((x) => x !== s) : [...cur.skills, s] }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const why = roleChosen ? womenProblem(a) : 'Choose what you are looking for.';
    if (why) return setProblem(tr(why));
    setBusy(true);
    setProblem(null);
    const { error } = await supabase.from('women_network').upsert(
      {
        role: a.role,
        skills: a.skills,
        other_skill: a.other_skill?.trim() || null,
        country: a.country,
        online_ok: a.online_ok,
        note: a.note?.trim() || null,
        contact_ok: a.contact_ok,
      },
      { onConflict: 'user_id' }
    );
    setBusy(false);
    if (error) return setProblem(tr('Something went wrong. Please try again.'));
    setSaved(true);
    setEditing(false);
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> {tr('Loading…')}
      </p>
    );
  }

  if (!user) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <p className="font-semibold text-foreground">{tr('Create your free Firdam account to join')}</p>
        <p className="text-sm text-muted-foreground">
          {tr('Your account keeps your answer private, and lets you come back and change it any time.')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/auth/register?redirect=%2Fwomen%23join">{tr('Create a free account')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/auth/login?redirect=%2Fwomen%23join">{tr('I have an account')}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (saved && !editing) {
    const role = WOMEN_ROLES.find((r) => r.id === a.role);
    return (
      <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-6">
        <CheckCircle2 className="h-8 w-8 text-primary" />
        <p className="font-semibold text-foreground">{tr('JazakAllahu khayran! You’re on the list.')}</p>
        <p className="text-sm text-muted-foreground">
          {tr('We’ll email you when Women helping women opens, insha’Allah.')}
        </p>
        <p className="text-sm text-foreground">
          {role ? trn(role.label) : ''}
          {a.skills.length ? ` · ${a.skills.map((s) => trn(s)).join(', ')}` : ''}
          {a.other_skill ? ` · ${a.other_skill}` : ''}
        </p>
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          {tr('Change my answer')}
        </Button>
      </div>
    );
  }

  const skillsTitle = a.role === 'hire' ? tr('What help do you need?') : tr('What can you do?');

  return (
    <form onSubmit={submit} className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-6" noValidate>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold text-foreground">{tr('What are you looking for? *')}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {WOMEN_ROLES.map((r) => {
            const on = roleChosen && a.role === r.id;
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setA((cur) => ({ ...cur, role: r.id as WomenRole }));
                  setRoleChosen(true);
                }}
                className={cn(
                  'rounded-xl border p-4 text-start transition-colors',
                  on ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40'
                )}
              >
                <span className="block text-sm font-semibold text-foreground">{trn(r.label)}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{trn(r.hint)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold text-foreground">{skillsTitle} *</legend>
        <div className="flex flex-wrap gap-2">
          {WOMEN_SKILLS.map((s) => {
            const on = a.skills.includes(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSkill(s)}
                className={cn(
                  'rounded-full border px-3.5 py-2 text-sm transition-colors',
                  on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:border-primary/40'
                )}
              >
                {trn(s)}
              </button>
            );
          })}
        </div>
        <label className="block space-y-1.5 pt-2 text-sm font-medium text-foreground">
          {tr('Something else?')}
          <Input
            value={a.other_skill ?? ''}
            onChange={(e) => setA({ ...a, other_skill: e.target.value })}
            maxLength={WOMEN_OTHER_MAX}
            placeholder={tr('e.g. photography, crochet, web design')}
          />
        </label>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium text-foreground">
          {tr('Country *')}
          <select
            value={a.country ?? ''}
            onChange={(e) => setA({ ...a, country: e.target.value || null })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">{tr('Choose…')}</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {trn(c.name)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-3 pt-6 text-sm text-foreground">
          <Checkbox checked={a.online_ok} onCheckedChange={(v) => setA({ ...a, online_ok: v === true })} />
          {a.role === 'hire' ? tr('The work can be done online') : tr('Online or remote work suits me')}
        </label>
      </div>

      <label className="block space-y-1.5 text-sm font-medium text-foreground">
        {tr('Anything else you’d like us to know? (optional)')}
        <Textarea
          value={a.note ?? ''}
          onChange={(e) => setA({ ...a, note: e.target.value })}
          maxLength={WOMEN_NOTE_MAX}
          rows={3}
        />
      </label>

      <label className="flex items-start gap-3 text-sm text-foreground">
        <Checkbox className="mt-0.5" checked={a.contact_ok} onCheckedChange={(v) => setA({ ...a, contact_ok: v === true })} />
        <span>{tr('Firdam may email me about Women helping women. *')}</span>
      </label>

      <p className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {tr('Only the Firdam team sees this. We never share your name, photo or email with anyone without asking you first.')}
      </p>

      {problem && <p className="text-sm font-medium text-destructive">{problem}</p>}

      <Button type="submit" disabled={busy} className="w-full sm:w-auto">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {saved ? tr('Save my answer') : tr('Join the list')}
      </Button>
    </form>
  );
}
