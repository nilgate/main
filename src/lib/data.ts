import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export type CapabilityStatus = 'available' | 'beta' | 'in_progress' | 'planned';

export interface SiteConfig {
  name: string;
  domain: string;
  url: string;
  pagesDevHost: string;
  locale: string;
  ogLocale: string;
  license: string;
  licenseUrl: string;
  lastUpdated: string;
  stage: string;
  definitionLayer1: string;
  supportingPoints: Array<{ title: string; detail: string }>;
  github: {
    orgUrl: string;
    coreRepoUrl: string;
    siteRepoUrl: string;
    discussionsUrl: string;
    releasesUrl: string;
    securityPolicyUrl: string;
    codeOfConductUrl: string;
    contributingUrl: string;
    issues: {
      proposeRule: string;
      falsePositive: string;
      bugReport: string;
    };
  };
  maintainer: {
    name: string;
    profileAnchor: string;
    sameAs: string[];
  };
  organizationSameAs: string[];
  analytics: {
    provider: string;
    cookieFree: boolean;
  };
}

export interface Capability {
  id: string;
  name?: string;
  ideaId: string;
  milestone: string;
  status: CapabilityStatus;
  introducedInRelease: string | null;
}

export interface ToolGroup {
  id: string;
  command: string;
  code: string;
  logo: string;
  accentDark: string;
  accentLight: string;
  accentName: string;
  spearhead: boolean;
  tagline: string;
  summary: string;
  milestones: string[];
  ideaIds: string[];
  examples: string[];
  voteUrl: string;
  capabilities: Capability[];
}

export interface HubConfig {
  id: string;
  command: string;
  code: string;
  logo: string;
  accentDark: string;
  accentLight: string;
  accentName: string;
  tagline: string;
  summary: string;
  milestones: string[];
  status: CapabilityStatus;
  voteUrl: string;
}

export interface GroupsData {
  core: {
    id: string;
    name: string;
    ideaIds: string[];
    capabilities: Capability[];
  };
  groups: ToolGroup[];
  hub: HubConfig;
}

export interface Milestone {
  id: string;
  name: string;
  release: string;
  status: CapabilityStatus;
  groups: string[];
  ideaIds: string[];
  dependsOn: string[];
  contractGate: string;
  summary: string;
  launchChannel: string;
}

export interface MilestonesData {
  checkpointNote: string;
  milestones: Milestone[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqData {
  items: FaqItem[];
}

export interface ReleaseEntry {
  version: string;
  date: string;
  url: string;
  summary?: string;
}

export interface ReleasesData {
  latest: string | null;
  updatedAt: string;
  releases: ReleaseEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'src/data');

function readYaml<T>(filename: string): T {
  const raw = fs.readFileSync(path.join(DATA_DIR, filename), 'utf8');
  return yaml.load(raw) as T;
}

function readJson<T>(filename: string): T {
  const raw = fs.readFileSync(path.join(DATA_DIR, filename), 'utf8');
  return JSON.parse(raw) as T;
}

export const siteConfig: SiteConfig = readYaml<SiteConfig>('site.yaml');
export const groupsData: GroupsData = readYaml<GroupsData>('groups.yaml');
export const milestonesData: MilestonesData = readYaml<MilestonesData>('milestones.yaml');
export const faqData: FaqData = readYaml<FaqData>('faq.yaml');
export const releasesData: ReleasesData = readJson<ReleasesData>('releases.json');

export const STATUS_LABELS: Record<CapabilityStatus, string> = {
  available: 'Dùng được',
  beta: 'Beta',
  in_progress: 'Đang làm',
  planned: 'Dự kiến',
};

/**
 * Derive group-level status strictly from its capabilities[] (F-33 compliant).
 */
export function getGroupStatus(group: ToolGroup): CapabilityStatus {
  const statuses = group.capabilities.map((c) => c.status);
  if (statuses.includes('available')) return 'available';
  if (statuses.includes('beta')) return 'beta';
  if (statuses.includes('in_progress')) return 'in_progress';
  return 'planned';
}

/**
 * Generate Definition Layer 2 dynamically from groups.yaml + releases.json (01 §1.4).
 * Never claims present-tense support for capabilities in "planned" state.
 */
export function getDefinitionLayer2(): string {
  const releasedVersions = new Set(releasesData.releases.map((r) => r.version));
  const availableGroups = groupsData.groups.filter((g) =>
    g.capabilities.some(
      (c) =>
        c.status === 'available' &&
        c.introducedInRelease !== null &&
        releasedVersions.has(c.introducedInRelease)
    )
  );

  if (availableGroups.length > 0) {
    const names = availableGroups.map((g) => g.command).join(', ');
    return `Phạm vi hiện đang dùng được: ${names} (bản mới nhất ${releasesData.latest}).`;
  }

  const inProgressGroups = groupsData.groups.filter(
    (g) => getGroupStatus(g) === 'in_progress'
  );
  if (inProgressGroups.length > 0) {
    const names = inProgressGroups.map((g) => g.command).join(', ');
    return `Mũi nhọn đầu tiên đang xây dựng là ${names} cho migration PostgreSQL/Drizzle (hiện ở giai đoạn M0-Lean, chưa phát hành chính thức).`;
  }

  return 'Dự án đang trong giai đoạn chuẩn bị hạ tầng M0-Lean và chưa phát hành chính thức.';
}

export function formatDateVi(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}
