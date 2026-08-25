export default async function handler(req, res) {
  const target = req.query.url;

  if (!target || typeof target !== 'string') {
    res.status(400).json({ ok: false, status: null, contentType: null, body: '', error: 'Missing url parameter' });
    return;
  }

  let targetUrl;
  try {
    targetUrl = new URL(target);
    if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
      throw new Error('Unsupported protocol');
    }
  } catch (e) {
    res.status(400).json({ ok: false, status: null, contentType: null, body: '', error: 'Invalid url' });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const upstream = await fetch(targetUrl.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CrawlspecAuditBot/1.0; +https://robots-txt-checker.vercel.app/about)',
        'Accept': '*/*'
      }
    });
    clearTimeout(timeout);

    const contentType = upstream.headers.get('content-type') || '';
    const buffer = await upstream.arrayBuffer();
    const text = Buffer.from(buffer).toString('utf-8');

    // cap payload to keep the function response light
    const body = text.length > 2_000_000 ? text.slice(0, 2_000_000) : text;

    res.status(200).json({
      ok: upstream.ok,
      status: upstream.status,
      contentType,
      body
    });
  } catch (e) {
    clearTimeout(timeout);
    const reason = e.name === 'AbortError' ? 'Upstream request timed out' : (e.message || 'Fetch failed');
    res.status(200).json({ ok: false, status: null, contentType: null, body: '', error: reason });
  }
}
