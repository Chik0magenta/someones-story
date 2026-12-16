/**
 * 가상 주소 체계. 실제 인터넷에는 절대 연결하지 않습니다.
 *   {search 도메인}                 검색 홈
 *   {search 도메인}/search?q=...    검색 결과
 *   {sns 도메인}/@handle            SNS 프로필
 *   {blog 도메인}/handle            블로그 홈
 *   {도메인}{문서 path}              문서
 */
import type { Website } from '../types/scenario';
import type { Scenario, WebRecord } from './scenario';
import { normalizePath } from './scenario';

export type Page =
  | { kind: 'searchHome'; url: string; site: Website }
  | { kind: 'searchResults'; url: string; site: Website; query: string }
  | { kind: 'record'; url: string; record: WebRecord }
  | { kind: 'siteHome'; url: string; site: Website }
  | { kind: 'notFound'; url: string };

/** 주소 표시줄 입력을 비교 가능한 형태로 */
export function normalizeUrl(input: string): string {
  let s = input.trim();
  s = s.replace(/^[a-z]+:\/\//i, '');
  s = s.replace(/^www\./i, '');
  const slash = s.indexOf('/');
  const q = s.indexOf('?');
  const cut = slash === -1 ? q : q === -1 ? slash : Math.min(slash, q);
  const domain = (cut === -1 ? s : s.slice(0, cut)).toLowerCase();
  let rest = cut === -1 ? '' : s.slice(cut);
  if (rest.startsWith('?')) rest = '/' + rest;
  const [path, query] = splitOnce(rest, '?');
  let decodedPath = path;
  try {
    decodedPath = decodeURIComponent(path);
  } catch {
    /* 그대로 둠 */
  }
  const np = normalizePath(decodedPath);
  return domain + np + (query !== undefined ? '?' + query : '');
}

function splitOnce(s: string, sep: string): [string, string | undefined] {
  const i = s.indexOf(sep);
  return i === -1 ? [s, undefined] : [s.slice(0, i), s.slice(i + 1)];
}

/** 입력이 주소처럼 보이는지 (아니면 검색어로 취급) */
export function looksLikeUrl(input: string): boolean {
  const s = input.trim();
  if (!s || /\s/.test(s)) return false;
  if (/^[a-z]+:\/\//i.test(s)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(s);
}

export function searchUrl(scenario: Scenario, query: string): string {
  return `${scenario.homeSite.domain}/search?q=${encodeURIComponent(query.trim())}`;
}

export function homeUrl(scenario: Scenario): string {
  return scenario.homeSite.domain;
}

export function displayUrl(url: string): string {
  const [base, query] = splitOnce(url, '?');
  if (query === undefined) return 'https://' + base;
  const params = new URLSearchParams(query);
  const parts: string[] = [];
  params.forEach((v, k) => parts.push(`${k}=${v}`));
  return `https://${base}?${parts.join('&')}`;
}

export function resolveUrl(scenario: Scenario, rawUrl: string): Page {
  const url = normalizeUrl(rawUrl);
  const [beforeQuery, query] = splitOnce(url, '?');
  const slash = beforeQuery.indexOf('/');
  const domain = slash === -1 ? beforeQuery : beforeQuery.slice(0, slash);
  const path = slash === -1 ? '' : beforeQuery.slice(slash);
  const site = scenario.sitesByDomain.get(domain);
  if (!site) return { kind: 'notFound', url };

  if (site.kind === 'search') {
    if (path === '') return { kind: 'searchHome', url: domain, site };
    if (path === '/search') {
      const q = new URLSearchParams(query ?? '').get('q') ?? '';
      if (!q.trim()) return { kind: 'searchHome', url: domain, site };
      return { kind: 'searchResults', url: `${domain}/search?q=${encodeURIComponent(q)}`, site, query: q };
    }
    return { kind: 'notFound', url };
  }

  const direct = scenario.recordsByUrl.get(domain + path);
  if (direct) return { kind: 'record', url: direct.url, record: direct };

  if (path === '') {
    if (site.homeDocId) {
      const home = scenario.records.get(site.homeDocId);
      if (home) return { kind: 'record', url: home.url, record: home };
    }
    return { kind: 'siteHome', url: domain, site };
  }
  return { kind: 'notFound', url };
}

/** 링크 대상(문서 ID 또는 주소)을 주소로 바꿉니다 */
export function urlForTarget(scenario: Scenario, target: string): string {
  const rec = scenario.records.get(target);
  if (rec) return rec.url;
  return normalizeUrl(target);
}

export function profileUrl(scenario: Scenario, handle: string): string | undefined {
  for (const { account } of scenario.accounts.values()) {
    if (account.handle === handle) {
      const site = scenario.sites.get(account.siteId);
      if (site?.kind === 'sns') return `${site.domain}/@${handle}`;
      if (site?.kind === 'blog') return `${site.domain}/${handle}`;
    }
  }
  return undefined;
}
