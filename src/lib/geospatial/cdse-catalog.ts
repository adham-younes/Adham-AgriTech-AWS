import 'server-only';
import type { Polygon } from 'geojson';

const identity = 'https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token';
const search = 'https://sh.dataspace.copernicus.eu/catalog/v1/search';
const collection = 'sentinel-2-l2a';
type Token = { clientId: string; value: string; refreshAt: number };
let cached: Token | undefined;
let refresh: { clientId: string; request: Promise<Token> } | undefined;

export type CatalogProvenance =
  | { status: 'matched'; provider: 'Copernicus Data Space Ecosystem'; collection: 'sentinel-2-l2a'; product: string; catalogItem: string }
  | { status: 'not_configured' | 'unavailable' | 'unmatched' };
type Candidate = { id: string; properties: { datetime: string; 's2:product_uri'?: string } };
type CatalogItem = { id?: unknown; collection?: unknown; assets?: { data?: { href?: unknown } } };

function canonicalProduct(value: unknown) {
  if (typeof value !== 'string') return null;
  const name = value.split('/').filter(Boolean).pop()?.replace(/\.SAFE$/i, '');
  return name && /^S2[A-Z]_MSIL2A_\d{8}T\d{6}_N\d{4}_R\d{3}_T\d{2}[A-Z]{3}_\d{8}T\d{6}$/.test(name) ? name : null;
}

async function accessToken(clientId: string, secret: string): Promise<Token> {
  if (cached?.clientId === clientId && Date.now() < cached.refreshAt) return cached;
  if (refresh?.clientId === clientId) return refresh.request;
  const request = (async () => {
    const response = await fetch(identity, {
      method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(7000),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: secret }),
    });
    if (!response.ok) throw Error('CDSE_AUTH_UNAVAILABLE');
    const token = await response.json();
    if (typeof token.access_token !== 'string' || !token.access_token || typeof token.expires_in !== 'number' || !Number.isFinite(token.expires_in) || token.expires_in <= 0)
      throw Error('CDSE_AUTH_UNAVAILABLE');
    const result = { clientId, value: token.access_token, refreshAt: Date.now() + (token.expires_in - Math.min(60, token.expires_in / 5)) * 1000 };
    cached = result;
    return result;
  })();
  refresh = { clientId, request };
  try { return await request; } finally { if (refresh?.request === request) refresh = undefined; }
}

async function catalogRequest(clientId: string, secret: string, body: string, signal: AbortSignal) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await accessToken(clientId, secret);
    signal.throwIfAborted();
    const response = await fetch(search, { method: 'POST', redirect: 'error', cache: 'no-store', signal,
      headers: { authorization: 'Bearer ' + token.value, 'content-type': 'application/json', accept: 'application/geo+json' }, body });
    if (response.ok) return response.json();
    if (response.status !== 401 || attempt > 0) throw Error('CDSE_CATALOG_UNAVAILABLE');
    if (cached === token) cached = undefined;
  }
  throw Error('CDSE_CATALOG_UNAVAILABLE');
}

export async function corroborateCdseScenes(candidates: Candidate[], polygon: Polygon, caller: AbortSignal) {
  const clientId = process.env.AGRITECH_CDSE_CLIENT_ID?.trim();
  const secret = process.env.AGRITECH_CDSE_CLIENT_SECRET?.trim();
  const matches = new Map<string, CatalogProvenance>();
  const result = (fallback: Exclude<CatalogProvenance['status'], 'matched'>) => ({ matches, fallback });
  if (!clientId && !secret) return result('not_configured');
  if (!clientId || !secret) return result('unavailable');
  const products = new Map<string, string>();
  const times: number[] = [];
  for (const candidate of candidates) {
    const product = canonicalProduct(candidate.properties['s2:product_uri']);
    const time = Date.parse(candidate.properties.datetime);
    if (product && Number.isFinite(time)) { products.set(product, candidate.id); times.push(time); }
  }
  if (!times.length) return result('unmatched');
  const day = 86400000;
  const interval = new Date(Math.min(...times) - day).toISOString() + '/' + new Date(Math.max(...times) + day).toISOString();
  const signal = AbortSignal.any([caller, AbortSignal.timeout(10000)]);
  try {
    let next: number | undefined;
    for (let page = 0; page < 3; page++) {
      const data = await catalogRequest(clientId, secret, JSON.stringify({ collections: [collection], intersects: polygon,
        datetime: interval, limit: 100, ...(next !== undefined && { next }) }), signal);
      if (!Array.isArray(data.features)) throw Error('CDSE_CATALOG_UNAVAILABLE');
      for (const item of data.features as CatalogItem[]) {
        if (item?.collection !== collection || typeof item.id !== 'string') continue;
        const idProduct = canonicalProduct(item.id), assetProduct = canonicalProduct(item.assets?.data?.href);
        if (idProduct && assetProduct && idProduct !== assetProduct) continue;
        const product = idProduct ?? assetProduct;
        const candidateId = product && products.get(product);
        if (candidateId && product) matches.set(candidateId, { status: 'matched', provider: 'Copernicus Data Space Ecosystem',
          collection, product, catalogItem: item.id });
      }
      if (matches.size === products.size || !Number.isSafeInteger(data.context?.next) || data.context.next < 0 || data.context.next === next) break;
      next = data.context.next;
    }
    return result('unmatched');
  } catch {
    caller.throwIfAborted();
    return result('unavailable');
  }
}

export async function checkCdseCatalog(footprint: { type: string; coordinates: number[][][] }, date: string) {
  const clientId = process.env.AGRITECH_CDSE_CLIENT_ID?.trim();
  const secret = process.env.AGRITECH_CDSE_CLIENT_SECRET?.trim();
  if (!clientId || !secret) return { status: 'degraded', message: 'Copernicus catalogue credentials are unavailable' };
  try {
    const data = await catalogRequest(clientId, secret, JSON.stringify({ collections: [collection], intersects: footprint, datetime: date + "T00:00:00Z/" + date + "T23:59:59Z", limit: 1 }), AbortSignal.timeout(10000));
    if (!data.features?.some((item: CatalogItem) => item.collection === collection && typeof item.id === 'string')) throw Error();
    return { status: 'success', message: 'The authenticated Copernicus catalogue returned a Sentinel-2 acquisition' };
  } catch {
    return { status: 'error', message: 'The authenticated Copernicus catalogue could not return an acquisition' };
  }
}
