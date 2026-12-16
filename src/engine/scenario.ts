/**
 * 시나리오 원본(JSON)을 게임이 쓰기 좋은 형태로 묶습니다.
 * 시나리오에 특화된 내용은 하나도 없어야 합니다. 사이트 종류(search/blog/sns/institution)만 압니다.
 */
import type {
  Account,
  Blank,
  Chapter,
  Character,
  ImageAssetSpec,
  PublisherCategory,
  ScenarioDocument,
  ScenarioSource,
  Website,
} from '../types/scenario';
import { stripRichText } from './richText';

export type RecordKind = 'document' | 'profile' | 'blogHome';

/** 브라우저로 열 수 있는 모든 '기록'(문서 + 자동 생성 페이지) */
export interface WebRecord {
  id: string;
  kind: RecordKind;
  siteId: string;
  authorId: string;
  title: string;
  /** 프로토콜 없는 정규화 주소. 예: daylog.example/sunshine/post/1 */
  url: string;
  date?: string;
  indexed: boolean;
  doc?: ScenarioDocument;
  account?: Account;
  /** 검색용 평문 필드 */
  text: { title: string; body: string; tags: string; keywords: string; author: string; site: string };
}

export interface Scenario {
  source: ScenarioSource;
  id: string;
  protagonist: Character;
  characters: Map<string, Character>;
  sites: Map<string, Website>;
  sitesByDomain: Map<string, Website>;
  homeSite: Website;
  records: Map<string, WebRecord>;
  recordsByUrl: Map<string, WebRecord>;
  /** `${siteId}:${handle}` → { account, character } */
  accounts: Map<string, { account: Account; character: Character }>;
  chapters: Chapter[];
  blanks: Map<string, Blank>;
  chapterOfBlank: Map<string, Chapter>;
  assets: Map<string, ImageAssetSpec>;
}

export const profileRecordId = (siteId: string, handle: string) => `profile:${siteId}:${handle}`;
export const blogRecordId = (siteId: string, handle: string) => `blog:${siteId}:${handle}`;

export function normalizePath(path: string): string {
  if (!path || path === '/') return '';
  return path.startsWith('/') ? path.replace(/\/+$/, '') : '/' + path.replace(/\/+$/, '');
}

export function accountFor(scenario: Scenario, siteId: string, characterId: string): Account | undefined {
  return scenario.characters.get(characterId)?.accounts?.find((a) => a.siteId === siteId);
}

/** 문서·댓글에 표시할 작성자 이름 (그 사이트의 계정 이름 → 다른 계정 이름 → 실명 순) */
export function displayNameFor(scenario: Scenario, characterId: string, siteId?: string): string {
  const ch = scenario.characters.get(characterId);
  if (!ch) return characterId;
  const onSite = siteId ? ch.accounts?.find((a) => a.siteId === siteId) : undefined;
  return onSite?.displayName ?? ch.accounts?.[0]?.displayName ?? ch.name;
}

export function categoryOf(scenario: Scenario, characterId: string): PublisherCategory {
  return scenario.characters.get(characterId)?.category ?? 'other';
}

