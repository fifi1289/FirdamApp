import { loadGender, saveGender, type Gender } from '@/shared/ramadan-family';
import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button, Card, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import type { RecipeRow } from '@/lib/kitchen';
import { cuisineNames } from '@/shared/plan-core';
import { CuisinePicker } from '@/components/cuisine-picker';
import { IFTAR_COURSES, RAMADAN_SLOTS, type IftarCourse } from '@/shared/ramadan-plan';
import { ALLERGY_CHOICES } from '@/shared/setup-core';
import {
  ALLERGY_ICON,
  BUSY_KINDS,
  COOK_TIMES,
  COURSE_ICON,
  EVENINGS,
  FREEZERS,
  HOME_FROM,
  KITCHEN_TIMES,
  RAMADAN_DIETS,
  RAMADAN_HEALTH,
  SETUP_ICONS,
  healthNotes,
  ramadanSettingsRow,
  readRamadanSettings,
  startingWeek,
  weekGroups,
  type BusyKind,
  type BusyTime,
  type FamilySafety,
  type RamadanSettings,
  type SetupIcon,
} from '@/shared/ramadan-setup';
import { colors } from '@/theme';
import { formatTime } from '@/lib/prayer';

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
    for (const c of cuisineNames(r)) {
      const e = by.get(c) ?? { photo: null, count: 0 };
      e.count++;
      if (!e.photo && r.image_path) e.photo = r.image_path;
      by.set(c, e);
    }
  }
  return Array.from(by, ([name, e]) => ({ name, ...e }))
    .filter((c) => c.count >= 5)
    .sort((a, b) => b.count - a.count);
}

const minutesText = (m: number) => (m < 60 ? tr('{0} min', [m]) : m === 60 ? tr('1 hour') : m === 90 ? tr('1½ hours') : tr('2 hours'));

function Tile({
  on,
  onPress,
  icon,
  photo,
  label,
  sub,
  width = '31%',
}: {
  on: boolean;
  onPress: () => void;
  icon?: SetupIcon;
  photo?: string | null;
  label: string;
  sub?: string;
  width?: '31%' | '48%' | '23%';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.tile, { width }, on && styles.tileOn, photo === undefined && { paddingVertical: 12 }]}
    >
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
      style={[styles.step, (sign < 0 ? value <= min : value >= 30) && { opacity: 0.3 }]}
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

const WEEK_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const showTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return formatTime(d);
};
const stepTime = (t: string, by: number) => {
  const [h, m] = t.split(':').map(Number);
  const v = Math.min(23 * 60 + 30, Math.max(4 * 60, (h ?? 0) * 60 + (m ?? 0) + by));
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};
const daysLabel = (days: number[]) => {
  const run = days.length > 2 && days.every((d, i) => i === 0 || d === days[i - 1]! + 1);
  return run ? `${tr(WEEK_SHORT[days[0]!]!)}–${tr(WEEK_SHORT[days[days.length - 1]!]!)}` : days.map((d) => tr(WEEK_SHORT[d]!)).join(', ');
};

function TimeStepper({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <T size={13} color={colors.muted}>
        {label}
      </T>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Earlier')} onPress={() => onChange(stepTime(value, -30))} style={styles.step} hitSlop={4}>
        <T weight="bold">−</T>
      </Pressable>
      <T weight="bold" style={{ minWidth: 64, textAlign: 'center' }}>
        {showTime(value)}
      </T>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Later')} onPress={() => onChange(stepTime(value, 30))} style={styles.step} hitSlop={4}>
        <T weight="bold">+</T>
      </Pressable>
    </View>
  );
}

