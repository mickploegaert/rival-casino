// Compliance placeholders. Nothing here is a real licence; fill these in only with a licence that exists.
export const LICENCE = {
  number: '', // e.g. the licence number once granted
  regulator: '',
  text: 'RIVAL holds no gambling licence.',
};

/**
 * Geo-blocking hook. Countries listed here get the "not available" page (see src/proxy.ts).
 * The country comes from the hosting platform's header; locally there is none, so nothing is blocked.
 * shortcut: empty list for a local demo; set it from legal advice before any public use.
 */
export const BLOCKED_COUNTRIES: string[] = [];
export const COUNTRY_HEADERS = ['x-vercel-ip-country', 'cf-ipcountry', 'x-country'];
export const isBlocked = (country: string | null | undefined) => !!country && BLOCKED_COUNTRIES.includes(country.toUpperCase());
