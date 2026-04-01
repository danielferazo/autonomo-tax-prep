// ─── Claude API ────────────────────────────────────────────────────────────────
const CLAUDE_MODEL = 'claude-sonnet-4-20250514';

async function callClaude(prompt, fileBase64 = null, mediaType = 'image/jpeg') {
  const content = [];
  if (fileBase64) {
    if (mediaType === 'application/pdf') {
      content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: fileBase64 } });
    } else {
      content.push({ type: 'image', source: { type: 'base64', media_type: mediaType, data: fileBase64 } });
    }
  }
  content.push({ type: 'text', text: prompt });

  const bodyStr = JSON.stringify({
    model:     CLAUDE_MODEL,
    max_tokens: 1000,
    messages:   [{ role: 'user', content }],
  });

  const maxAttempts = 4;
  let lastErr;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, Math.pow(2, attempt) * 1000));
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    bodyStr,
      });
      if (res.status === 429) {
        const wait = parseInt(res.headers.get('retry-after') || '2') * 1000;
        lastErr = new Error(`Rate limited — retrying in ${wait / 1000}s`);
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      if (res.status === 529) { lastErr = new Error('API overloaded — retrying'); continue; }
      if (!res.ok) {
        const errText = await res.text().catch(() => 'unknown error');
        throw new Error(`API ${res.status}: ${errText.slice(0, 200)}`);
      }
      const data     = await res.json();
      const text     = data.content?.[0]?.text || '';
      if (!text) throw new Error('Empty response from API');
      return text;
    } catch (err) {
      lastErr = err;
      if (err.message?.includes('API 4') && !err.message?.includes('429')) throw err;
    }
  }
  throw lastErr;
}

let lastApiCall = 0;
async function throttledCallClaude(prompt, fileBase64, mediaType) {
  const minGap = 1500;
  const now    = Date.now();
  if (now - lastApiCall < minGap) await new Promise((r) => setTimeout(r, minGap - (now - lastApiCall)));
  lastApiCall = Date.now();
  return callClaude(prompt, fileBase64, mediaType);
}

// ─── ECB FX ───────────────────────────────────────────────────────────────────
export async function fetchUSDtoEUR(dateStr) {
  try {
    const res  = await fetch(`https://api.frankfurter.app/${dateStr}?from=USD&to=EUR`);
    const data = await res.json();
    if (data?.rates?.EUR) return { rate: data.rates.EUR, date: data.date };
    // try up to 7 prior days
    const d = new Date(dateStr);
    for (let i = 1; i <= 7; i++) {
      d.setDate(d.getDate() - 1);
      const fb  = d.toISOString().split('T')[0];
      const r2  = await fetch(`https://api.frankfurter.app/${fb}?from=USD&to=EUR`);
      const d2  = await r2.json();
      if (d2?.rates?.EUR) return { rate: d2.rates.EUR, date: d2.date };
    }
  } catch {
    // silently fall through — caller handles null return
  }
  return null;
}

// ─── File helpers ─────────────────────────────────────────────────────────────
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const dataUrl = reader.result;
        const idx     = dataUrl.indexOf(',');
        if (idx === -1) { reject(new Error('No comma in data URL')); return; }
        const base64  = dataUrl.substring(idx + 1).replace(/[\s\r\n]/g, '');
        if (!/^[A-Za-z0-9+/=]+$/.test(base64.substring(0, 100))) {
          reject(new Error('Invalid characters in base64 output')); return;
        }
        resolve(base64);
      } catch (e) {
        reject(new Error('base64 encode failed: ' + e.message));
      }
    };
    reader.onerror = () => reject(new Error('FileReader error for ' + file.name));
    reader.readAsDataURL(file);
  });
}

export function getMediaType(file) {
  if (file.type && file.type !== 'application/octet-stream') return file.type;
  const ext = file.name.toLowerCase().split('.').pop();
  const map = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };
  return map[ext] || 'application/pdf';
}

// ─── Invoice parsing ──────────────────────────────────────────────────────────
export async function parseInvoiceFile(file, onStatus) {
  if (file.size > 8 * 1024 * 1024) throw new Error(`File too large (${(file.size / 1024 / 1024).toFixed(1)}MB) — max ~8MB`);
  const mediaType = getMediaType(file);
  const base64    = await fileToBase64(file);
  if (!base64 || base64.length < 20) throw new Error('File produced empty or invalid base64 data');

  onStatus?.(`Scanning ${file.name}…`);
  const raw = await throttledCallClaude(
    `Extract from this invoice and return ONLY valid JSON, no markdown:
{
  "invoiceNumber": "string or null",
  "date": "YYYY-MM-DD (invoice date) or null",
  "clientName": "string or null",
  "grossAmount": number,
  "ivaAmount": number (0 if none),
  "irpfAmount": number (0 if none),
  "currency": "USD or EUR"
}`,
    base64,
    mediaType
  );

  try {
    return JSON.parse(raw.replace(/```json|```/g, '').trim());
  } catch {
    throw new Error('API returned non-JSON: ' + raw.slice(0, 120));
  }
}

// ─── Expense parsing ──────────────────────────────────────────────────────────
export async function parseExpenseFile(file, onStatus) {
  if (file.size > 8 * 1024 * 1024) throw new Error(`File too large (${(file.size / 1024 / 1024).toFixed(1)}MB)`);
  const mediaType = getMediaType(file);
  const base64    = await fileToBase64(file);
  if (!base64 || base64.length < 20) throw new Error('File produced empty base64 data');

  onStatus?.(`Scanning ${file.name}…`);
  const catList = ['rent', 'electricity', 'water', 'internet', 'phone', 'cuota', 'software', 'hardware', 'other'].join(', ');
  const raw     = await throttledCallClaude(
    `Expense receipt. Return ONLY valid JSON, no markdown:
{
  "description": "short label",
  "gross": number,
  "ivaAmount": number (0 if none),
  "category": "one of: ${catList}"
}`,
    base64,
    mediaType
  );

  try {
    return JSON.parse(raw.replace(/```json|```/g, '').trim());
  } catch {
    throw new Error('API returned non-JSON: ' + raw.slice(0, 120));
  }
}
