import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import yaml from 'js-yaml';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const DATA = path.join(ROOT, 'src/data');

const errors = [];
const ok = (msg) => console.log(`  [OK] ${msg}`);
const fail = (msg) => {
  errors.push(msg);
  console.error(`  [FAIL] ${msg}`);
};

const gzipBytes = (buf) => zlib.gzipSync(buf).length;

console.log('Running nilgate M0-Lean verification...\n');

// 1. Required files
const requiredFiles = [
  'index.html',
  'lo-trinh.html',
  'bao-mat.html',
  '404.html',
  'robots.txt',
  'sitemap-index.xml',
  'llms.txt',
  '.well-known/security.txt',
  '_headers',
  'favicon.svg',
  'logo-512.png',
  'og-default.png',
];

for (const rel of requiredFiles) {
  const full = path.join(DIST, rel);
  if (fs.existsSync(full)) {
    ok(`Exists: dist/${rel}`);
  } else {
    fail(`Missing required output file: dist/${rel}`);
  }
}

// 2. F-33 capability consistency vs releases.json
const groupsYaml = yaml.load(fs.readFileSync(path.join(DATA, 'groups.yaml'), 'utf8'));
const releasesJson = JSON.parse(fs.readFileSync(path.join(DATA, 'releases.json'), 'utf8'));
const releasedVersions = new Set((releasesJson.releases || []).map((r) => r.version));

const allCaps = [
  ...(groupsYaml.core?.capabilities || []),
  ...(groupsYaml.groups || []).flatMap((g) => g.capabilities || []),
];

for (const cap of allCaps) {
  if (cap.status === 'available') {
    if (!cap.introducedInRelease || !releasedVersions.has(cap.introducedInRelease)) {
      fail(`F-33 violation: capability "${cap.id}" marked available without matching release in releases.json`);
    }
  }
}
ok(`F-33 check passed (${allCaps.length} capabilities verified against ${releasedVersions.size} releases)`);

// 3. robots.txt & _headers checks
const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
if (robots.includes('/_preview/')) {
  fail('robots.txt must not contain /_preview/ (RFC 9309 rule)');
} else if (!robots.includes('Sitemap: https://nilgate.ap.vn/sitemap-index.xml')) {
  fail('robots.txt missing canonical sitemap declaration');
} else {
  ok('robots.txt RFC 9309 clean');
}

const headers = fs.readFileSync(path.join(DIST, '_headers'), 'utf8');
if (headers.includes('https://nilgate.pages.dev/*') && headers.includes('X-Robots-Tag: noindex')) {
  ok('_headers blocks indexing on https://nilgate.pages.dev/*');
} else {
  fail('_headers missing X-Robots-Tag: noindex for https://nilgate.pages.dev/*');
}

// 4. Placeholder & link hygiene across machine-readable files
const placeholderPattern = /<(chốt|fanpage|org|koolmaster-handle|handle|cong-cu|slug|muc)[^>]*>/i;
for (const rel of ['index.html', 'lo-trinh.html', 'bao-mat.html', '404.html', 'llms.txt', '.well-known/security.txt']) {
  const text = fs.readFileSync(path.join(DIST, rel), 'utf8');
  if (placeholderPattern.test(text)) {
    fail(`Placeholder string detected in dist/${rel}`);
  }
}
ok('Zero placeholder strings in built outputs');

const llmsTxt = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
if (llmsTxt.includes('/md/')) {
  fail('M0-Lean llms.txt must not reference /md/* routes (M1+ only)');
} else {
  ok('llms.txt only references live M0-Lean routes');
}

// 5. HTML, SEO, CSP & JSON-LD checks per page
const pageChecks = [
  { file: 'index.html', indexable: true, expectedTypes: ['Organization', 'WebSite', 'WebPage', 'SoftwareSourceCode', 'FAQPage'] },
  { file: 'lo-trinh.html', indexable: true, expectedTypes: ['Organization', 'WebSite', 'WebPage', 'BreadcrumbList'] },
  { file: 'bao-mat.html', indexable: true, expectedTypes: ['Organization', 'WebSite', 'WebPage', 'Person', 'BreadcrumbList'] },
  { file: '404.html', indexable: false, expectedTypes: [] },
];

