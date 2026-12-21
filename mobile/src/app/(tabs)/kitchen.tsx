import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KitchenHome } from '@/components/kitchen-home';
import { PlanView } from '@/components/kitchen-plan';
import { RecipesView } from '@/components/kitchen-recipes';
import { ShoppingView } from '@/components/kitchen-shopping';
import { PantryView } from '@/components/kitchen-pantry';
import { Badge, Chip } from '@/components/kitchen-ui';
import { PartnerShops } from '@/components/partner-shops';
import { HomeButton } from '@/components/screen';
import { getCurrency } from '@/lib/finance';
import { AFFILIATE_NOTE, DEPARTMENT_PICKS, amazonIsAffiliate, amazonSearchUrl, amazonStoreName, parseBudget, shopsAvailable } from '@/shared/shop-links';
import { SHOPPING_DEPARTMENTS } from '@/shared/shopping-departments';
import { Button, Card, T } from '@/components/ui';
import { useKitchen } from '@/lib/kitchen-store';
import { supabase } from '@/lib/supabase';
import { usePartnerShops } from '@/lib/partners';
import { colors } from '@/theme';
import { tr } from '@/lib/i18n';

type Section = 'home' | 'plan' | 'recipes' | 'shopping' | 'pantry';

/** Everything about food in one place: the tabs stay at the top of Kitchen. */
const TABS: { key: Section; label: string }[] = [
  { key: 'plan', label: 'Meal plan' },
  { key: 'recipes', label: 'Recipes' },
  { key: 'shopping', label: 'Shopping' },
  { key: 'pantry', label: 'Pantry' },
];
const SECTIONS = ['plan', 'recipes', 'shopping', 'pantry'];

