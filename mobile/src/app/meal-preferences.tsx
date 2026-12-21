import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/kitchen-ui';
import { Button, Card, T } from '@/components/ui';
import { loadChoices, loadRecipes, savePreferences, type MealPreferencesState } from '@/lib/kitchen';
import { patchKitchen, useKitchen } from '@/lib/kitchen-store';
import { MEAL_TYPES } from '@/shared/meals-config';
import { colors } from '@/theme';
import { showAlert } from '@/components/firdam-alert';
import { tr } from '@/lib/i18n';

function toggleIn(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function MealPreferences() {
  const k = useKitchen();
  const [prefs, setPrefs] = useState<MealPreferencesState | null>(k.prefs);
  const paid = k.paid;
  const [choices, setChoices] = useState<{ allergies: string[]; diets: string[] }>({ allergies: [], diets: [] });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prefs && k.prefs) setPrefs(k.prefs);
  }, [k.prefs, prefs]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  useEffect(() => {
    loadChoices().then(setChoices).catch(() => {});
    // Cuisines in the recipe library, most recipes first.
    loadRecipes()
      .then((rs) => {
        const count = new Map<string, number>();
        for (const r of rs) if (r.cuisine?.name) count.set(r.cuisine.name, (count.get(r.cuisine.name) ?? 0) + 1);
        setCuisines([...count.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c));
      })
      .catch(() => {});
  }, []);

  if (!prefs) return null;

  const save = async () => {
    if (!prefs.mealTypes.length) {
      showAlert(tr('Choose at least one meal to plan.'));
      return;
    }
    setSaving(true);
    try {
      await savePreferences(prefs);
      patchKitchen({ prefs });
      router.back();
    } catch (e) {
      showAlert(tr('Could not save'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <T weight="extrabold" size={22} accessibilityRole="header">
          {tr('Plan filters')}
        </T>
        <Button label={tr('Cancel')} variant="text" onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: 40 }}>
        <View style={{ gap: 10 }}>
          <T weight="bold" size={16}>
            {tr('Allergies in your home')}
          </T>
          <T size={13.5} color={colors.muted}>
            {tr('Recipes with these are never planned or shown as safe.')}
          </T>
          <View style={styles.wrap}>
            {choices.allergies.map((a) => (
              <Chip key={a} label={a} selected={prefs.allergies.includes(a)} onPress={() => setPrefs({ ...prefs, allergies: toggleIn(prefs.allergies, a) })} tone="sage" />
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T weight="bold" size={16}>
            {tr('Diets')}
          </T>
          <View style={styles.wrap}>
            {choices.diets.map((d) => (
              <Chip key={d} label={d} selected={prefs.dietaryPreferences.includes(d)} onPress={() => setPrefs({ ...prefs, dietaryPreferences: toggleIn(prefs.dietaryPreferences, d) })} />
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T weight="bold" size={16}>
            {tr('Meals to plan')}
          </T>
          <View style={styles.wrap}>
            {MEAL_TYPES.map((m) => (
              <Chip key={m.key} label={tr(m.label)} selected={prefs.mealTypes.includes(m.key)} onPress={() => setPrefs({ ...prefs, mealTypes: toggleIn(prefs.mealTypes, m.key) })} />
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T weight="bold" size={16}>
            {tr('Cuisines')}
          </T>
          <T size={13.5} color={colors.muted}>
            {tr('Choose where each meal comes from. Only these cuisines are planned; leave a meal empty for any cuisine.')}
          </T>
          {!paid ? (
            <T size={13} weight="semibold" color={colors.walnut}>
              {tr('Free plan: one cuisine per meal each week. Firdam Family: as many as you like.')}
            </T>
          ) : null}
          {prefs.mealTypes.map((type) => {
            const chosen = (prefs.cuisinePreferences?.[type] ?? []).slice(0, paid ? undefined : 1);
            return (
              <View key={type} style={{ gap: 6 }}>
                <T size={13} weight="bold" color={colors.walnut}>
                  {tr(MEAL_TYPES.find((m) => m.key === type)?.label ?? type).toUpperCase()}
                </T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {cuisines.map((c) => (
                    <Chip
                      key={c}
                      label={c}
                      selected={chosen.includes(c)}
                      onPress={() => setPrefs({ ...prefs, cuisinePreferences: { ...(prefs.cuisinePreferences ?? {}), [type]: paid ? toggleIn(chosen, c) : chosen[0] === c ? [] : [c] } })}
                    />
                  ))}
                </ScrollView>
              </View>
            );
          })}
        </View>

        <Card>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: prefs.usePantryFirst }} onPress={() => setPrefs({ ...prefs, usePantryFirst: !prefs.usePantryFirst })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T weight="bold">{tr('Use my pantry first')}</T>
              <T size={13} color={colors.muted}>
                {tr('Plans favour meals you can make with what you already have.')}
              </T>
            </View>
            <Switch value={prefs.usePantryFirst} onValueChange={(v) => setPrefs({ ...prefs, usePantryFirst: v })} trackColor={{ true: colors.sage, false: colors.sand }} />
          </Pressable>
        </Card>

        <Button label={tr('Save')} onPress={save} busy={saving} />
        <Pressable accessibilityRole="link" onPress={() => router.push('/kitchen-setup')} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 8 }}>
          <T size={13.5} weight="bold" color={colors.walnut}>{tr('Change my kitchen answers ›')}</T>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
