import type { APIRoute } from 'astro';
import {
  getDefinitionLayer2,
  getGroupStatus,
  groupsData,
  STATUS_LABELS,
  siteConfig,
} from '../lib/data';

export const prerender = true;

export const GET: APIRoute = () => {
  const scopeLine = getDefinitionLayer2();

  const groupLines = groupsData.groups
    .map((g) => {
      const st = STATUS_LABELS[getGroupStatus(g)];
      return `- ${g.command} (${st} · ${g.milestones.join(', ')}): ${g.tagline}`;
    })
    .join('\n');

  // M0-Lean minimal llms.txt: ONLY lists routes that actually exist (02-seo-geo §7 — zero 404 links)
  const content = `# ${siteConfig.name}

> ${siteConfig.definitionLayer1}

Phạm vi hiện tại (${siteConfig.stage}, cập nhật ${siteConfig.lastUpdated}): ${scopeLine}

## Các trang hiện có (M0-Lean)
- [Trang chủ](${siteConfig.url}/): tổng quan cổng kiểm chứng an toàn CI, trạng thái 5 nhóm công cụ & Hub, câu hỏi thường gặp
- [Lộ trình M0–M9](${siteConfig.url}/lo-trinh): thứ tự xây dựng theo phụ thuộc, Contract Gate và Checkpoint C1 Hai Trục
- [Mô hình an toàn, Quyền riêng tư & Về dự án](${siteConfig.url}/bao-mat): ký số cosign, redact, không cần credential prod, quyền riêng tư không cookie và người duy trì ${siteConfig.maintainer.name}

## Tầm nhìn 5 nhóm công cụ & Hub (trạng thái sinh từ groups.yaml + releases.json)
${groupLines}
- ${groupsData.hub.command} (${STATUS_LABELS[groupsData.hub.status]} · M9): ${groupsData.hub.tagline} (License Hub O2 chưa quyết định)

## Liên kết chính thức
- [Mã nguồn GitHub](${siteConfig.github.coreRepoUrl})
- [Thảo luận & bình chọn nhóm tiếp theo](${siteConfig.github.discussionsUrl})
- [Chính sách bảo mật (security.txt)](${siteConfig.url}/.well-known/security.txt)
- [Giấy phép Apache-2.0](${siteConfig.licenseUrl})
`;

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