export function buildScenario(source: ScenarioSource): Scenario {
  const characters = new Map(source.characters.characters.map((c) => [c.id, c]));
  const sites = new Map(source.websites.sites.map((s) => [s.id, s]));
  const sitesByDomain = new Map(source.websites.sites.map((s) => [s.domain.toLowerCase(), s]));
  const assets = new Map(source.assets.images.map((a) => [a.id, a]));

  const protagonist = characters.get(source.characters.protagonistId);
  if (!protagonist) throw new Error(`protagonistId '${source.characters.protagonistId}' 인물이 없습니다.`);
  const homeSite = sites.get(source.websites.homeSiteId);
  if (!homeSite) throw new Error(`homeSiteId '${source.websites.homeSiteId}' 사이트가 없습니다.`);

  const accounts = new Map<string, { account: Account; character: Character }>();
  for (const c of characters.values()) {
    for (const a of c.accounts ?? []) accounts.set(`${a.siteId}:${a.handle}`, { account: a, character: c });
  }

  const records = new Map<string, WebRecord>();
  const recordsByUrl = new Map<string, WebRecord>();
  const add = (r: WebRecord) => {
    records.set(r.id, r);
    recordsByUrl.set(r.url, r);
  };

  for (const doc of source.documents.documents) {
    const site = sites.get(doc.siteId);
    const domain = site?.domain.toLowerCase() ?? doc.siteId;
    const author = characters.get(doc.authorId);
    const account = author?.accounts?.find((a) => a.siteId === doc.siteId);
    add({
      id: doc.id,
      kind: 'document',
      siteId: doc.siteId,
      authorId: doc.authorId,
      title: doc.title,
      url: domain + normalizePath(doc.path),
      date: doc.publishedAt ?? doc.updatedAt,
      indexed: doc.indexed !== false,
      doc,
      text: {
        title: doc.title,
        body: [...doc.body.map(stripRichText), ...(doc.images ?? []).map((i) => i.caption ?? '')].join(' '),
        tags: (doc.tags ?? []).join(' '),
        keywords: (doc.keywords ?? []).join(' '),
        author: [doc.byline, account?.displayName, account?.blogTitle, account ? '@' + account.handle : '', author?.kind === 'organization' ? author.name : '']
          .filter(Boolean)
          .join(' '),
        site: site?.name ?? '',
      },
    });
  }

  // 계정 페이지 자동 생성 (SNS 프로필 / 블로그 홈)
  for (const { account, character } of accounts.values()) {
    const site = sites.get(account.siteId);
    if (!site) continue;
    const domain = site.domain.toLowerCase();
    if (site.kind === 'sns') {
      add({
        id: profileRecordId(site.id, account.handle),
        kind: 'profile',
        siteId: site.id,
        authorId: character.id,
        title: `${account.displayName} (@${account.handle})`,
        url: `${domain}/@${account.handle}`,
        indexed: true,
        account,
        text: { title: account.displayName, body: account.bio ?? '', tags: '', keywords: '', author: `@${account.handle}`, site: site.name },
      });
    } else if (site.kind === 'blog') {
      add({
        id: blogRecordId(site.id, account.handle),
        kind: 'blogHome',
        siteId: site.id,
        authorId: character.id,
        title: account.blogTitle ?? account.displayName,
        url: `${domain}/${account.handle}`,
        indexed: true,
        account,
        text: {
          title: account.blogTitle ?? account.displayName,
          body: account.bio ?? '',
          tags: '',
          keywords: '',
          author: account.displayName,
          site: site.name,
        },
      });
    }
  }

  const chapters = source.diary.chapters;
  const blanks = new Map<string, Blank>();
  const chapterOfBlank = new Map<string, Chapter>();
  for (const ch of chapters) {
    for (const b of ch.blanks) {
      blanks.set(b.id, b);
      chapterOfBlank.set(b.id, ch);
    }
  }

  return {
    source,
    id: source.id,
    protagonist,
    characters,
    sites,
    sitesByDomain,
    homeSite,
    records,
    recordsByUrl,
    accounts,
    chapters,
    blanks,
    chapterOfBlank,
    assets,
  };
}

/** 특정 작성자가 특정 사이트에 올린 글(최신순) */
export function postsBy(scenario: Scenario, siteId: string, authorId: string): WebRecord[] {
  return [...scenario.records.values()]
    .filter((r) => r.kind === 'document' && r.siteId === siteId && r.authorId === authorId && r.doc?.type === 'post')
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

/** 블랭크 표시값 맵 (엔딩 템플릿 치환용) */
export function blankDisplayValues(scenario: Scenario): Record<string, string> {
  const out: Record<string, string> = {};
  for (const b of scenario.blanks.values()) out[b.id] = b.display;
  return out;
}
