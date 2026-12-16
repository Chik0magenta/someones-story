import { describe, expect, it } from 'vitest';
import { scenario } from '../src/data';
import { buildSearchIndex, search, tokenizeQuery } from '../src/engine/search';
import { looksLikeUrl, normalizeUrl, resolveUrl, searchUrl } from '../src/engine/urls';

const index = buildSearchIndex(scenario);
const ids = (q: string) => search(index, q).map((h) => h.record.id);

describe('검색', () => {
  it('전체 이름으로는 전시 관련 기록만 나온다 (가족은 이름을 줄여 부름)', () => {
    expect(ids('윤하람').sort()).toEqual(['club-exhibition', 'review-exhibition']);
  });

  it('짧은 이름으로는 많은 기록과 무관한 결과(노이즈)가 함께 나온다', () => {
    const r = ids('하람');
    expect(r.length).toBeGreaterThanOrEqual(10);
    expect(r).toContain('noise-cafe');
    expect(r).toContain('profile:moment:haram.draws');
  });

  it('띄어쓰기가 달라도 찾는다', () => {
    expect(ids('해바라기 유치원')).toContain('kinder-recital');
    expect(ids('해바라기유치원')).toContain('kinder-recital');
  });

  it('여러 단어는 모두 포함한 기록만 (AND)', () => {
    const r = ids('발표회 별님반');
    expect(r).toContain('blog-recital');
    expect(r).not.toContain('noise-cafe');
  });

  it('#태그·@아이디 기호는 무시한다', () => {
    expect(tokenizeQuery('#발표회 @haram.draws')).toEqual(['발표회', 'haram.draws']);
    expect(ids('#발표회')).toContain('blog-recital');
  });

  it('사진 속에만 있는 글씨는 검색되지 않는다 (사진을 직접 읽어야 함)', () => {
    // blog-recital 사진의 현수막에는 '꿈나무 발표회'가 있지만 본문에는 없다
    expect(ids('꿈나무')).not.toContain('blog-recital');
    expect(ids('꿈나무')).toContain('kinder-recital');
  });

  it('indexed:false 기록은 검색되지 않는다', () => {
    expect(ids('추억 앨범')).not.toContain('kinder-album');
  });

  it('빈 검색어는 결과가 없다', () => {
    expect(search(index, '   ')).toEqual([]);
  });

  it('검색 결과 스니펫에 일치 부분 표시가 있다', () => {
    const hit = search(index, '몽실이')[0];
    expect(hit.snippet.some((p) => p.match)).toBe(true);
  });
});

describe('가상 주소', () => {
  it('주소를 정규화한다', () => {
    expect(normalizeUrl('https://www.Daylog.example/sunshine/post/1/')).toBe('daylog.example/sunshine/post/1');
    expect(looksLikeUrl('moment.example/@haram.draws')).toBe(true);
    expect(looksLikeUrl('윤하람')).toBe(false);
    expect(looksLikeUrl('하람 유치원')).toBe(false);
  });

  it('문서·프로필·검색·없는 주소를 구분한다', () => {
    const doc = resolveUrl(scenario, 'daylog.example/sunshine/post/487');
    expect(doc.kind === 'record' && doc.record.id).toBe('blog-recital');
    const prof = resolveUrl(scenario, 'https://moment.example/@haram.draws');
    expect(prof.kind === 'record' && prof.record.kind).toBe('profile');
    const s = resolveUrl(scenario, searchUrl(scenario, '몽실이'));
    expect(s.kind === 'searchResults' && s.query).toBe('몽실이');
    expect(resolveUrl(scenario, 'daylog.example/nope').kind).toBe('notFound');
    expect(resolveUrl(scenario, 'real-site.com').kind).toBe('notFound');
  });

  it('기관 사이트 루트는 홈 문서로 연결된다', () => {
    const p = resolveUrl(scenario, 'haebaragi-kinder.example');
    expect(p.kind === 'record' && p.record.id).toBe('kinder-home');
  });
});
