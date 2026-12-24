// 連結預覽抓取：抓 og:title / og:description / og:image（像 LINE 的預覽卡）。
// 安全限制：只允許 http/https、擋 localhost 與私有 IP（防 SSRF，含 DNS 解析結果與轉址）、
// timeout、回應大小上限、只解析 HTML。
const dns = require('dns').promises;
const net = require('net');

const FETCH_TIMEOUT_MS = 5000;
const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127);
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return lower === '::1' || lower === '::' ||
      lower.startsWith('fe8') || lower.startsWith('fe9') ||
      lower.startsWith('fea') || lower.startsWith('feb') || // fe80::/10 link-local
      lower.startsWith('fc') || lower.startsWith('fd') ||   // fc00::/7 unique-local
      lower.startsWith('::ffff:') && isPrivateIp(lower.slice(7));
  }
  return true; // 看不懂的格式一律擋
}

async function assertPublicUrl(url) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocol not allowed');
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('host not allowed');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('private ip not allowed');
    return;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('host resolves to private ip');
  }
}

async function fetchHtml(startUrl) {
  let url = startUrl;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await assertPublicUrl(url);
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; LiuTravelBot/1.0; +https://ting0517.github.io/Liu-Travel/)',
        accept: 'text/html,application/xhtml+xml',
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location'), url);
      continue;
    }
    if (!res.ok) throw new Error('http ' + res.status);
    const type = res.headers.get('content-type') || '';
    if (!type.includes('text/html') && !type.includes('application/xhtml+xml')) {
      throw new Error('not html');
    }
    // 只讀前 MAX_BYTES，og 標籤都在 head 裡
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    while (total < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    try { await reader.cancel(); } catch (e) { /* 忽略 */ }
    return { html: Buffer.concat(chunks).toString('utf8'), finalUrl: url };
  }
  throw new Error('too many redirects');
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ').trim();
}

function metaContent(html, key) {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${key}["']`, 'i'),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m) return decodeEntities(m[1]);
  }
  return '';
}

function parsePreview(html, finalUrl, originalUrl) {
  const titleTag = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const title = (metaContent(html, 'og:title') || metaContent(html, 'twitter:title') ||
    (titleTag ? decodeEntities(titleTag[1]) : '')).slice(0, 200);
  const description = (metaContent(html, 'og:description') ||
    metaContent(html, 'twitter:description') || metaContent(html, 'description')).slice(0, 300);
  let image = metaContent(html, 'og:image') || metaContent(html, 'twitter:image');
  if (image) {
    try {
      const imgUrl = new URL(image, finalUrl);
      image = (imgUrl.protocol === 'http:' || imgUrl.protocol === 'https:') ? imgUrl.href : '';
    } catch (e) { image = ''; }
  }
  return {
    url: originalUrl,
    title,
    description,
    image,
    domain: finalUrl.hostname.replace(/^www\./, ''),
  };
}

// 抓單一連結預覽；失敗回傳只有網域的 fallback（通知中心顯示網域卡片）
async function fetchLinkPreview(link) {
  let domain = '';
  try { domain = new URL(link).hostname.replace(/^www\./, ''); } catch (e) { /* 忽略 */ }
  const fallback = { url: link, title: '', description: '', image: '', domain };
  try {
    const url = new URL(link);
    const { html, finalUrl } = await fetchHtml(url);
    return parsePreview(html, finalUrl, link);
  } catch (err) {
    console.warn('link preview failed', link, err && err.message);
    return fallback;
  }
}

module.exports = { fetchLinkPreview };
