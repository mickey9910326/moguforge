// Minimal S3 client for R2: SigV4 signing plus put/get/list/del. No dependencies.
import { createHash, createHmac } from 'node:crypto';

const sha256hex = (b) => createHash('sha256').update(b).digest('hex');
const hmac = (key, s) => createHmac('sha256', key).update(s).digest();
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// Returns the headers to send: the given ones plus x-amz-* and Authorization.
export function signRequest({ method, url, headers = {}, body = Buffer.alloc(0), keyId, secret, region = 'auto', service = 's3', date = new Date() }) {
  const u = new URL(url);
  const amzDate = date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const day = amzDate.slice(0, 8);
  const payloadHash = sha256hex(body);
  const out = { ...headers, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  const canon = { host: u.host };
  for (const [k, v] of Object.entries(out)) canon[k.toLowerCase()] = String(v).trim();
  const names = Object.keys(canon).sort();
  const canonicalHeaders = names.map((n) => `${n}:${canon[n]}\n`).join('');
  const signedHeaders = names.join(';');
  const path = u.pathname.split('/').map((seg) => enc(decodeURIComponent(seg))).join('/');
  const query = [...u.searchParams].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`).join('&');
  const canonicalRequest = [method, path, query, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonicalRequest)].join('\n');
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${secret}`, day), region), service), 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(toSign).digest('hex');
  out.Authorization = `AWS4-HMAC-SHA256 Credential=${keyId}/${scope},SignedHeaders=${signedHeaders},Signature=${signature}`;
  return out;
}

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

export function parseListXml(xml) {
  const keys = [...xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g)].map((m) => unxml(m[1]));
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = truncated ? unxml(xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1] ?? '') || null : null;
  return { keys, next };
}

export function r2Store({ accountId, keyId, secret, bucket, fetchFn = fetch, retries = 4,
  backoff = (attempt) => new Promise((r) => setTimeout(r, 500 * 2 ** (attempt - 1))) }) {
  const root = `https://${accountId}.r2.cloudflarestorage.com/${bucket}`;
  const keyUrl = (key) => `${root}/${key.split('/').map(enc).join('/')}`;

  async function send(method, url, { headers = {}, body } = {}) {
    const buf = body === undefined ? Buffer.alloc(0) : Buffer.from(body);
    for (let attempt = 1; ; attempt++) {
      const signed = signRequest({ method, url, headers, body: buf, keyId, secret });
      let res;
      try {
        res = await fetchFn(url, { method, headers: signed, body: body === undefined ? undefined : buf });
      } catch (e) {
        if (attempt >= retries) throw e;
        await backoff(attempt);
        continue;
      }
      if ((res.status >= 500 || res.status === 429) && attempt < retries) { await backoff(attempt); continue; }
      return res;
    }
  }

  async function ok(res, what) {
    if (res.ok) return res;
    throw new Error(`${what}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  }

  return {
    async put(key, body, headers = {}) {
      await ok(await send('PUT', keyUrl(key), { headers, body }), `put ${key}`);
    },
    async get(key) {
      const res = await send('GET', keyUrl(key));
      if (res.status === 404) return null;
      await ok(res, `get ${key}`);
      return Buffer.from(await res.arrayBuffer());
    },
    async list(prefix) {
      const keys = [];
      let token = null;
      do {
        const u = new URL(root);
        u.searchParams.set('list-type', '2');
        u.searchParams.set('prefix', prefix);
        if (token) u.searchParams.set('continuation-token', token);
        const res = await ok(await send('GET', u.toString()), `list ${prefix}`);
        const page = parseListXml(await res.text());
        keys.push(...page.keys);
        token = page.next;
      } while (token);
      return keys;
    },
    async del(keys) {
      for (let i = 0; i < keys.length; i += 1000) {
        const batch = keys.slice(i, i + 1000);
        const xml = `<Delete><Quiet>true</Quiet>${batch.map((k) => `<Object><Key>${k.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</Key></Object>`).join('')}</Delete>`;
        const md5 = createHash('md5').update(xml).digest('base64');
        const res = await ok(await send('POST', `${root}?delete`, { headers: { 'Content-Type': 'application/xml', 'Content-MD5': md5 }, body: xml }), 'delete');
        const text = await res.text();
        if (/<Error>/.test(text)) throw new Error(`delete reported errors: ${text.slice(0, 300)}`);
      }
    },
  };
}
