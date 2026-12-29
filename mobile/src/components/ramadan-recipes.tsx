import { useDeferredValue, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Photo } from '@/components/kitchen-ui';
import { SetupGlyph } from '@/components/ramadan-setup';
import { T } from '@/components/ui';
import { tr } from '@/lib/i18n';
import type { RecipeRow } from '@/lib/kitchen';
import { minutesOf } from '@/shared/plan-core';
import type { PantryLike } from '@/shared/pantry-engine';
import { SLOT_FOR, type RamadanDay, type RamadanFlags } from '@/shared/ramadan-plan';
import { RAMADAN_CATEGORIES, ramadanBrowse, ramadanTiles, type RamadanCategory } from '@/shared/ramadan-browse';
import type { SetupIcon } from '@/shared/ramadan-setup';
import { colors, fonts } from '@/theme';

type Family = { allergies: string[]; diets: string[]; cuisines: string[]; dislikes?: string[] };

/** The Recipes tab: seven photo tiles, then that kind of dish with a few filters. */
type Props = {
  recipes: RecipeRow[];
  flags: RamadanFlags;
  family: Family;
  pantry: PantryLike[];
  /** The week being filled, and putting a recipe on one of its days. */
  week: number;
  weeks: RamadanDay[][];
  onWeek: (w: number) => void;
  onAdd: (day: number, category: RamadanCategory, id: string) => void;
};

