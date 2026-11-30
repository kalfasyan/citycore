// Throwaway email services ("temporary inbox" sites). The Add a missing place form refuses these,
// because the map keeper may need to ask the visitor about a place. This is a short list of the
// best-known ones, not a complete one: new services appear every week, and we keep no API key or
// outside lookup (AGENTS.md rule 2). docs/supabase-places.sql holds the same list for the database
// check; test/suggest.test.js makes sure the two stay in step. Subdomains count too.
export const TEMP_EMAIL_DOMAINS = [
  '10minutemail.com', '10minutemail.net', '1secmail.com', '1secmail.net', '1secmail.org', '20minutemail.com',
  'burnermail.io', 'discard.email', 'dispostable.com', 'dropmail.me', 'emailondeck.com', 'emailfake.com',
  'fakeinbox.com', 'getairmail.com', 'getnada.com', 'grr.la', 'guerrillamail.biz', 'guerrillamail.com',
  'guerrillamail.de', 'guerrillamail.info', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamailblock.com',
  'harakirimail.com', 'inboxkitten.com', 'jetable.org', 'mail-temp.com', 'mailcatch.com', 'maildrop.cc',
  'mailinator.com', 'mailinator.net', 'mailinator.org', 'mailnesia.com', 'mintemail.com', 'minuteinbox.com',
  'moakt.com', 'mohmal.com', 'mytemp.email', 'nada.email', 'pokemail.net', 'sharklasers.com', 'spam4.me',
  'spambog.com', 'spamgourmet.com', 'temp-mail.io', 'temp-mail.org', 'tempail.com', 'tempmail.com',
  'tempmail.net', 'tempmailo.com', 'tempr.email', 'throwawaymail.com', 'tmail.ws', 'tmpmail.net', 'tmpmail.org',
  'trash-mail.com', 'trashmail.com', 'trashmail.de', 'trashmail.net', 'wegwerfmail.de', 'yopmail.com',
  'yopmail.fr', 'yopmail.net',
];

const SET = new Set(TEMP_EMAIL_DOMAINS);

/** True when the address is at a known throwaway email service (or a subdomain of one). */
export function isTempEmail(email) {
  const host = String(email || '').toLowerCase().trim().split('@')[1] || '';
  const parts = host.split('.');
  for (let i = 0; i < parts.length - 1; i++) if (SET.has(parts.slice(i).join('.'))) return true;
  return false;
}
