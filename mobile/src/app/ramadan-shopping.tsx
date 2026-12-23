import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/art';
import { PartnerShops, useVisiblePartners } from '@/components/partner-shops';
import { T } from '@/components/ui';
import { getCurrency } from '@/lib/finance';
import { tr } from '@/lib/i18n';
import { usePartnerShops } from '@/lib/partners';
import { partnersIn } from '@/shared/partners';
import { RAMADAN_CATEGORIES, RAMADAN_ICON_PATHS, ramadanItems, type RamadanCategory, type RamadanIcon } from '@/shared/ramadan-shopping';
import { AFFILIATE_NOTE } from '@/shared/shop-links';
import { colors } from '@/theme';

function RamadanGlyph({ icon, size = 24, color }: { icon: RamadanIcon; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {RAMADAN_ICON_PATHS[icon].map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/** Ramadan shopping: categories as tiles, then one category's items, each opening a search in the family's Amazon store. */
export default function RamadanShopping() {
  const [currency, setCurrency] = useState<string | null>(null);
  const [open, setOpen] = useState<RamadanCategory | null>(null);
  const shops = usePartnerShops();
  const visible = useVisiblePartners(shops);
  useEffect(() => {
    getCurrency().then(setCurrency).catch(() => {});
  }, []);

  const back = () => (open ? setOpen(null) : router.back());

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} hitSlop={8} onPress={back} style={styles.back}>
          <Icon name="back" size={22} />
        </Pressable>

        {open ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.badge, { backgroundColor: open.tint.bg }]}>
                <RamadanGlyph icon={open.icon} color={open.tint.fg} />
              </View>
              <T weight="extrabold" size={26} accessibilityRole="header">
                {tr(open.title)}
              </T>
            </View>
            {open.partners ? <PartnerShops shops={shops} department={open.partners} compact /> : null}
            {(() => {
              const items = ramadanItems(open, currency, { clothing: partnersIn(visible, 'clothing').length > 0 });
              return (
                <>
                  <View style={styles.grid}>
                    {items.map((i) => (
                      <Pressable
                        key={i.name}
                        accessibilityRole="link"
                        accessibilityLabel={tr('Buy {0} online', [tr(i.name)])}
                        onPress={() => Linking.openURL(i.url)}
                        style={styles.card}
                      >
                        <ItemPhoto uri={i.image} category={open} />
                        <T size={14} weight="semibold" style={{ textAlign: 'center', paddingHorizontal: 10 }}>
                          {tr(i.name)}
                        </T>
                        {i.note ? (
                          <T size={12} color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: 10 }}>
                            {tr(i.note)}
                          </T>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                  {items.some((i) => i.affiliate) ? (
                    <T size={12} color={colors.muted} style={{ lineHeight: 17 }}>
                      {tr(AFFILIATE_NOTE)}
                    </T>
                  ) : null}
                </>
              );
            })()}
          </>
        ) : (
          <>
            <T weight="extrabold" size={30} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
              {tr('Ramadan shopping')}
            </T>
            <T size={14.5} color={colors.muted} style={{ lineHeight: 21 }}>
              {tr('Everything for the month, ready before day 1.')}
            </T>
            <View style={styles.grid}>
              {RAMADAN_CATEGORIES.map((c) => (
                <Pressable key={c.id} accessibilityRole="button" onPress={() => setOpen(c)} style={[styles.tile, { backgroundColor: c.tint.bg }]}>
                  <RamadanGlyph icon={c.icon} size={28} color={c.tint.fg} />
                  <T size={15} weight="bold" color={c.tint.fg}>
                    {tr(c.title)}
                  </T>
                  <T size={12.5} color={c.tint.soft}>
                    {tr(c.examples)}
                  </T>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** The item's own photo; its category's icon while it loads or if it can't. */
function ItemPhoto({ uri, category }: { uri: string; category: RamadanCategory }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[styles.photo, { backgroundColor: category.tint.bg }]}>
      <RamadanGlyph icon={category.icon} size={26} color={category.tint.fg} />
      {!failed ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} accessibilityIgnoresInvertColors /> : null}
      {/* Shows the photo opens the shop. */}
      <View style={styles.open}>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
          <Path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" stroke={colors.espresso} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 14 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, borderRadius: 18, padding: 14, gap: 8, minHeight: 112 },
  badge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  card: { width: '48%', flexGrow: 1, alignItems: 'center', gap: 4, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingBottom: 12, overflow: 'hidden' },
  open: { position: 'absolute', bottom: 8, end: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
