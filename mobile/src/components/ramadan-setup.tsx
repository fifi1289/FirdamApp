import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button, Card, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import type { RecipeRow } from '@/lib/kitchen';
import { IFTAR_COURSES, RAMADAN_SLOTS, type IftarCourse } from '@/shared/ramadan-plan';
import {
  COOK_TIMES,
  COURSE_ICON,
  KITCHEN_TIMES,
  RAMADAN_HEALTH,
  SETUP_ICONS,
  healthNotes,
  ramadanSettingsRow,
  readRamadanSettings,
  type RamadanSettings,
  type SetupIcon,
} from '@/shared/ramadan-setup';
import { colors } from '@/theme';

export function SetupGlyph({ icon, size = 24, color = colors.espresso }: { icon: SetupIcon; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {SETUP_ICONS[icon].map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/** The family's Ramadan answers: undefined while loading, null if never set up. */
export function useRamadanSettings() {
  const [settings, setSettings] = useState<RamadanSettings | null | undefined>(undefined);
  useEffect(() => {
    const from = supabase.from as unknown as (t: string) => { select: (c: string) => { maybeSingle: () => Promise<{ data: Record<string, unknown> | null }> } };
    from
      .call(supabase, 'ramadan_settings')
      .select('*')
      .maybeSingle()
      .then(({ data }) => setSettings(readRamadanSettings(data)))
      .catch(() => setSettings(null));
  }, []);
  const save = useCallback(async (next: RamadanSettings) => {
    setSettings(next);
    const from = supabase.from as unknown as (t: string) => { upsert: (row: unknown) => Promise<{ error: { message: string } | null }> };
    const { error } = await from.call(supabase, 'ramadan_settings').upsert(ramadanSettingsRow(next));
    if (error) throw new Error(error.message);
  }, []);
  return { settings, save };
}

/** The cuisines that have Ramadan dishes, most dishes first, each with one of its photos. */
export function ramadanCuisines(recipes: RecipeRow[]): { name: string; photo: string | null }[] {
  const by = new Map<string, { photo: string | null; count: number }>();
  for (const r of recipes) {
    const c = r.cuisine?.name;
    if (!c) continue;
    const e = by.get(c) ?? { photo: null, count: 0 };
    e.count++;
    if (!e.photo && r.image_path) e.photo = r.image_path;
    by.set(c, e);
  }
  return Array.from(by, ([name, e]) => ({ name, ...e }))
    .filter((c) => c.count >= 5)
    .sort((a, b) => b.count - a.count);
}

const minutesText = (m: number) => (m < 60 ? tr('{0} min', [m]) : m === 60 ? tr('1 hour') : m === 90 ? tr('1½ hours') : tr('2 hours'));

function Tile({ on, onPress, icon, photo, label, sub, width = '31%' }: { on: boolean; onPress: () => void; icon?: SetupIcon; photo?: string | null; label: string; sub?: string; width?: '31%' | '48%' | '23%' }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} style={[styles.tile, { width }, on && styles.tileOn, photo === undefined && { paddingVertical: 12 }]}>
      {photo !== undefined ? (
        photo ? (
          <Image source={{ uri: photo }} style={styles.photo} />
        ) : (
          <View style={[styles.photo, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tint }]}>
            <SetupGlyph icon="plate" size={26} color={colors.muted} />
          </View>
        )
      ) : icon ? (
        <View style={[styles.circle, on && { backgroundColor: colors.espresso }]}>
          <SetupGlyph icon={icon} color={on ? colors.white : colors.espresso} />
        </View>
      ) : null}
      <T size={13} weight="semibold" style={{ textAlign: 'center', paddingHorizontal: 4 }} numberOfLines={2}>
        {label}
      </T>
      {sub ? (
        <T size={11.5} color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: 4 }} numberOfLines={2}>
          {sub}
        </T>
      ) : null}
      {on ? (
        <View style={styles.tick}>
          <SetupGlyph icon="check" size={13} color={colors.white} />
        </View>
      ) : null}
    </Pressable>
  );
}

function Counter({ icon, label, value, onChange, min = 0 }: { icon: SetupIcon; label: string; value: number; onChange: (n: number) => void; min?: number }) {
  const btn = (sign: -1 | 1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sign < 0 ? tr('Fewer') : tr('More')}
      disabled={sign < 0 ? value <= min : value >= 30}
      onPress={() => onChange(value + sign)}
      style={styles.step}
    >
      <T size={20} weight="bold">
        {sign < 0 ? '−' : '+'}
      </T>
    </Pressable>
  );
  return (
    <View style={styles.counter}>
      <View style={styles.circle}>
        <SetupGlyph icon={icon} />
      </View>
      <T size={15} weight="semibold" style={{ flex: 1 }}>
        {label}
      </T>
      {btn(-1)}
      <T size={18} weight="bold" style={{ width: 26, textAlign: 'center' }}>
        {value}
      </T>
      {btn(1)}
    </View>
  );
}

