// Server-only helpers. Never import this module into a client component.
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'srivari_lead_receipt';
const TTL = 600;
const ID = /^[a-zA-Z0-9-]{16,80}$/;
const UTM = ['utm_source', 'utm_medium', 'utm_network', 'utm_campaign', 'utm_adgroup', 'utm_ad', 'utm_term', 'utm_search'];

export function leadConfig(env = process.env) {
  const secret = env.LEADS_SHARED_SECRET?.trim();
  const url = new URL(env.GOOGLE_APPS_SCRIPT_URL || env.WEBAPP_URL || '');
  if (!secret || secret.length < 32 || url.protocol !== 'https:' || url.hostname !== 'script.google.com'
    || !/^\/(?:a\/macros\/[^/]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)
    || url.username || url.password || url.search || url.hash) throw new Error('Invalid lead configuration');
  return { url: url.href, secret };
}

export function validateLead(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid form');
  const lead = {};
  for (const key of ['leadId', 'name', 'email', 'phone', 'looking', 'source', ...UTM]) {
    const value = input[key] ?? '';
    if (typeof value !== 'string' || value.length > (key.startsWith('utm_') ? 1000 : 254)) throw new Error('Invalid field');
    lead[key] = value.trim();
  }
  lead.source ||= 'Enquiry Modal';
  if (!ID.test(lead.leadId) || !lead.name || lead.name.length > 120 || !/^[6-9]\d{9}$/.test(lead.phone)
    || !['East Facing Villa', 'West Facing Villa'].includes(lead.looking)
    || !['Enquiry Modal', 'Sticky Bar'].includes(lead.source)
    || (lead.source !== 'Sticky Bar' && !lead.email)
    || (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email))) throw new Error('Invalid fields');
  return lead;
}

function sameOrigin(request) {
  try {
    const origin = new URL(request.headers.get('origin'));
    return origin.host === (request.headers.get('host') || new URL(request.url).host)
      && ['http:', 'https:'].includes(origin.protocol)
      && request.headers.get('sec-fetch-site') !== 'cross-site';
  } catch { return false; }
}

function reply(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function cookie(request, token, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  return `${COOKIE}=${token}; Path=/api/leads; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function signReceipt(leadId, secret, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ leadId, expires: now + TTL * 1000 })).toString('base64url');
  const signature = createHmac('sha256', secret).update('srivari-receipt:' + body).digest('base64url');
  return `${body}.${signature}`;
}

export function verifyReceipt(token, secret, now = Date.now()) {
  try {
    if (!secret || !token || token.length > 500) return null;
    const [body, signature, extra] = token.split('.');
    if (extra || !body || !signature) return null;
    const expected = createHmac('sha256', secret).update('srivari-receipt:' + body).digest();
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const receipt = JSON.parse(Buffer.from(body, 'base64url').toString());
    return ID.test(receipt.leadId) && Number.isFinite(receipt.expires) && receipt.expires > now
      && receipt.expires <= now + TTL * 1000 ? receipt.leadId : null;
  } catch { return null; }
}

async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('Expected JSON');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  const chunks = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16000) { await reader.cancel(); throw new Error('Body too large'); }
    chunks.push(Buffer.from(value));
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

export async function submitLead(request, { env = process.env, fetcher = fetch } = {}) {
  if (!sameOrigin(request)) return reply({ ok: false, error: 'Request not allowed.' }, 403);
  let lead;
  try { lead = validateLead(await readBody(request)); }
  catch { return reply({ ok: false, error: 'Please check your name, email, mobile number and villa preference.' }, 400); }
  let config;
  try { config = leadConfig(env); }
  catch { return reply({ ok: false, error: 'Enquiries are temporarily unavailable. Please try again later.' }, 503); }
  try {
    const response = await fetcher(config.url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...lead, secret: config.secret }),
      cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(20000),
    });
    const result = response.ok ? await response.json() : null;
    if (result?.ok !== true || result.leadId !== lead.leadId) throw new Error('Save not confirmed');
    return reply({ ok: true, leadId: lead.leadId }, 200, {
      'Set-Cookie': cookie(request, signReceipt(lead.leadId, config.secret), TTL),
    });
  } catch {
    // Do not log or return upstream bodies: they may contain personal data.
    return reply({ ok: false, error: 'We could not confirm your enquiry was saved. Please try again.' }, 502);
  }
}

export function consumeReceipt(request, env = process.env) {
  if (!sameOrigin(request)) return reply({ ok: false }, 403);
  const token = request.headers.get('cookie')?.split(';').map(part => part.trim())
    .find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const leadId = verifyReceipt(token, env.LEADS_SHARED_SECRET?.trim());
  return reply(leadId ? { ok: true, leadId } : { ok: false }, 200, {
    'Set-Cookie': cookie(request, '', 0),
  });
}
