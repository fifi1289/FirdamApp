import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/art';
import { FormMessage } from '@/components/auth-shell';
import { Chip } from '@/components/kitchen-ui';
import { Button, Card, Field, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { usePartnerCountry } from '@/lib/partner-country';
import { supabase } from '@/lib/supabase';
import { COUNTRIES, countryName } from '@/shared/partners';
import {
  WOMEN_NOTE_MAX,
  WOMEN_OTHER_MAX,
  WOMEN_ROLES,
  WOMEN_NETWORK_OPEN,
  WOMEN_SKILLS,
  womenProblem,
  type WomenAnswer,
} from '@/shared/women-network';
import { colors } from '@/theme';
import { tr } from '@/lib/i18n';

const EMPTY: WomenAnswer = { role: 'work', skills: [], other_skill: null, country: null, online_ok: true, note: null, contact_ok: false };

/** "Women helping women": join the list (looking for work, hiring, or both). Same as firdam.com/women. */
/** Closed for now: anyone who opens it goes back Home. */
export default function WomenScreen() {
  if (!WOMEN_NETWORK_OPEN) return <Redirect href="/" />;
  return <WomenForm />;
}

function WomenForm() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const { home } = usePartnerCountry();
  const [a, setA] = useState<WomenAnswer>(EMPTY);
  const [roleChosen, setRoleChosen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!userId) return;
    supabase
      .from('women_network')
      .select('role, skills, other_skill, country, online_ok, note, contact_ok')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setA(data as WomenAnswer);
          setRoleChosen(true);
          setSaved(true);
          setEditing(false);
        }
        setLoaded(true);
      });
  }, [userId]);

  // Start from the family's country.
  useEffect(() => {
    if (home && !a.country && !saved) setA((cur) => ({ ...cur, country: home }));
  }, [home, a.country, saved]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || tr(c.name).toLowerCase().includes(q)).slice(0, 8);
  }, [search]);

  const toggleSkill = (s: string) =>
    setA((cur) => ({ ...cur, skills: cur.skills.includes(s) ? cur.skills.filter((x) => x !== s) : [...cur.skills, s] }));

  const save = async () => {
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

  const role = WOMEN_ROLES.find((r) => r.id === a.role);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <T weight="extrabold" size={22} accessibilityRole="header" style={{ flex: 1 }}>
          {tr('Women helping women')}
        </T>
        <Button label={tr('Done')} variant="text" onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={styles.soon}>
            <T size={12} weight="extrabold" color={colors.espresso}>
              {tr('Coming soon')}
            </T>
          </View>
          <T size={15} color={colors.linen} style={{ lineHeight: 22 }}>
            {tr('Many Muslim women in hijab or niqab struggle to find work, and many sisters with small businesses need a helping hand. We’re starting a safe space on Firdam to bring them together, and we want to build it with you.')}
          </T>
        </View>

        {!loaded && userId ? (
          <ActivityIndicator color={colors.walnut} />
        ) : saved && !editing ? (
          <Card style={{ gap: 10 }}>
            <Icon name="shield" size={28} color={colors.walnut} />
            <T weight="bold" size={16}>
              {tr('JazakAllahu khayran! You’re on the list.')}
            </T>
            <T size={14} color={colors.muted}>
              {tr('We’ll email you when Women helping women opens, insha’Allah.')}
            </T>
            <T size={14}>
              {role ? tr(role.label) : ''}
              {a.skills.length ? ` · ${a.skills.map((s) => tr(s)).join(', ')}` : ''}
              {a.other_skill ? ` · ${a.other_skill}` : ''}
            </T>
            <Button label={tr('Change my answer')} variant="secondary" onPress={() => setEditing(true)} />
          </Card>
        ) : (
          <>
            <View style={{ gap: 10 }}>
              <T weight="bold" size={16}>
                {tr('What are you looking for? *')}
              </T>
              {WOMEN_ROLES.map((r) => {
                const on = roleChosen && a.role === r.id;
                return (
                  <Pressable
                    key={r.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      setA((cur) => ({ ...cur, role: r.id }));
                      setRoleChosen(true);
                    }}
                    style={[styles.choice, on && { borderColor: colors.walnut, backgroundColor: colors.tint }]}
                  >
                    <T weight={on ? 'bold' : 'semibold'} size={15}>
                      {tr(r.label)}
                    </T>
                    <T size={12.5} color={colors.muted}>
                      {tr(r.hint)}
                    </T>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ gap: 10 }}>
              <T weight="bold" size={16}>
                {(a.role === 'hire' ? tr('What help do you need?') : tr('What can you do?')) + ' *'}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {WOMEN_SKILLS.map((s) => (
                  <Chip key={s} label={tr(s)} selected={a.skills.includes(s)} onPress={() => toggleSkill(s)} />
                ))}
              </View>
              <Field
                label={tr('Something else?')}
                value={a.other_skill ?? ''}
                onChangeText={(v) => setA({ ...a, other_skill: v })}
                maxLength={WOMEN_OTHER_MAX}
                placeholder={tr('e.g. photography, crochet, web design')}
              />
            </View>

            <View style={{ gap: 10 }}>
              <T weight="bold" size={16}>
                {tr('Country *')}
              </T>
              {a.country ? <Chip label={tr(countryName(a.country))} selected /> : null}
              <Field label={tr('Change country')} value={search} onChangeText={setSearch} placeholder={tr('Type a country')} />
              {matches.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {matches.map((c) => (
                    <Chip
                      key={c.code}
                      label={tr(c.name)}
                      selected={a.country === c.code}
                      onPress={() => {
                        setA({ ...a, country: c.code });
                        setSearch('');
                      }}
                    />
                  ))}
                </View>
              ) : null}
            </View>

            <View style={styles.row}>
              <T size={15} style={{ flex: 1 }}>
                {a.role === 'hire' ? tr('The work can be done online') : tr('Online or remote work suits me')}
              </T>
              <Switch value={a.online_ok} onValueChange={(v) => setA({ ...a, online_ok: v })} trackColor={{ true: colors.walnut }} />
            </View>

            <Field
              label={tr('Anything else you’d like us to know? (optional)')}
              value={a.note ?? ''}
              onChangeText={(v) => setA({ ...a, note: v })}
              maxLength={WOMEN_NOTE_MAX}
              multiline
              style={{ minHeight: 90, textAlignVertical: 'top' }}
            />

            <View style={styles.row}>
              <T size={15} style={{ flex: 1 }}>
                {tr('Firdam may email me about Women helping women. *')}
              </T>
              <Switch value={a.contact_ok} onValueChange={(v) => setA({ ...a, contact_ok: v })} trackColor={{ true: colors.walnut }} />
            </View>

            <Card style={{ backgroundColor: colors.tint, borderColor: colors.tint }}>
              <T size={13} color={colors.muted}>
                {tr('Only the Firdam team sees this. We never share your name, photo or email with anyone without asking you first.')}
              </T>
            </Card>

            <FormMessage text={problem} />
            <Button label={saved ? tr('Save my answer') : tr('Join the list')} onPress={save} busy={busy} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  hero: { backgroundColor: colors.espresso, borderRadius: 22, padding: 18, gap: 12 },
  soon: { alignSelf: 'flex-start', backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  choice: { borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, padding: 14, gap: 3, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 },
});
