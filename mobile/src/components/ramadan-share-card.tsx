import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/art';
import { Button, Card, Field, T } from '@/components/ui';
import { createHousehold, createInvite, inviteLink, loadHousehold } from '@/lib/household';
import { tr } from '@/lib/i18n';
import { colors } from '@/theme';

/**
 * "Share this plan with your family", the same as on firdam.com: joins them to the
 * household (made here if there is none yet), where they see the same Ramadan plan,
 * tonight's steps and the shopping list. The invite is tied to their email.
 */
export function RamadanShareCard() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const share = async () => {
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setProblem(tr('Enter a valid email address.'));
    setBusy(true);
    setProblem(null);
    try {
      let state = await loadHousehold();
      if (!state.household) {
        await createHousehold(tr('Our family'));
        state = await loadHousehold();
      }
      if (!state.household) throw new Error(tr('Something went wrong. Please try again.'));
      const inv = await createInvite(state.household.id, value);
      setEmail('');
      await Share.share({
        message: tr('Assalamu alaikum! Here is our Ramadan plan on Firdam: tonight’s steps and the shopping list. Sign in with {0}, then open this link: {1}', [inv.email, inviteLink(inv.token)]),
      }).catch(() => {});
    } catch (e) {
      const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : '';
      setProblem(/full/i.test(msg) ? tr('Your household is full. Firdam Family lets up to 8 people share it.') : msg || tr('Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Icon name="users" size={22} color={colors.walnut} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="extrabold" size={16}>
            {tr('Share this plan with your family')}
          </T>
          <T size={13} color={colors.muted}>
            {tr('They see the same plan, tonight’s steps and the shopping list. Everyone’s allergies are checked.')}
          </T>
        </View>
      </View>
      <Field label={tr('Their email')} value={email} onChangeText={setEmail} placeholder={tr('name@example.com')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      {problem ? (
        <T size={13} color={colors.brickText}>
          {problem}
        </T>
      ) : null}
      <Button label={tr('Share')} onPress={share} busy={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, marginTop: 4 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
});
