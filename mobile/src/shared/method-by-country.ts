// GENERATED from features/prayer-times/method-by-country.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * The prayer-time calculation each country's own authority uses, so a family gets
 * the times of their mosques without changing anything. Shared by firdam.com
 * (AlAdhan method ids) and the app (its own method ids).
 * A family can still pick another method in the settings; this is only the default.
 */
export type MethodKey =
  | 'isna' | 'mwl' | 'ummalqura' | 'egyptian' | 'karachi' | 'dubai' | 'kuwait' | 'qatar' | 'gulf'
  | 'singapore' | 'turkey' | 'morocco' | 'algeria' | 'tunisia' | 'jordan' | 'malaysia' | 'indonesia' | 'france';

const BY_COUNTRY: Record<string, MethodKey> = {
  // North America
  CA: 'isna', US: 'isna',
  // Maghreb
  MA: 'morocco', DZ: 'algeria', TN: 'tunisia', LY: 'egyptian', MR: 'morocco',
  // Gulf and Middle East
  SA: 'ummalqura', YE: 'ummalqura', AE: 'dubai', KW: 'kuwait', QA: 'qatar', BH: 'gulf', OM: 'gulf',
  JO: 'jordan', EG: 'egyptian', SD: 'egyptian', SY: 'egyptian', LB: 'egyptian', IQ: 'egyptian', PS: 'egyptian',
  // Turkey and South / South-East Asia
  TR: 'turkey', PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi',
  SG: 'singapore', BN: 'singapore', MY: 'malaysia', ID: 'indonesia',
  // France
  FR: 'france',
};

/** The method a country's mosques follow; Muslim World League where we don't know. */
export function methodForCountry(country: string | null | undefined): MethodKey {
  return (country && BY_COUNTRY[country.toUpperCase()]) || 'mwl';
}

/** AlAdhan method ids (firdam.com asks AlAdhan for the times). */
export const ALADHAN_METHOD_ID: Record<MethodKey, number> = {
  isna: 2, mwl: 3, ummalqura: 4, egyptian: 5, karachi: 1, gulf: 8, kuwait: 9, qatar: 10, singapore: 11,
  france: 12, turkey: 13, dubai: 16, malaysia: 17, tunisia: 18, algeria: 19, indonesia: 20, morocco: 21, jordan: 23,
};
