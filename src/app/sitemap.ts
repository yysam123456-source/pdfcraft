/**
 * Sitemap Generation
 * Generates sitemap.xml for all pages across all locales
 * 
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap
 */

import { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';
import { locales, type Locale } from '@/lib/i18n/config';
import { getAllTools } from '@/config/tools';
import { TOOL_CATEGORIES } from '@/types/tool';

// Required for static export
export const dynamic = 'force-static';

/**
 * Priority values for different page types
 */
const PRIORITY = {
  home: 1.0,
  tools: 0.9,
  categoryPage: 0.85,
  toolPage: 0.8,
  static: 0.6,
} as const;

/**
 * Change frequency for different page types
 */
const CHANGE_FREQUENCY = {
  home: 'daily',
  tools: 'weekly',
  categoryPage: 'weekly',
  toolPage: 'weekly',
  static: 'monthly',
} as const;

/**
 * Static pages that exist for all locales
 */
const STATIC_PAGES = [
  { path: '', priority: PRIORITY.home, changeFrequency: CHANGE_FREQUENCY.home },
  { path: '/tools', priority: PRIORITY.tools, changeFrequency: CHANGE_FREQUENCY.tools },
  { path: '/about', priority: PRIORITY.static, changeFrequency: CHANGE_FREQUENCY.static },
  { path: '/faq', priority: PRIORITY.static, changeFrequency: CHANGE_FREQUENCY.static },
  { path: '/privacy', priority: PRIORITY.static, changeFrequency: CHANGE_FREQUENCY.static },
  { path: '/contact', priority: PRIORITY.static, changeFrequency: CHANGE_FREQUENCY.static },
];

/**
 * 规范 URL 拼接：next.config.js 里 trailingSlash: true，站点对外规范形式一律以 /
 * 结尾。2026-12-21 实测此前 sitemap 输出的 2044 条 URL **全部** 308 跳转（例如
 * /en/tools/merge-pdf -> /en/tools/merge-pdf/），GSC 因此报「网页会自动重定向」
 * 与「Google 选择的规范网页与用户指定的不同」。此处统一补尾斜杠。
 */
function canonicalUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.url}${clean.endsWith("/") ? clean : `${clean}/`}`;
}

/**
 * 2026-12-21：hreflang 语言组。实测本站在 HTML head 与 sitemap 里**都没有任何**
 * hreflang 信号（head 里 0 条、sitemap 里 0 条 xhtml:link），而站点有 14 个语种、
 * 2044 个 URL 且每一页都是同一工具/同一模板 —— Google 无法判断这些是「同一页面的
 * 多语言版本」还是「重复网页」，直接对应 GSC 的「备用网页（有适当的规范标记）」
 * 与「重复网页，Google 选择的规范网页与用户指定的不同」。
 * sitemap 内输出 xhtml:link 是 Google 官方支持的语言组声明方式，改一处覆盖全站。
 */
function alternateLanguages(basePath: string): Record<string, string> {
  const langs: Record<string, string> = {};
  for (const locale of locales) {
    langs[locale] = canonicalUrl(`/${locale}${basePath}`);
  }
  langs['x-default'] = canonicalUrl(`/en${basePath}`);
  return langs;
}

/**
 * Generate the complete sitemap
 *
 * 结构：外层遍历「页面路径」，内层遍历「语种」。这样同一个页面的 14 个语种版本
 * 共享同一份 alternates.languages 语言组（hreflang），Google 才能把它们识别为
 * 一组多语言页面，而不是 14 个互相竞争的重复页。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const allEntries: MetadataRoute.Sitemap = [];

  type BasePath = {
    path: string;
    priority: number;
    changeFrequency: string;
  };

  const basePaths: BasePath[] = [
    ...STATIC_PAGES.map((page) => ({
      path: page.path,
      priority: page.priority,
      changeFrequency: page.changeFrequency,
    })),
    ...getAllTools().map((tool) => ({
      path: `/tools/${tool.slug}`,
      priority: PRIORITY.toolPage,
      changeFrequency: CHANGE_FREQUENCY.toolPage,
    })),
    ...TOOL_CATEGORIES.map((category) => ({
      path: `/tools/category/${category}`,
      priority: PRIORITY.categoryPage,
      changeFrequency: CHANGE_FREQUENCY.categoryPage,
    })),
  ];

  for (const basePath of basePaths) {
    const languages = alternateLanguages(basePath.path);
    for (const locale of locales) {
      allEntries.push({
        url: canonicalUrl(`/${locale}${basePath.path}`),
        lastModified,
        changeFrequency: basePath.changeFrequency as 'daily' | 'weekly' | 'monthly',
        priority: basePath.priority,
        alternates: { languages },
      });
    }
  }

  return allEntries;
}

/**
 * Get total number of URLs in sitemap
 * Useful for testing and validation
 */
export function getSitemapUrlCount(): number {
  const tools = getAllTools();
  const staticPagesCount = STATIC_PAGES.length;
  const toolPagesCount = tools.length;
  const categoryPagesCount = TOOL_CATEGORIES.length;
  const localesCount = locales.length;

  return (staticPagesCount + toolPagesCount + categoryPagesCount) * localesCount;
}
