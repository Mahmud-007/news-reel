// Ordered so ".com.bd" is tried before ".com" and ".bd".
const SUFFIXES = ['.com.bd', '.com', '.net', '.org', '.tv', '.bd'];

/**
 * Canonical on-screen name of an outlet, from a URL or a domain_name:
 * "https://www.jugantor.com/x", "www.jugantor.com" and "jugantor" all give "jugantor".
 */
export function outletLabel(s: string): string {
  let host = s.trim();
  try {
    const { hostname } = new URL(host);
    if (hostname) host = hostname;
  } catch {
    // Not a URL: treat it as a domain_name.
  }
  host = host.toLowerCase().replace(/^www\./, '');
  const suffix = SUFFIXES.find((x) => host.endsWith(x) && host.length > x.length);
  return suffix ? host.slice(0, -suffix.length) : host;
}
