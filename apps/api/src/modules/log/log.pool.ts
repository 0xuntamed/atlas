/**
 * The Log's answer pool: UN member states that have complete clue data in the
 * `world-countries` dataset AND a shape in the web globe's GeoJSON
 * (apps/web/src/data/countries.geo.json, Natural Earth 110m). The second rule
 * means every answer can be clicked and lit up on the globe; microstates the
 * 110m map can't draw (Monaco, Malta, Singapore, small island nations) are left
 * out.
 *
 * Fixed list rather than computed at runtime because the API doesn't ship the
 * web GeoJSON. Regenerate if that file changes.
 */
export const LOG_POOL: readonly string[] = [
  "AF", "AO", "AL", "AE", "AR", "AM", "AU", "AT", "AZ", "BI", "BE", "BJ", "BF",
  "BD", "BG", "BS", "BA", "BY", "BZ", "BO", "BR", "BN", "BT", "BW", "CF", "CA",
  "CH", "CL", "CN", "CI", "CM", "CD", "CG", "CO", "CR", "CU", "CY", "CZ", "DE",
  "DJ", "DK", "DO", "DZ", "EC", "EG", "ER", "ES", "EE", "ET", "FI", "FJ", "FR",
  "GA", "GB", "GE", "GH", "GN", "GM", "GW", "GQ", "GR", "GT", "GY", "HN", "HR",
  "HT", "HU", "ID", "IN", "IE", "IR", "IQ", "IS", "IL", "IT", "JM", "JO", "JP",
  "KZ", "KE", "KG", "KH", "KR", "KW", "LA", "LB", "LR", "LY", "LK", "LS", "LT",
  "LU", "LV", "MA", "MD", "MG", "MX", "MK", "ML", "MM", "ME", "MN", "MZ", "MR",
  "MW", "MY", "NA", "NE", "NG", "NI", "NL", "NO", "NP", "NZ", "OM", "PK", "PA",
  "PE", "PH", "PG", "PL", "KP", "PT", "PY", "QA", "RO", "RU", "RW", "SA", "SD",
  "SN", "SB", "SL", "SV", "SO", "RS", "SS", "SR", "SK", "SI", "SE", "SZ", "SY",
  "TD", "TG", "TH", "TJ", "TM", "TL", "TT", "TN", "TR", "TZ", "UG", "UA", "UY",
  "US", "UZ", "VE", "VN", "VU", "YE", "ZA", "ZM", "ZW",
];