/** Optional: the busy times of each day of the week (work, school run, a class…). */
function WeekEditor({ week, onChange }: { week: BusyTime[][]; onChange: (w: BusyTime[][] | null) => void }) {
  const [day, setDay] = useState(1);
  const [kind, setKind] = useState<BusyKind>('work');
  const [from, setFrom] = useState('09:00');
  const [to, setTo] = useState('17:00');
  const setDayTimes = (d: number, list: BusyTime[]) => onChange(week.map((x, i) => (i === d ? [...list].sort((a, b) => a.from.localeCompare(b.from)) : x)));
  return (
    <View style={{ gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {WEEK_SHORT.map((label, d) => (
          <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: day === d }} onPress={() => setDay(d)} style={[styles.dayChip, day === d && { backgroundColor: colors.espresso }]}>
            <T size={13} weight="bold" color={day === d ? colors.white : colors.espresso}>
              {tr(label)}
              {week[d]!.length ? ` ·${week[d]!.length}` : ''}
            </T>
          </Pressable>
        ))}
      </View>
      {week[day]!.length ? (
        week[day]!.map((b, i) => {
          const k = BUSY_KINDS.find((x) => x.key === b.kind)!;
          return (
            <View key={`${b.from}-${i}`} style={[styles.chip, { justifyContent: 'space-between', paddingVertical: 8 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <SetupGlyph icon={k.icon} size={16} />
                <T size={13} weight="semibold">
                  {tr(k.label)}
                </T>
              </View>
              <T size={13} color={colors.muted}>
                {showTime(b.from)} – {showTime(b.to)}
              </T>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Remove')} onPress={() => setDayTimes(day, week[day]!.filter((_, j) => j !== i))} hitSlop={8} style={{ paddingHorizontal: 8 }}>
                <T weight="bold">−</T>
              </Pressable>
            </View>
          );
        })
      ) : (
        <T size={13} color={colors.muted}>
          {tr('Free all day.')}
        </T>
      )}
      <View style={styles.grid}>
        {BUSY_KINDS.map((k) => (
          <Tile key={k.key} on={kind === k.key} onPress={() => setKind(k.key)} icon={k.icon} label={tr(k.label)} />
        ))}
      </View>
      <TimeStepper label={tr('From')} value={from} onChange={setFrom} />
      <TimeStepper label={tr('To')} value={to} onChange={setTo} />
      <Button label={tr('Add')} disabled={to <= from} onPress={() => setDayTimes(day, [...week[day]!, { kind, from, to }])} />
      <Button label={tr('Copy this day to Monday–Friday')} variant="secondary" onPress={() => onChange(week.map((x, i) => (i >= 1 && i <= 5 ? week[day]!.map((b) => ({ ...b })) : x)))} />
      <Pressable accessibilityRole="button" onPress={() => onChange(null)} style={{ alignSelf: 'center', padding: 6 }}>
        <T size={13} color={colors.muted}>
          {tr('Stop using the week')}
        </T>
      </Pressable>
    </View>
  );
}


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
/** Optional and private: only words the day fittingly. Saved as soon as it is tapped. */
function RamadanMe() {
  const [gender, setGender] = useState<Gender>(null);
  useEffect(() => {
    loadGender(supabase).then(setGender);
  }, []);
  const choose = (g: Gender) => {
    const next = gender === g ? null : g;
    setGender(next);
    saveGender(supabase, next).catch(() => {});
  };
  return (
    <View style={{ gap: 8 }}>
      <T size={15} weight="bold">
        {tr('You are (optional)')}
      </T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['sister', 'brother'] as const).map((g) => (
          <Button key={g} label={tr(g === 'sister' ? 'A sister' : 'A brother')} variant={gender === g ? 'primary' : 'secondary'} onPress={() => choose(g)} style={{ flex: 1 }} />
        ))}
      </View>
      <T size={12.5} color={colors.muted}>
        {tr('Only for you. It words your day, for example Jumu’ah on Friday.')}
      </T>
    </View>
  );
}

export function RamadanSetupForm({
  initial,
  safety,
  cuisines,
  onSave,
  onCancel,
}: {
  initial: RamadanSettings;
  safety: FamilySafety;
  cuisines: { name: string; photo: string | null }[];
  onSave: (s: RamadanSettings, safety: FamilySafety) => Promise<void>;
  onCancel?: () => void;
}) {
  const [s, setS] = useState<RamadanSettings>(initial);
  // Allergies first, always: shown from the family profile, and asked when there is none yet.
  // "No allergies" must be tapped; it is never assumed.
  const [allergies, setAllergies] = useState<string[]>(safety.allergies);
  const [diets, setDiets] = useState<string[]>(safety.diets);
  const [noAllergies, setNoAllergies] = useState(safety.answered && !safety.allergies.length);
  const allergyAnswered = noAllergies || allergies.length > 0;
  const otherAllergies = allergies.filter((a) => !ALLERGY_CHOICES.some((c) => c.key === a));
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState(false);
  const set = <K extends keyof RamadanSettings>(k: K, v: RamadanSettings[K]) => setS((p) => ({ ...p, [k]: v }));
  const notes = healthNotes(s.health);
  const photos = new Map(cuisines.map((c) => [c.name, c.photo]));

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

      <RamadanMe />

      <View style={styles.safety}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <SetupGlyph icon="shield" size={20} />
          <T size={16} weight="extrabold">
            {tr('Allergies in your family')}
          </T>
        </View>
        <T size={12.5} color={colors.muted}>
          {tr('Every dish in your plan is checked against these. They are saved for Kitchen, Lunchbox and Guests too.')}
        </T>
        <View style={styles.grid}>
          <Tile
            on={noAllergies}
            onPress={() => {
              setNoAllergies(true);
              setAllergies([]);
            }}
            icon="check"
            label={tr('No allergies')}
          />
          {ALLERGY_CHOICES.map((c) => (
            <Tile
              key={c.key}
              on={allergies.includes(c.key)}
              onPress={() => {
                setNoAllergies(false);
                setAllergies(toggle(allergies, c.key));
              }}
              icon={ALLERGY_ICON[c.key] ?? 'shield'}
              label={tr(c.label)}
            />
          ))}
        </View>
        {otherAllergies.length ? (
          <T size={12.5} color={colors.muted}>
            {tr('Also avoided: {0}', [otherAllergies.join(', ')])}
          </T>
        ) : null}
        <T size={14} weight="bold">
          {tr('Way of eating')}
        </T>
        <View style={styles.grid}>
          <Tile
            on={!diets.some((d) => RAMADAN_DIETS.some((x) => x.key === d))}
            onPress={() => setDiets(diets.filter((d) => !RAMADAN_DIETS.some((x) => x.key === d)))}
            icon="plate"
            label={tr('A bit of everything')}
          />
          {RAMADAN_DIETS.map((d) => (
            <Tile key={d.key} on={diets.includes(d.key)} onPress={() => setDiets(toggle(diets, d.key))} icon={d.icon} label={tr(d.label)} />
          ))}
        </View>
      </View>

      <Section title={tr('Cuisines for suhoor and iftar')}>
        <CuisinePicker
          options={cuisines.map((c) => ({ key: c.name }))}
          picked={s.cuisines}
          onToggle={(name) => set('cuisines', toggle(s.cuisines, name))}
          suggest={8}
          listStyle={styles.grid}
          first={<Tile on={!s.cuisines.length} onPress={() => set('cuisines', [])} icon="sun" label={tr('Surprise me')} />}
          renderItem={(o, on, flip) => <Tile on={on} onPress={flip} photo={photos.get(o.key) ?? null} label={tr(o.key)} />}
        />
      </Section>

      <Section title={tr('How many are you cooking for at iftar')}>
        <Counter icon="bowlBig" label={tr('Adults')} value={s.iftarAdults} min={1} onChange={(n) => setS((p) => ({ ...p, iftarAdults: n, adults: p.adults === p.iftarAdults ? n : p.adults }))} />
        <Counter icon="bowlSmall" label={tr('Children')} value={s.iftarChildren} onChange={(n) => setS((p) => ({ ...p, iftarChildren: n }))} />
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

      <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore(!more)} style={styles.guests}>
        <View style={{ flex: 1 }}>
          <T size={15.5} weight="extrabold">
            {tr('More options')}
          </T>
          <T size={12.5} color={colors.muted}>
            {tr('Your day, kitchen time, freezer and reminders')}
          </T>
        </View>
        <T size={20} weight="bold" color={colors.muted}>
          {more ? '−' : '+'}
        </T>
      </Pressable>
      {more ? (
        <>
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

      <Section title={tr('When is someone home to cook on weekdays?')}>
        <View style={styles.grid}>
          {HOME_FROM.map((h) => (
            <Tile key={h.key} on={s.homeFrom === h.key} onPress={() => set('homeFrom', h.key)} icon={h.icon} label={tr(h.label)} />
          ))}
        </View>
        {s.homeFrom === 'maghrib' ? (
          <T size={12.5} color={colors.muted}>
            {tr('Iftar is cooked the evening before and warmed at maghrib.')}
          </T>
        ) : null}
      </Section>

      <Section title={tr('Your week, day by day (optional)')}>
        <T size={12.5} color={colors.muted}>
          {tr('Add the times you are busy (work, school run, a class…). The plan keeps the kitchen out of them.')}
        </T>
        {s.week ? (
          <WeekEditor week={s.week} onChange={(w) => set('week', w)} />
        ) : (
          <Button label={tr('Set times for each day')} variant="secondary" onPress={() => set('week', startingWeek(s))} />
        )}
      </Section>

      <Section title={tr('What fills your evenings?')}>
        <View style={styles.grid}>
          {EVENINGS.map((e) => (
            <Tile key={e.key} on={s.evenings.includes(e.key)} onPress={() => set('evenings', toggle(s.evenings, e.key))} icon={e.icon} label={tr(e.label)} />
          ))}
        </View>
        <T size={12.5} color={colors.muted}>
          {tr('Evening kitchen jobs only go in the time left free.')}
        </T>
      </Section>

      <Section title={tr('Freezer space')}>
        <View style={styles.grid}>
          {FREEZERS.map((f) => (
            <Tile key={f.key} on={s.freezer === f.key} onPress={() => set('freezer', f.key)} icon={f.icon} label={tr(f.label)} sub={tr(f.sub)} />
          ))}
        </View>
      </Section>

      <Section title={tr('The last ten nights')}>
        <View style={styles.grid}>
          <Tile
            width="48%"
            on={s.lastTen}
            onPress={() => set('lastTen', !s.lastTen)}
            icon="star"
            label={tr('Make them lighter')}
            sub={s.freezer === 'none' ? tr('Short dishes, more time for worship') : tr('Freezer meals and short dishes, more time for worship')}
          />
        </View>
      </Section>

      <Section title={tr('At iftar')}>
        <View style={styles.grid}>
          {RAMADAN_SLOTS.filter((x) => x.key !== 'suhoor').map((x) => (
            <Tile
              key={x.key}
              on={s.courses.includes(x.key as IftarCourse)}
              onPress={() => {
                const next = toggle(s.courses, x.key as IftarCourse);
                if (next.length)
                  set(
                    'courses',
                    IFTAR_COURSES.filter((c) => next.includes(c))
                  );
              }}
              icon={COURSE_ICON[x.key]}
              label={tr(x.label)}
            />
          ))}
        </View>
      </Section>

      <Section title={tr('Suhoor')}>
        <View style={styles.grid}>
          <Tile
            width="48%"
            on={s.balancedSuhoor}
            onPress={() => set('balancedSuhoor', !s.balancedSuhoor)}
            icon="egg"
            label={tr('Balanced suhoor')}
            sub={tr('Protein and slow energy for a long day')}
          />
        </View>
      </Section>


      <Section title={tr('Reminders')}>
        <View style={styles.grid}>
          <Tile width="48%" on={s.reminders} onPress={() => set('reminders', !s.reminders)} icon="bell" label={tr('Remind me on my phone')} />
        </View>
      </Section>
        </>
      ) : null}

      <View style={{ gap: 8 }}>
        {!allergyAnswered ? (
          <T size={13.5} weight="semibold" color={colors.brickText}>
            {tr('Tap your family’s allergies, or “No allergies”, to continue.')}
          </T>
        ) : null}
        <Button
          label={tr('Save and choose recipes')}
          busy={saving}
          disabled={!allergyAnswered || !s.cookTimes.length}
          onPress={async () => {
            if (!s.cookTimes.length || !allergyAnswered) return;
            setSaving(true);
            try {
              await onSave(s, { allergies, diets, answered: true });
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

/** The answers at a glance, as icons, with Edit: "Ramadan settings", folded into groups. */
export function RamadanSummary({ s, onEdit }: { s: RamadanSettings; onEdit: () => void }) {
  const [open, setOpen] = useState(false);
  type Chip = { icon: SetupIcon; label: string };
  const a = s.iftarAdults === 1 ? tr('1 adult') : tr('{0} adults', [s.iftarAdults]);
  const people = s.iftarChildren ? `${a}, ${s.iftarChildren === 1 ? tr('1 child') : tr('{0} children', [s.iftarChildren])}` : a;
  const cuisines = s.cuisines.length
    ? s.cuisines
        .slice(0, 3)
        .map((c) => tr(c))
        .join(', ') + (s.cuisines.length > 3 ? ` +${s.cuisines.length - 3}` : '')
    : tr('Surprise me');
  const groups: { title: string; chips: Chip[] }[] = [
    {
      title: 'Family and food',
      chips: [
        { icon: 'bowlBig', label: people },
        { icon: 'plate', label: cuisines },
        ...s.courses.map((k) => ({ icon: COURSE_ICON[k], label: tr(RAMADAN_SLOTS.find((x) => x.key === k)!.label) })),
        ...s.health.map((k) => {
          const h = RAMADAN_HEALTH.find((x) => x.key === k)!;
          return { icon: h.icon, label: tr(h.label) };
        }),
      ],
    },
    {
      title: 'Your days',
      chips: [
        ...(s.week
          ? weekGroups(s.week).map((g) => {
              const k = BUSY_KINDS.find((x) => x.key === g.kind)!;
              return { icon: k.icon, label: `${tr(k.label)} · ${daysLabel(g.days)} · ${showTime(g.from)}–${showTime(g.to)}` };
            })
          : s.homeFrom !== 'allday'
            ? [HOME_FROM.find((h) => h.key === s.homeFrom)!].map((h) => ({ icon: h.icon, label: tr(h.label) }))
            : []),
        ...s.cookTimes.map((k) => {
          const c = COOK_TIMES.find((x) => x.key === k)!;
          return { icon: c.icon, label: tr(c.label) };
        }),
        { icon: 'alarm', label: minutesText(s.kitchenMinutes) },
        ...(s.freezer !== 'small' ? [FREEZERS.find((f) => f.key === s.freezer)!].map((f) => ({ icon: f.icon, label: tr(f.label) })) : []),
        ...(s.lastTen ? [{ icon: 'star' as SetupIcon, label: tr('Lighter last ten nights') }] : []),
      ],
    },
    {
      title: 'Evenings',
      chips: s.evenings.map((k) => {
        const e = EVENINGS.find((x) => x.key === k)!;
        return { icon: e.icon, label: tr(e.label) };
      }),
    },
  ];
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <T size={16} weight="extrabold">
              {tr('Ramadan settings')}
            </T>
            <T size={13} color={colors.muted} numberOfLines={1}>
              {people} · {cuisines}
            </T>
          </View>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
            <Path d="m6 9 6 6 6-6" />
          </Svg>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onEdit} style={styles.edit} hitSlop={6}>
          <SetupGlyph icon="pencil" size={15} />
          <T size={13.5} weight="bold">
            {tr('Edit')}
          </T>
        </Pressable>
      </View>
      {open
        ? groups
            .filter((g) => g.chips.length)
            .map((g) => (
              <View key={g.title} style={{ gap: 6 }}>
                <T size={12} weight="semibold" color={colors.muted}>
                  {tr(g.title)}
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {g.chips.map((c) => (
                    <View key={`${c.icon}-${c.label}`} style={styles.chip}>
                      <SetupGlyph icon={c.icon} size={15} />
                      <T size={12.5} weight="semibold">
                        {c.label}
                      </T>
                    </View>
                  ))}
                </View>
              </View>
            ))
        : null}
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
  safety: { gap: 10, borderWidth: 2, borderColor: colors.espresso, backgroundColor: colors.tint, borderRadius: 18, padding: 12 },
  notes: { backgroundColor: colors.tint, borderRadius: 14, padding: 12, gap: 4 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.tint, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  dayChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.tint },
});
