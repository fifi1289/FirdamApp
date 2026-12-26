import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Chip } from '@/components/kitchen-ui';
import { T } from '@/components/ui';
import { isRTL, tr } from '@/lib/i18n';
import { cuisineMatches } from '@/shared/cuisine-search';
import { colors, fonts } from '@/theme';

export interface CuisineOption {
  key: string;
  label?: string;
}

/**
 * Pick cuisines by searching, the same as on firdam.com: what is chosen shows first,
 * a few favourites show under it, and typing a country or cuisine finds the rest
 * (no sliding through long rows). `single` = one choice (it replaces the last one).
 * `compact` = the search box opens with "Add a cuisine" (for several pickers on one screen).
 */
export function CuisinePicker({
  options,
  picked,
  onToggle,
  single = false,
  suggest = 8,
  compact = false,
  renderItem,
  listStyle,
  first,
}: {
  options: CuisineOption[];
  picked: string[];
  onToggle: (key: string) => void;
  single?: boolean;
  suggest?: number;
  compact?: boolean;
  /** Draw an option your own way (photo tiles); defaults to a chip. */
  renderItem?: (o: CuisineOption, on: boolean, toggle: () => void) => ReactNode;
  /** Layout of the chosen and found options (defaults to wrapping chips). */
  listStyle?: StyleProp<ViewStyle>;
  /** Drawn before the options, such as a "Surprise me" tile. */
  first?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(!compact);
  const labelOf = (o: CuisineOption) => tr(o.label ?? o.key);
  const toggle = (key: string) => {
    onToggle(key);
    if (single || compact) setQuery('');
  };
  const chosen = options.filter((o) => picked.includes(o.key));
  const results = useMemo(() => {
    const rest = options.filter((o) => !picked.includes(o.key));
    return query.trim() ? rest.filter((o) => cuisineMatches(o.key, labelOf(o), query)).slice(0, 24) : rest.slice(0, suggest);
  }, [options, picked, query, suggest]); // eslint-disable-line react-hooks/exhaustive-deps

  const draw = (o: CuisineOption, on: boolean) => (renderItem ? renderItem(o, on, () => toggle(o.key)) : <Chip key={o.key} label={labelOf(o)} selected={on} onPress={() => toggle(o.key)} />);

  return (
    <View style={{ gap: 10 }}>
      {chosen.length || first ? (
        <View style={listStyle ?? styles.wrap}>
          {first}
          {chosen.map((o) => <Fragment key={o.key}>{draw(o, true)}</Fragment>)}
        </View>
      ) : null}
      {open ? (
        <>
          <View style={styles.search}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round">
              <Circle cx={11} cy={11} r={7} />
              <Path d="M20 20l-3.5-3.5" />
            </Svg>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={tr('Search a country or cuisine')}
              placeholderTextColor="#9C8D84"
              accessibilityLabel={tr('Search a country or cuisine')}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
            />
            {query ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Clear')} onPress={() => setQuery('')} hitSlop={10}>
                <T size={18} color={colors.muted}>
                  ×
                </T>
              </Pressable>
            ) : null}
          </View>
          {results.length ? (
            <View style={listStyle ?? styles.wrap}>{results.map((o) => <Fragment key={o.key}>{draw(o, false)}</Fragment>)}</View>
          ) : (
            <T size={13} color={colors.muted}>
              {tr('No cuisine found. Try the country name.')}
            </T>
          )}
        </>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.add}>
          <T size={13} weight="bold" color={colors.walnut}>
            {chosen.length ? tr('Change cuisine') : tr('Add a cuisine')}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.card, paddingHorizontal: 14 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.espresso, paddingVertical: 0 },
  add: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.walnut },
});
