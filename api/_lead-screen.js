// Screens website form submissions before they reach the owner as "New lead".
// Files starting with "_" in /api are not deployed as functions by Vercel; leads.js imports this.
// Why: every website lead the owner called back in 2026 was a salesperson or a bot
// (funding, "family office", video ads, chatbots, SEO). A filtered submission is still
// emailed to the owner, under a "Filtered" subject, so a real customer is never lost,
// but it gets no auto-reply and never lands as a "New lead".

const STRONG = [
  /not a pitch/i, /family office/i, /right person (to|i should) (talk|speak)/i,
  /who('?s| is) the right person/i, /decision[- ]maker/i, /\bseo\b/i, /search engine/i,
  /chat ?bot/i, /\bai receptionist/i, /free (trial|for \d+ days)/i, /prices? start/i,
  /backlinks?/i, /guest post/i, /cash advance/i, /working capital/i, /synergy/i,
  /lead generation/i, /more (leads|customers|clients|sales)/i, /appointment setting/i,
  /virtual assistant/i, /outsourc/i, /unsubscribe/i, /advertis(e|ing) your/i,
  /grow your (business|company|revenue)/i, /first page of google/i, /google ranking/i,
  /rank (higher|on google|your)/i, /(our|my) (agency|team) (can|will|helps?)/i
];
const MEDIUM = [
  /https?:\/\/|www\./i, /pietstechsolutions\.com/i, /your (website|site)\b/i,
  /your business/i, /partner(ship)? (with|opportunit)/i, /investors?\b|invest in/i,
  /\bfunding\b|\bcapital\b/i, /\bmarketing\b/i, /\bsamples? of our/i
];
const SPAM_PHONES = ['6312969962'];

export function screenLead(lead) {
  const msg = String(lead.message || '');
  const text = msg + ' ' + String(lead.name || '');
  const reasons = [];
  let score = 0;

  for (const re of STRONG) if (re.test(text)) { score += 3; reasons.push(re.source); }
  for (const re of MEDIUM) if (re.test(text)) { score += 2; reasons.push(re.source); }

  const digits = String(lead.phone || '').replace(/\D/g, '');
  if (SPAM_PHONES.includes(digits.slice(-10))) { score += 3; reasons.push('known sales phone'); }
  if (digits && !(digits.length === 10 || (digits.length === 11 && digits[0] === '1'))) {
    score += 1; reasons.push('not a US phone');
  }

  const email = String(lead.email || '');
  if (/@team\.[a-z0-9-]+\.co$/i.test(email) || /\d{6,}@/.test(email)) { score += 2; reasons.push('throwaway email'); }

  const service = String(lead.service || '').trim().toLowerCase();
  if (!service || service === 'other' || service === 'not specified') { score += 1; reasons.push('no service'); }
  if (!msg.trim() || msg.trim() === '-') { score += 1; reasons.push('empty message'); }
  if (!/\s/.test(String(lead.name || '').trim())) { score += 1; reasons.push('one-word name'); }

  return { junk: score >= 3, score, reasons };
}