export function RamadanRecipes({ recipes, flags, family, pantry, week, weeks, onWeek, onAdd }: Props) {
  // The recipe whose day is being picked.
  const [adding, setAdding] = useState<string | null>(null);
  const [cat, setCat] = useState<RamadanCategory | null>(null);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [fromPantry, setFromPantry] = useState(false);
  const [freezes, setFreezes] = useState(false);
  const [makeAhead, setMakeAhead] = useState(false);
  const [shown, setShown] = useState(20);
  const words = useDeferredValue(search);

  const tiles = useMemo(() => ramadanTiles(recipes, flags, family), [recipes, flags, family]);
  const list = useMemo(
    () => (cat ? ramadanBrowse(recipes, flags, family, { category: cat, cuisine, search: words, fromPantry, freezes, makeAhead }, pantry) : []),
    [cat, recipes, flags, family, cuisine, words, fromPantry, freezes, makeAhead, pantry]
  );

  if (!cat) {
    return (
      <View style={{ gap: 10 }}>
        <T size={13.5} color={colors.muted}>
          {family.cuisines.length ? tr('Dishes from {0}, safe for your family.', [family.cuisines.map((c) => tr(c)).join(', ')]) : tr('Dishes safe for your family.')}
        </T>
        <View style={styles.grid}>
          {RAMADAN_CATEGORIES.filter((c) => tiles[c.key].count > 0).map((c) => (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              accessibilityLabel={tr(c.label)}
              onPress={() => {
                setCat(c.key);
                setShown(20);
              }}
              style={styles.tile}
            >
              {tiles[c.key].photo ? (
                <Photo uri={tiles[c.key].photo} height={100} radius={0} />
              ) : (
                <View style={[styles.empty, { height: 100 }]}>
                  <SetupGlyph icon={c.icon} size={30} color={colors.muted} />
                </View>
              )}
              <View style={styles.tileLabel}>
                <SetupGlyph icon={c.icon} size={16} />
                <T size={13.5} weight="semibold" style={{ flex: 1 }} numberOfLines={2}>
                  {tr(c.label)}
                </T>
                <T size={12} color={colors.muted}>
                  {tiles[c.key].count}
                </T>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  const label = RAMADAN_CATEGORIES.find((c) => c.key === cat)!;
  const days = weeks[week] ?? [];
  const onDays = (id: string) => days.filter((d) => d[SLOT_FOR[cat]]?.id === id).map((d) => d.day);
  const chip = (key: string, on: boolean, onPress: () => void, icon: SetupIcon, text: string) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={() => {
        onPress();
        setShown(20);
      }}
      style={[styles.chip, on && styles.chipOn]}
    >
      <SetupGlyph icon={icon} size={15} color={on ? colors.white : colors.espresso} />
      <T size={13.5} weight="semibold" color={on ? colors.white : colors.espresso}>
        {text}
      </T>
    </Pressable>
  );

  return (
    <View style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" onPress={() => setCat(null)} hitSlop={8}>
        <T size={14} weight="bold" color={colors.walnut}>
          {tr('All kinds')}
        </T>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={styles.circle}>
          <SetupGlyph icon={label.icon} size={18} />
        </View>
        <T size={18} weight="extrabold" style={{ flex: 1 }}>
          {tr(label.label)}{' '}
          <T size={14} color={colors.muted}>
            ({list.length})
          </T>
        </T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {weeks.map((_, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: week === i }} onPress={() => onWeek(i)} style={[styles.chip, week === i && styles.chipOn]}>
            <T size={13.5} weight="semibold" color={week === i ? colors.white : colors.espresso}>
              {tr('Week {0}', [i + 1])}
            </T>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {chip('pantry', fromPantry, () => setFromPantry(!fromPantry), 'bag', tr('From my pantry'))}
        {chip('freezer', freezes, () => setFreezes(!freezes), 'snowflake', tr('Freezes well'))}
        {chip('ahead', makeAhead, () => setMakeAhead(!makeAhead), 'moon', tr('Make ahead'))}
        {family.cuisines.length > 1 ? family.cuisines.map((c) => chip(c, cuisine === c, () => setCuisine(cuisine === c ? null : c), 'plate', tr(c))) : null}
      </ScrollView>
      <TextInput
        value={search}
        onChangeText={(t) => {
          setSearch(t);
          setShown(20);
        }}
        placeholder={tr('Search a dish')}
        placeholderTextColor={colors.muted}
        style={styles.search}
        accessibilityLabel={tr('Search a dish')}
      />
      {fromPantry ? (
        <T size={12.5} color={colors.muted}>
          {tr('Dishes you can make with what is in your pantry, or with one thing to buy.')}
        </T>
      ) : null}
      {list.length === 0 ? (
        <View style={styles.note}>
          <T size={13.5} color={colors.muted}>
            {fromPantry ? tr('Nothing yet with what is in your pantry. Add what you have to your pantry, and dishes appear here.') : tr('No dish matches. Try another filter.')}
          </T>
        </View>
      ) : (
        <View style={styles.grid}>
          {list.slice(0, shown).map(({ r, missing }) => (
            <View key={r.id} style={styles.tile}>
              <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${r.id}`)}>
              <Photo uri={r.image_path} height={110} radius={0} />
              <View style={{ padding: 8, gap: 2 }}>
                <T size={13.5} weight="semibold" numberOfLines={2}>
                  {tr(r.name)}
                </T>
                <T size={12} color={colors.muted} numberOfLines={2}>
                  {r.cuisine?.name ? `${tr(r.cuisine.name)} · ` : ''}
                  {tr('{0} min', [minutesOf(r)])}
                  {fromPantry ? (missing.length ? ` · ${tr('To buy: {0}', [tr(missing[0]!)])}` : ` · ${tr('All in your pantry')}`) : ''}
                </T>
              </View>
              </Pressable>
              {adding === r.id ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 8 }}>
                  {days.map((d) => (
                    <Pressable
                      key={d.day}
                      accessibilityRole="button"
                      onPress={() => {
                        onAdd(d.day, cat, r.id);
                        setAdding(null);
                      }}
                      style={styles.chip}
                    >
                      <T size={12.5} weight="semibold">
                        {tr('Day {0}', [d.day])}
                      </T>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => setAdding(r.id)} style={[styles.add, onDays(r.id).length ? styles.chipOn : null]}>
                  <T size={13} weight="bold" color={onDays(r.id).length ? colors.white : colors.espresso}>
                    {onDays(r.id).length ? tr('On day {0}', [onDays(r.id).join(', ')]) : tr('Add to my week')}
                  </T>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}
      {list.length > shown ? (
        <Pressable accessibilityRole="button" onPress={() => setShown(shown + 20)} style={styles.more}>
          <T size={14} weight="bold">
            {tr('Show more ({0})', [list.length - shown])}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, borderRadius: 16, overflow: 'hidden' },
  tileLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 },
  empty: { backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  add: { alignItems: 'center', margin: 8, marginTop: 0, paddingVertical: 9, borderWidth: 2, borderColor: colors.line, borderRadius: 12 },
  chipOn: { backgroundColor: colors.espresso, borderColor: colors.espresso },
  search: {
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.espresso,
  },
  note: { backgroundColor: colors.tint, borderRadius: 14, padding: 12 },
  more: { alignItems: 'center', borderWidth: 2, borderColor: colors.line, borderRadius: 12, paddingVertical: 11 },
});
