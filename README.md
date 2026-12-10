# nilgate.ap.vn (`nilgate/main`)

Website chính thức của hệ sinh thái mã nguồn mở **nilgate** (Apache-2.0) — phiên bản **M0-Lean** (4 route tĩnh trên Cloudflare Pages).

## Phạm vi M0-Lean

- **4 route tĩnh** (`trailingSlash: 'never'`): `/`, `/lo-trinh`, `/bao-mat` (gồm `#mo-hinh-an-toan`, `#quyen-rieng-tu`, `#gioi-thieu`), và `404`.
- **Tệp máy đọc:** `/robots.txt`, `/sitemap-index.xml`, `/llms.txt`, `/.well-known/security.txt`, `/_headers`.
- **Nguồn dữ liệu duy nhất (`src/data/`):** `site.yaml`, `groups.yaml`, `milestones.yaml`, `faq.yaml`, `releases.json`.
- **Ngăn xếp:** Astro 6 (static + `security.csp` gốc tự sinh hash), Tailwind CSS v4, `@fontsource` tự host (`Chakra Petch`, `Be Vietnam Pro`, `JetBrains Mono`).

## Phát triển cục bộ

```bash
pnpm install
pnpm dev
```

## Kiểm tra & Build

```bash
pnpm check    # astro check (TypeScript)
pnpm build    # build tĩnh ra dist/
pnpm verify   # kiểm tra F-33, JSON-LD, SEO, CSP, robots.txt, _headers, ngân sách gzip
pnpm preview  # xem thử bản build tĩnh (có CSP thực)
```

## Triển khai Cloudflare Pages

- **Build command:** `pnpm build`
- **Build output directory:** `dist`
- **Biến môi trường tùy chọn:**
  - `PUBLIC_CF_ANALYTICS_TOKEN` — token Cloudflare Web Analytics (không cookie, 0-server). Khi chưa đặt biến này, thẻ beacon sẽ tự ẩn.
- Quy tắc `public/_headers` tự gắn `X-Robots-Tag: noindex` cho `https://nilgate.pages.dev/*` để tránh trùng lặp chỉ mục với tên miền chính `https://nilgate.ap.vn`.