export default function Kitchen() {
  const k = useKitchen();
  // /kitchen opens Kitchen's front page; /kitchen?section=shopping opens one part directly.
  const params = useLocalSearchParams<{ section?: string; use?: string; allow?: string; except?: string }>();
  const [section, setSection] = useState<Section>(params.section && SECTIONS.includes(params.section) ? (params.section as Section) : 'plan');
  useEffect(() => {
    if (params.section && SECTIONS.includes(params.section)) setSection(params.section as Section);
  }, [params.section]);
  const [refreshing, setRefreshing] = useState(false);
  // Setup comes first: the kitchen questions before any recipe or plan (unless they chose "Later").
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      supabase
        .from('kitchen_profiles')
        .select('user_id')
        .maybeSingle()
        .then(({ data: row, error }) => {
          if (!error && !row) router.push('/kitchen-setup');
        });
    });
  }, []);
  // Shopping departments: Groceries by default, the others always one tap away at the top.
  const [dept, setDept] = useState('groceries');

  const onRefresh = async () => {
    setRefreshing(true);
    await k.refresh();
    setRefreshing(false);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.walnut} />}
      >
        <View style={{ alignSelf: 'flex-start' }}>
          <HomeButton />
        </View>
        <T weight="extrabold" size={30} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
          {tr('Kitchen')}
        </T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
          {TABS.map((t) => (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: section === t.key }}
              onPress={() => setSection(t.key)}
              style={[styles.tab, section === t.key && styles.tabOn]}
            >
              <T weight="bold" size={14.5} color={section === t.key ? colors.white : colors.espresso}>
                {tr(t.label)}
              </T>
            </Pressable>
          ))}
        </ScrollView>
        {k.loading ? (
          <ActivityIndicator color={colors.walnut} style={{ marginTop: 32 }} />
        ) : k.error ? (
          <View style={{ gap: 12 }}>
            <T color={colors.brickText}>{k.error}</T>
            <Button label={tr('Try again')} variant="secondary" onPress={k.refresh} />
          </View>
        ) : section === 'plan' || section === 'home' ? (
          <>
            <KitchenHome part="top" />
            <PlanView />
            <KitchenHome part="bottom" />
          </>
        ) : section === 'recipes' ? (
          <RecipesView use={params.use} allow={params.allow} except={params.except} />
        ) : section === 'shopping' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} accessibilityLabel={tr('Shopping departments')}>
              {SHOPPING_DEPARTMENTS.map((d) => (
                <Chip key={d.id} label={tr(d.label)} selected={dept === d.id} onPress={() => setDept(d.id)} />
              ))}
            </ScrollView>
            {dept === 'groceries' ? (
              <>
                <T size={13.5} color={colors.muted}>
                  {tr('Fills itself from your meal plan, minus what’s in your pantry.')}
                </T>
                <ShoppingView />
              </>
            ) : (
              <DepartmentView dept={dept} />
            )}
          </>
        ) : (
          <PantryView />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * One shopping department (Household, Clothing…): partner shops first, then in
 * an Amazon search (the family's own country store) within a budget.
 */
function DepartmentView({ dept }: { dept: string }) {
  const [online, setOnline] = useState<boolean | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);
  const partners = usePartnerShops();
  const [query, setQuery] = useState('');
  const [max, setMax] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    getCurrency()
      .then((c) => {
        setCurrency(c);
        setOnline(shopsAvailable(c));
      })
      .catch(() => setOnline(true));
  }, []);
  useEffect(() => {
    setQuery('');
    setProblem(null);
  }, [dept]);
  const current = SHOPPING_DEPARTMENTS.find((d) => d.id === dept);
  if (online === null || !current) return null;
  const hasPartners = partners.some((s) => s.department === dept);

  const search = () => {
    if (!query.trim()) return setProblem(tr('Type what you’re looking for.'));
    if (max.trim() && parseBudget(max) == null) return setProblem(tr('Enter your budget as a number, for example 40.'));
    Linking.openURL(amazonSearchUrl(query, parseBudget(max), currency));
  };

  return (
    <>
      <T size={13.5} color={colors.muted}>
        {tr(current.note)}
      </T>

      <PartnerShops shops={partners} department={dept} />

      {online ? (
        <Card style={{ gap: 12 }}>
          <T size={12.5} weight="bold" color={colors.walnut} style={{ letterSpacing: 0.4 }}>
            {tr('Search {0} on {1}', [tr(current.label), amazonStoreName(currency)]).toUpperCase()}
          </T>
          <TextInput
            value={query}
            onChangeText={(v) => {
              setQuery(v);
              setProblem(null);
            }}
            placeholder={tr('What are you looking for?')}
            placeholderTextColor={colors.muted}
            style={styles.input}
            returnKeyType="search"
            onSubmitEditing={search}
            accessibilityLabel={tr('Search {0}', [current.label])}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={max}
              onChangeText={(v) => {
                setMax(v);
                setProblem(null);
              }}
              placeholder={tr('Max budget')}
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1 }]}
              accessibilityLabel={tr('Maximum budget (optional)')}
            />
            <Button label={tr('Search')} onPress={search} style={{ height: 48, paddingHorizontal: 18 }} />
          </View>
          {problem ? (
            <T size={13} color={colors.brickText}>
              {problem}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(DEPARTMENT_PICKS[dept] ?? []).map((p) => (
              <Chip key={p.query} label={`${p.label} ↗`} onPress={() => Linking.openURL(amazonSearchUrl(p.query, parseBudget(max), currency))} />
            ))}
          </View>
          <T size={12} color={colors.muted}>{amazonIsAffiliate(currency) ? `${tr(AFFILIATE_NOTE)} ` : ''}{tr('Prices and availability are shown on {0}.', [amazonStoreName(currency)])}</T>
        </Card>
      ) : !hasPartners ? (
        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T weight="bold" size={15} style={{ flex: 1 }}>
              {tr('{0} is coming soon', [current.label])}
            </T>
            <Badge label={tr('Soon')} tone="amber" />
          </View>
          <T size={13.5} color={colors.muted}>
            {tr('With trusted Muslim-owned and partner stores, insha’Allah.')}
          </T>
        </Card>
      ) : null}

      <T size={13} color={colors.muted}>
        {tr('Run a Muslim-owned shop? ')}
        <T size={13} weight="bold" color={colors.walnut} accessibilityRole="link" onPress={() => Linking.openURL('https://firdam.com/partners')}>
          {tr('Become a Firdam partner ↗')}
        </T>
      </T>
    </>
  );
}

const styles = StyleSheet.create({
  input: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.linen, paddingHorizontal: 14, fontSize: 15, color: colors.espresso },
  screen: { flex: 1, backgroundColor: colors.linen },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 16 },
  tabs: { gap: 8, paddingRight: 8 },
  tab: { height: 42, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.espresso, borderColor: colors.espresso },
});