const toggle = <X,>(list: X[], v: X) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <T size={16} weight="extrabold">
        {title}
      </T>
      {children}
    </View>
  );
}

/** "Set up your Ramadan": every answer is a tap on a picture. */
export function RamadanSetupForm({
  initial,
  cuisines,
  onSave,
  onCancel,
}: {
  initial: RamadanSettings;
  cuisines: { name: string; photo: string | null }[];
  onSave: (s: RamadanSettings) => Promise<void>;
  onCancel?: () => void;
}) {
  const [s, setS] = useState<RamadanSettings>(initial);
  const [all, setAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof RamadanSettings>(k: K, v: RamadanSettings[K]) => setS((p) => ({ ...p, [k]: v }));
  const notes = healthNotes(s.health);
  const shown = all ? cuisines : cuisines.slice(0, 11);

  return (
    <Card style={{ gap: 22 }}>
      <View style={{ gap: 4 }}>
        <T size={21} weight="extrabold">
          {tr('Set up your Ramadan')}
        </T>
        <T size={13.5} color={colors.muted}>
          {tr('Tap what fits your family. You can change it any time.')}
        </T>
      </View>

      <Section title={tr('Cuisines for suhoor and iftar')}>
        <View style={styles.grid}>
          <Tile on={!s.cuisines.length} onPress={() => set('cuisines', [])} icon="sun" label={tr('Surprise me')} />
          {shown.map((c) => (
            <Tile key={c.name} on={s.cuisines.includes(c.name)} onPress={() => set('cuisines', toggle(s.cuisines, c.name))} photo={c.photo} label={tr(c.name)} />
          ))}
        </View>
        {cuisines.length > 11 ? (
          <Pressable accessibilityRole="button" onPress={() => setAll((a) => !a)}>
            <T size={14} weight="bold" color={colors.walnut}>
              {all ? tr('Fewer cuisines') : tr('All {0} cuisines', [cuisines.length])}
            </T>
          </Pressable>
        ) : null}
      </Section>

      <Section title={tr('How many are you cooking for at iftar')}>
        <Counter icon="bowlBig" label={tr('Adults')} value={s.iftarAdults} min={1} onChange={(n) => set('iftarAdults', n)} />
        <Counter icon="bowlSmall" label={tr('Children')} value={s.iftarChildren} onChange={(n) => set('iftarChildren', n)} />
        <Pressable accessibilityRole="button" onPress={() => router.push('/guests?occasion=iftar')} style={styles.guests}>
          <View style={styles.circle}>
            <SetupGlyph icon="cup" size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <T size={14.5} weight="bold">
              {tr('Guests for iftar?')}
            </T>
            <T size={12.5} color={colors.muted}>
              {tr('Plan a menu and the timing for the evening they come.')}
            </T>
          </View>
        </Pressable>
      </Section>

      <Section title={tr('Who is fasting')}>
        <T size={12.5} color={colors.muted}>
          {tr('For suhoor quantities.')}
        </T>
        <Counter icon="bowlBig" label={tr('Adults')} value={s.adults} min={1} onChange={(n) => set('adults', n)} />
        <Counter icon="bowlSmall" label={tr('Children')} value={s.children} onChange={(n) => set('children', n)} />
      </Section>

      <Section title={tr('When you cook')}>
        <View style={styles.grid}>
          {COOK_TIMES.map((c) => (
            <Tile key={c.key} width="48%" on={s.cookTimes.includes(c.key)} onPress={() => set('cookTimes', toggle(s.cookTimes, c.key))} icon={c.icon} label={tr(c.label)} sub={tr(c.sub)} />
          ))}
        </View>
      </Section>

      <Section title={tr('Time in the kitchen before iftar')}>
        <View style={styles.grid}>
          {KITCHEN_TIMES.map((m) => (
            <Tile key={m} width="23%" on={s.kitchenMinutes === m} onPress={() => set('kitchenMinutes', m)} icon="alarm" label={minutesText(m)} />
          ))}
        </View>
        <T size={12.5} color={colors.muted}>
          {tr('Hands-on time. Soup and dessert are made for two days at a time.')}
        </T>
      </Section>

      <Section title={tr('At iftar')}>
        <View style={styles.grid}>
          {RAMADAN_SLOTS.filter((x) => x.key !== 'suhoor').map((x) => (
            <Tile
              key={x.key}
              on={s.courses.includes(x.key as IftarCourse)}
              onPress={() => {
                const next = toggle(s.courses, x.key as IftarCourse);
                if (next.length) set('courses', IFTAR_COURSES.filter((c) => next.includes(c)));
              }}
              icon={COURSE_ICON[x.key]}
              label={tr(x.label)}
            />
          ))}
        </View>
      </Section>

      <Section title={tr('Suhoor')}>
        <View style={styles.grid}>
          <Tile width="48%" on={s.balancedSuhoor} onPress={() => set('balancedSuhoor', !s.balancedSuhoor)} icon="egg" label={tr('Balanced suhoor')} sub={tr('Protein and slow energy for a long day')} />
        </View>
      </Section>

      <Section title={tr('Health needs')}>
        <View style={styles.grid}>
          <Tile width="48%" on={!s.health.length} onPress={() => set('health', [])} icon="check" label={tr('None')} />
          {RAMADAN_HEALTH.map((h) => (
            <Tile key={h.key} width="48%" on={s.health.includes(h.key)} onPress={() => set('health', toggle(s.health, h.key))} icon={h.icon} label={tr(h.label)} />
          ))}
        </View>
        {notes.length ? (
          <View style={styles.notes}>
            {notes.map((n) => (
              <T key={n} size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                {tr(n)}
              </T>
            ))}
          </View>
        ) : null}
      </Section>

      <Section title={tr('Reminders')}>
        <View style={styles.grid}>
          <Tile width="48%" on={s.reminders} onPress={() => set('reminders', !s.reminders)} icon="bell" label={tr('Remind me on my phone')} />
        </View>
      </Section>

      <View style={{ gap: 8 }}>
        <Button
          label={tr('Save my Ramadan')}
          busy={saving}
          onPress={async () => {
            if (!s.cookTimes.length) return;
            setSaving(true);
            try {
              await onSave(s);
            } finally {
              setSaving(false);
            }
          }}
        />
        {onCancel ? <Button label={tr('Cancel')} variant="secondary" onPress={onCancel} /> : null}
      </View>
    </Card>
  );
}

/** The answers at a glance, as icons, with Edit. */
export function RamadanSummary({ s, onEdit }: { s: RamadanSettings; onEdit: () => void }) {
  const chips: { icon: SetupIcon; label: string }[] = [
    { icon: 'bowlBig', label: s.iftarChildren ? tr('{0} adults, {1} children', [s.iftarAdults, s.iftarChildren]) : s.iftarAdults === 1 ? tr('1 adult') : tr('{0} adults', [s.iftarAdults]) },
    { icon: 'plate', label: s.cuisines.length ? s.cuisines.slice(0, 3).map((c) => tr(c)).join(', ') + (s.cuisines.length > 3 ? ` +${s.cuisines.length - 3}` : '') : tr('Surprise me') },
    ...s.cookTimes.map((k) => {
      const c = COOK_TIMES.find((x) => x.key === k)!;
      return { icon: c.icon, label: tr(c.label) };
    }),
    { icon: 'alarm', label: minutesText(s.kitchenMinutes) },
    ...s.courses.map((k) => ({ icon: COURSE_ICON[k], label: tr(RAMADAN_SLOTS.find((x) => x.key === k)!.label) })),
    ...s.health.map((k) => {
      const h = RAMADAN_HEALTH.find((x) => x.key === k)!;
      return { icon: h.icon, label: tr(h.label) };
    }),
  ];
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={16} weight="extrabold">
          {tr('Your Ramadan')}
        </T>
        <Pressable accessibilityRole="button" onPress={onEdit} style={styles.edit} hitSlop={6}>
          <SetupGlyph icon="pencil" size={15} />
          <T size={13.5} weight="bold">
            {tr('Edit')}
          </T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {chips.map((c) => (
          <View key={`${c.icon}-${c.label}`} style={styles.chip}>
            <SetupGlyph icon={c.icon} size={15} />
            <T size={12.5} weight="semibold">
              {c.label}
            </T>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { alignItems: 'center', gap: 6, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, borderRadius: 16, overflow: 'hidden', paddingBottom: 10 },
  tileOn: { borderColor: colors.espresso, backgroundColor: colors.tint },
  photo: { width: '100%', aspectRatio: 4 / 3 },
  circle: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', top: 6, end: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.espresso, alignItems: 'center', justifyContent: 'center' },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, borderRadius: 16, padding: 10 },
  step: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  guests: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, borderRadius: 16, padding: 10 },
  notes: { backgroundColor: colors.tint, borderRadius: 14, padding: 12, gap: 4 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.tint, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
});
