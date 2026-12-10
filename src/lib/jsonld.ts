import { faqData, releasesData, siteConfig } from './data';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface JsonLdOptions {
  pagePath: string;
  pageTitle: string;
  pageDescription: string;
  includeSourceCode?: boolean;
  includeFaq?: boolean;
  includeMaintainer?: boolean;
  breadcrumbs?: BreadcrumbItem[];
}

export function buildJsonLdGraph(options: JsonLdOptions): Record<string, unknown> {
  const baseUrl = siteConfig.url;
  const pageUrl = options.pagePath === '/' ? baseUrl : `${baseUrl}${options.pagePath}`;

  const org: Record<string, unknown> = {
    '@type': 'Organization',
    '@id': `${baseUrl}/#org`,
    name: siteConfig.name,
    url: baseUrl,
    logo: `${baseUrl}/logo-512.png`,
    description: siteConfig.definitionLayer1,
  };

  if (siteConfig.organizationSameAs.length > 0) {
    org.sameAs = siteConfig.organizationSameAs;
  }

  const website: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    url: baseUrl,
    name: siteConfig.name,
    inLanguage: ['vi'],
    publisher: { '@id': `${baseUrl}/#org` },
  };

  const webPage: Record<string, unknown> = {
    '@type': 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: options.pageTitle,
    description: options.pageDescription,
    inLanguage: 'vi',
    isPartOf: { '@id': `${baseUrl}/#website` },
    dateModified: siteConfig.lastUpdated,
  };

  const graph: Array<Record<string, unknown>> = [org, website, webPage];

  if (options.includeSourceCode) {
    const sourceCode: Record<string, unknown> = {
      '@type': 'SoftwareSourceCode',
      '@id': `${baseUrl}/#source`,
      name: siteConfig.name,
      description: siteConfig.definitionLayer1,
      codeRepository: siteConfig.github.coreRepoUrl,
      license: siteConfig.licenseUrl,
      programmingLanguage: 'Go',
      author: { '@id': `${baseUrl}/#org` },
    };
    // Only link targetProduct when a real release exists (M1+ SoftwareApplication rule, 02 §4)
    if (releasesData.latest) {
      sourceCode.targetProduct = { '@id': `${baseUrl}/#software` };
    }
    graph.push(sourceCode);
  }

  if (options.includeFaq) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${pageUrl}#faq`,
      mainEntity: faqData.items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  if (options.includeMaintainer) {
    const person: Record<string, unknown> = {
      '@type': 'Person',
      '@id': `${baseUrl}/#maintainer`,
      name: siteConfig.maintainer.name,
      url: `${baseUrl}${siteConfig.maintainer.profileAnchor}`,
      worksFor: { '@id': `${baseUrl}/#org` },
    };
    if (siteConfig.maintainer.sameAs.length > 0) {
      person.sameAs = siteConfig.maintainer.sameAs;
    }
    graph.push(person);
  }

  if (options.breadcrumbs && options.breadcrumbs.length > 0) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${pageUrl}#breadcrumb`,
      itemListElement: options.breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: crumb.path === '/' ? baseUrl : `${baseUrl}${crumb.path}`,
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
