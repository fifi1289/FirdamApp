import { HeartHandshake, Laptop, Lock, Store } from 'lucide-react';

import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { notFound } from 'next/navigation';

import { WomenForm } from '@/features/women/women-form';
import { WOMEN_NETWORK_OPEN } from '@/features/women/women-network';
import { tr, trn } from '@/lib/i18n';

export const metadata = {
  title: 'Women helping women',
  description:
    'A safe space on Firdam where Muslim women help each other find work that suits their hijab or niqab, often from home. Coming soon: join the list.',
};

const POINTS = [
  { icon: Laptop, title: 'Looking for work?', text: 'Tell us your skills. Work that suits your hijab or niqab, often from home.' },
  { icon: Store, title: 'Have a business?', text: 'Tell us what help you need, and find a sister to work with you.' },
  { icon: Lock, title: 'Private and safe', text: 'Only the Firdam team sees your answer. Nothing is shared without asking you first.' },
  { icon: HeartHandshake, title: 'Free for sisters', text: 'Sisters looking for work never pay to join.' },
];

export default function WomenPage() {
  if (!WOMEN_NETWORK_OPEN) notFound();
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border/60 py-14 md:py-20">
          <div className="container max-w-4xl">
            <span className="inline-flex rounded-full bg-brand-gold/25 px-3 py-1 text-xs font-semibold text-foreground">{tr('Coming soon')}</span>
            <h1 className="mt-4 font-display text-3xl font-semibold text-foreground md:text-5xl">{tr('Women helping women')}</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
              {tr('Many Muslim women in hijab or niqab struggle to find work, and many sisters with small businesses need a helping hand. We’re starting a safe space on Firdam to bring them together, and we want to build it with you.')}
            </p>
            <a
              href="#join"
              className="mt-7 inline-flex items-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {tr('Join the list in 1 minute')}
            </a>
          </div>
        </section>

        <section className="border-b border-border/60 py-14">
          <div className="container grid max-w-4xl grid-cols-1 gap-5 sm:grid-cols-2">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-border bg-card p-5">
                <Icon className="h-6 w-6 text-primary" />
                <h2 className="mt-3 font-semibold text-foreground">{trn(title)}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{trn(text)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-b border-border/60 py-14">
          <div className="container max-w-4xl">
            <h2 className="font-display text-2xl font-semibold text-foreground">{tr('How it works')}</h2>
            <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                ['Create your free account', 'It keeps your answer private, and you can change it any time.'],
                ['Tell us about you', 'Looking for work, hiring, or both: your skills and your country.'],
                ['We connect you', 'When it opens, we email you and introduce sisters who fit, insha’Allah.'],
              ].map(([t, d], i) => (
                <li key={t} className="rounded-2xl border border-border p-5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i + 1}</span>
                  <p className="mt-3 font-semibold text-foreground">{trn(t)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{trn(d)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="join" className="scroll-mt-24 py-14">
          <div className="container max-w-2xl">
            <h2 className="font-display text-2xl font-semibold text-foreground">{tr('Join Women helping women')}</h2>
            <div className="mt-6">
              <WomenForm />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