for (const cfg of pageChecks) {
  const html = fs.readFileSync(path.join(DIST, cfg.file), 'utf8');

  // H1 count
  const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
  if (h1Count !== 1) fail(`${cfg.file}: expected exactly 1 <h1>, found ${h1Count}`);

  // Title length <= 60
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  if (!titleMatch) {
    fail(`${cfg.file}: missing <title>`);
  } else if (titleMatch[1].length > 60) {
    fail(`${cfg.file}: <title> length ${titleMatch[1].length} exceeds 60 chars`);
  }

  // Meta description 120-155
  const descMatch = html.match(/<meta name="description" content="([^"]+)"/i);
  if (!descMatch) {
    fail(`${cfg.file}: missing meta description`);
  } else if (descMatch[1].length < 120 || descMatch[1].length > 155) {
    fail(`${cfg.file}: meta description length ${descMatch[1].length} outside 120-155 chars`);
  }

  // Astro 6 CSP meta tag
  if (!/<meta[^>]+http-equiv="content-security-policy"/i.test(html)) {
    fail(`${cfg.file}: missing Astro 6 security.csp <meta> tag`);
  }

  // Canonical vs noindex
  if (cfg.indexable) {
    if (!/<link rel="canonical" href="https:\/\/nilgate\.ap\.vn/i.test(html)) {
      fail(`${cfg.file}: missing absolute canonical URL`);
    }
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if (!ldMatch) {
      fail(`${cfg.file}: missing JSON-LD script`);
    } else {
      try {
        const parsed = JSON.parse(ldMatch[1]);
        const types = (parsed['@graph'] || []).map((n) => n['@type']);
        for (const t of cfg.expectedTypes) {
          if (!types.includes(t)) fail(`${cfg.file}: JSON-LD missing expected @type "${t}"`);
        }
        if (!releasesJson.latest && types.includes('SoftwareApplication')) {
          fail(`${cfg.file}: must not emit SoftwareApplication before first release`);
        }
      } catch (e) {
        fail(`${cfg.file}: invalid JSON-LD (${e.message})`);
      }
    }
  } else {
    if (!/<meta name="robots" content="noindex/i.test(html)) {
      fail(`${cfg.file}: 404 page must include noindex`);
    }
  }
  ok(`SEO, CSP & JSON-LD verified for ${cfg.file}`);
}

// 6. Sitemap excludes 404
const sitemapFiles = fs.readdirSync(DIST).filter((f) => f.startsWith('sitemap') && f.endsWith('.xml'));
for (const sf of sitemapFiles) {
  const xml = fs.readFileSync(path.join(DIST, sf), 'utf8');
  if (xml.includes('/404')) fail(`Sitemap ${sf} must not include /404`);
}
ok(`Sitemap verified (${sitemapFiles.join(', ')})`);

// 7. Performance budgets (§7.2: HTML <= 50 KB, CSS <= 25 KB, JS <= 30 KB gzip)
const indexHtmlGz = gzipBytes(fs.readFileSync(path.join(DIST, 'index.html')));
if (indexHtmlGz > 50 * 1024) {
  fail(`index.html gzip size ${(indexHtmlGz / 1024).toFixed(1)} KB exceeds 50 KB budget`);
} else {
  ok(`Homepage HTML gzip: ${(indexHtmlGz / 1024).toFixed(1)} KB (budget ≤ 50 KB)`);
}

const astroDir = path.join(DIST, '_astro');
if (fs.existsSync(astroDir)) {
  const assets = fs.readdirSync(astroDir);
  const cssGz = assets
    .filter((f) => f.endsWith('.css'))
    .reduce((sum, f) => sum + gzipBytes(fs.readFileSync(path.join(astroDir, f))), 0);
  const jsGz = assets
    .filter((f) => f.endsWith('.js'))
    .reduce((sum, f) => sum + gzipBytes(fs.readFileSync(path.join(astroDir, f))), 0);

  if (cssGz > 25 * 1024) fail(`CSS gzip ${(cssGz / 1024).toFixed(1)} KB exceeds 25 KB budget`);
  else ok(`Total CSS gzip: ${(cssGz / 1024).toFixed(1)} KB (budget ≤ 25 KB)`);

  if (jsGz > 30 * 1024) fail(`JS gzip ${(jsGz / 1024).toFixed(1)} KB exceeds 30 KB budget`);
  else ok(`Total JS gzip: ${(jsGz / 1024).toFixed(1)} KB (budget ≤ 30 KB)`);
}

console.log('');
if (errors.length > 0) {
  console.error(`Verification FAILED with ${errors.length} error(s).`);
  process.exit(1);
}
console.log('All M0-Lean verification checks PASSED.');
