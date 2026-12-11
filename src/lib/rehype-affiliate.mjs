// Marks affiliate links rel="sponsored nofollow noopener" (FTC + Google guidance; WAG Hub 362 gotcha f).
// A link is affiliate when its URL carries a tracking param, or its host is in src/data/affiliates.json.
import fs from 'node:fs';

const PARAMS = ['fp_ref', 'ref', 'via', 'aff', 'affiliate', 'partner', 'irclickid', 'utm_source=receptionistmatch'];
const registry = JSON.parse(fs.readFileSync(new URL('../data/affiliates.json', import.meta.url), 'utf8'));
const HOSTS = new Set(registry.vendors.filter(v => v.status === 'approved').map(v => v.host));
// BF58 2026-12-11: approved vendors with a "param" get our tracking code added to every link to their
// main host (the writer copies plain pricing URLs; two posts linked GoHighLevel with no fp_ref).
const PARAM_BY_HOST = new Map(registry.vendors.filter(v => v.status === 'approved' && v.param).map(v => [v.host, v.param]));

export function withTracking(href) {
  let u;
  try { u = new URL(href); } catch { return href; }
  const param = PARAM_BY_HOST.get(u.hostname.replace(/^www\./, ''));
  if (!param) return href;
  const [k, val] = param.split('=');
  if (u.searchParams.has(k)) return href;
  u.searchParams.set(k, val);
  return u.toString();
}

export function isAffiliate(href) {
  let u;
  try { u = new URL(href); } catch { return false; }
  if (u.hostname.endsWith('receptionistmatch.com')) return false;
  if (HOSTS.has(u.hostname.replace(/^www\./, ''))) return true;
  const q = u.search.toLowerCase();
  return PARAMS.some(p => q.includes(p.includes('=') ? p : `${p}=`));
}

export default function rehypeAffiliate() {
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'a' && typeof node.properties?.href === 'string') {
      const href = withTracking(node.properties.href);
      node.properties.href = href;
      if (isAffiliate(href)) {
        node.properties.rel = ['sponsored', 'nofollow', 'noopener'];
        node.properties.dataAffiliate = 'true';
      } else if (/^https?:/.test(href) && !href.includes('receptionistmatch.com')) {
        node.properties.rel = ['noopener'];
      }
    }
    (node.children || []).forEach(walk);
  };
  return (tree) => walk(tree);
}
