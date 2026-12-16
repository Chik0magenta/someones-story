/**
 * 시나리오 데이터 검증기.
 * - 참조 무결성 (ID, 링크, 에셋, 빈칸)
 * - 모든 퍼즐의 해결 가능성 (근거 기록 도달 가능 여부, 정답이 근거 안에 실제로 있는지)
 * - 반전 노출 금지어 (엔딩 이전 콘텐츠)
 * 테스트(tests/scenario.test.ts)와 개발 서버 콘솔에서 사용합니다.
 */
import { extractLinks, extractMentions, parseTemplate, templateSlots } from './richText';
import type { Scenario, WebRecord } from './scenario';
import { postsBy, profileRecordId, blogRecordId } from './scenario';
import { checkAnswer, normalizeAnswer } from './validation';

export interface CheckReport {
  errors: string[];
  warnings: string[];
}

/** 엔딩 이전에 등장하면 안 되는 표현 (요구사항 4.2) */
export const SPOILER_TERMS = ['개인정보 수집', '개인정보수집', '신상', '피싱', '해킹', '공격 대상', '공격대상', '피해자', '정보 탈취', '탈취'];

export function checkScenario(scenario: Scenario): CheckReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const src = scenario.source;
  const err = (m: string) => errors.push(m);

  const dupCheck = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) err(`${label} ID 중복: ${id}`);
      seen.add(id);
    }
  };
  dupCheck('문서', src.documents.documents.map((d) => d.id));
  dupCheck('인물', src.characters.characters.map((c) => c.id));
  dupCheck('사이트', src.websites.sites.map((s) => s.id));
  dupCheck('이미지', src.assets.images.map((a) => a.id));
  dupCheck('챕터', src.diary.chapters.map((c) => c.id));
  dupCheck('빈칸', src.diary.chapters.flatMap((c) => c.blanks.map((b) => b.id)));
  dupCheck('주소', [...scenario.records.values()].map((r) => r.url));

  const asset = (id: string | undefined, where: string) => {
    if (id && !scenario.assets.has(id)) err(`${where}: 이미지 '${id}'가 assets.json에 없습니다.`);
  };
  const handleExists = (h: string) => [...scenario.accounts.values()].some((a) => a.account.handle === h);

  // 인물·계정
  for (const c of src.characters.characters) {
    for (const a of c.accounts ?? []) {
      if (!scenario.sites.has(a.siteId)) err(`인물 ${c.id}: 계정 사이트 '${a.siteId}' 없음`);
      asset(a.avatar, `인물 ${c.id} 아바타`);
      for (const f of a.following ?? []) if (!handleExists(f)) err(`인물 ${c.id}: 팔로우 대상 @${f} 없음`);
    }
  }
  for (const a of src.assets.images) {
    for (const cid of a.characterIds) if (!scenario.characters.has(cid)) err(`이미지 ${a.id}: 인물 '${cid}' 없음`);
    if (a.puzzleRelevant && a.visualClues.length === 0) err(`이미지 ${a.id}: 퍼즐 관련 이미지에 visualClues가 없습니다.`);
  }

  // 사이트
  for (const s of src.websites.sites) {
    if (s.homeDocId && !scenario.records.has(s.homeDocId)) err(`사이트 ${s.id}: homeDocId '${s.homeDocId}' 없음`);
    for (const n of s.nav ?? []) if (!scenario.records.has(n.docId)) err(`사이트 ${s.id}: 메뉴 '${n.label}' 대상 '${n.docId}' 없음`);
    for (const h of s.featuredAccounts ?? []) if (!handleExists(h)) err(`사이트 ${s.id}: 추천 계정 @${h} 없음`);
  }

  // 문서
  for (const d of src.documents.documents) {
    const where = `문서 ${d.id}`;
    const site = scenario.sites.get(d.siteId);
    if (!site) err(`${where}: 사이트 '${d.siteId}' 없음`);
    const author = scenario.characters.get(d.authorId);
    if (!author) err(`${where}: 작성자 '${d.authorId}' 없음`);
    else if (!author.category) err(`${where}: 작성자 '${d.authorId}'에 category가 없습니다.`);
    if (site && (site.kind === 'blog' || site.kind === 'sns') && author && !author.accounts?.some((a) => a.siteId === d.siteId)) {
      err(`${where}: 작성자 '${d.authorId}'에게 ${site.name} 계정이 없습니다.`);
    }
    if (site?.kind === 'search') err(`${where}: 검색 사이트에는 문서를 둘 수 없습니다.`);
    if (!d.publishedAt && !d.updatedAt) warnings.push(`${where}: 날짜가 없습니다.`);
    for (const img of d.images ?? []) asset(img.assetId, where);
    for (const p of d.body) {
      for (const l of extractLinks(p)) if (!scenario.records.has(l)) err(`${where}: 링크 대상 '${l}' 없음`);
      for (const m of extractMentions(p)) if (!handleExists(m)) err(`${where}: 언급된 계정 @${m} 없음`);
    }
    for (const c of d.comments ?? []) {
      if (c.authorId && !scenario.characters.has(c.authorId)) err(`${where}: 댓글 작성자 '${c.authorId}' 없음`);
      if (!c.authorId && !c.name) err(`${where}: 댓글에 authorId나 name이 필요합니다.`);
    }
    for (const date of [d.publishedAt, d.updatedAt]) {
      if (date && date > src.ending.presentDate) err(`${where}: 날짜 ${date}가 이야기 현재(${src.ending.presentDate})보다 미래입니다.`);
    }
  }

  // 다이어리
  for (const ch of src.diary.chapters) {
    asset(ch.illustration, `챕터 ${ch.id}`);
    const slots = ch.paragraphs.flatMap(templateSlots);
    for (const b of ch.blanks) {
      const n = slots.filter((s) => s === b.id).length;
      if (n !== 1) err(`챕터 ${ch.id}: 빈칸 '${b.id}'가 문단에 ${n}번 등장합니다 (정확히 1번이어야 함).`);
      if (b.answers.length === 0) err(`빈칸 ${b.id}: 허용 정답이 없습니다.`);
      if (b.evidence.length === 0) err(`빈칸 ${b.id}: 근거 기록(evidence)이 없습니다.`);
      if (b.hints.length === 0) warnings.push(`빈칸 ${b.id}: 힌트가 없습니다.`);
      for (const e of b.evidence) if (!scenario.records.has(e)) err(`빈칸 ${b.id}: 근거 기록 '${e}' 없음`);
      if (checkAnswer(b, b.display).status !== 'correct') err(`빈칸 ${b.id}: 표시값 '${b.display}'가 정답으로 인정되지 않습니다.`);
      for (const a of b.answers) if (checkAnswer(b, a).status !== 'correct') err(`빈칸 ${b.id}: 허용 정답 '${a}'가 인정되지 않습니다.`);
      for (const nm of b.nearMisses ?? []) {
        for (const a of nm.answers) if (checkAnswer(b, a).status === 'correct') err(`빈칸 ${b.id}: 근접 오답 '${a}'가 정답으로 처리됩니다.`);
      }
      if (b.type === 'date' && !b.date) err(`빈칸 ${b.id}: date 형식 빈칸에는 date(YYYY-MM-DD)가 필요합니다.`);
    }
    for (const s of slots) if (!ch.blanks.some((b) => b.id === s)) err(`챕터 ${ch.id}: 문단의 {{${s}}}에 해당하는 빈칸이 없습니다.`);
  }

  // 대화
  for (const [k, id] of Object.entries(src.dialogue.guide.portraits)) asset(id, `안내자 표정 ${k}`);
  asset(src.dialogue.title.background, '타이틀 배경');
  asset(src.dialogue.introBackground, '도입부 배경');
  const allLines = [
    ...src.dialogue.intro,
    ...src.dialogue.tutorial,
    ...Object.values(src.dialogue.events).flat(),
    ...src.dialogue.queryTips.flatMap((q) => q.lines),
    ...src.diary.chapters.flatMap((c) => c.completeLines ?? []),
    src.ending.celebration.guideLine,
  ];
  for (const l of allLines) {
    if (l.speaker && l.speaker !== 'guide' && l.speaker !== 'narration' && !scenario.characters.has(l.speaker)) {
      err(`대사 화자 '${l.speaker}'가 없습니다: ${l.text.slice(0, 20)}`);
    }
    if (l.expression && !src.dialogue.guide.portraits[l.expression]) err(`안내자 표정 '${l.expression}'이 없습니다.`);
  }

  // 엔딩
  const m = src.ending.messenger;
  asset(m.sender.avatar, '메신저 발신자');
  asset(m.recipient.avatar, '메신저 수신자');
  asset(src.ending.campaign.background, '캠페인 배경');
  if (m.sender.avatarSourceDocId && !scenario.records.has(m.sender.avatarSourceDocId)) err(`메신저: avatarSourceDocId '${m.sender.avatarSourceDocId}' 없음`);
  for (const line of m.script) {
    for (const seg of parseTemplate(line.text)) {
      if (seg.type === 'slot' && !scenario.blanks.has(seg.id)) err(`메신저 대본: {{${seg.id}}}에 해당하는 빈칸이 없습니다.`);
    }
  }

  // 해결 가능성
  const reachable = reachableRecords(scenario);
  for (const b of scenario.blanks.values()) {
    const ev = b.evidence.map((id) => scenario.records.get(id)).filter((r): r is WebRecord => !!r);
    const reach = ev.filter((r) => reachable.has(r.id));
    if (reach.length === 0) err(`빈칸 ${b.id}: 근거 기록 중 검색·링크로 도달할 수 있는 것이 없습니다.`);
    if (b.type === 'text') {
      const want = normalizeAnswer(b.display);
      const containing = reach.filter((r) => normalizeAnswer(recordFullText(scenario, r)).includes(want));
      if (containing.length === 0) err(`빈칸 ${b.id}: 도달 가능한 근거 기록 어디에도 '${b.display}'가 나오지 않습니다.`);
    } else {
      if (!reach.some((r) => r.date)) err(`빈칸 ${b.id}: 날짜 퍼즐의 근거 기록에 작성일이 없습니다.`);
    }
  }

  // 반전 노출 금지어
  const preEnding: [string, string][] = [];
  for (const d of src.documents.documents) {
    preEnding.push([`문서 ${d.id}`, [d.title, d.byline ?? '', ...d.body, ...(d.comments ?? []).map((c) => c.text), ...(d.images ?? []).map((i) => i.caption ?? '')].join(' ')]);
  }
  for (const c of src.characters.characters) for (const a of c.accounts ?? []) preEnding.push([`계정 @${a.handle}`, [a.displayName, a.bio ?? '', a.blogTitle ?? ''].join(' ')]);
  for (const s of src.websites.sites) preEnding.push([`사이트 ${s.id}`, [s.name, s.tagline ?? '', ...(s.suggestions ?? []), s.footer ?? ''].join(' ')]);
  preEnding.push(['다이어리', JSON.stringify(src.diary)]);
  preEnding.push(['대화', JSON.stringify(src.dialogue)]);
  preEnding.push(['축하 장면', JSON.stringify(src.ending.celebration)]);
  for (const img of src.assets.images.filter((a) => !a.id.startsWith('IMG-END'))) {
    preEnding.push([`이미지 ${img.id}`, [img.description, ...img.visualClues].join(' ')]);
  }
  for (const [where, text] of preEnding) {
    for (const term of SPOILER_TERMS) if (text.includes(term)) err(`${where}: 엔딩 이전 콘텐츠에 금지어 '${term}'가 있습니다.`);
  }

  return { errors, warnings };
}

/** 문서 전체 텍스트 (제목·본문·태그·바이라인·사진 속 단서·계정 소개) */
export function recordFullText(scenario: Scenario, r: WebRecord): string {
  const parts = [r.text.title, r.text.body, r.text.tags, r.text.keywords, r.text.author];
  for (const img of r.doc?.images ?? []) {
    const spec = scenario.assets.get(img.assetId);
    if (spec) parts.push(...spec.visualClues);
  }
  return parts.join(' ');
}

/** 검색(색인된 기록) 또는 링크로 도달할 수 있는 기록 */
export function reachableRecords(scenario: Scenario): Set<string> {
  const edges = new Map<string, Set<string>>();
  const link = (a: string, b: string | undefined) => {
    if (!b || !scenario.records.has(b)) return;
    if (!edges.has(a)) edges.set(a, new Set());
    edges.get(a)!.add(b);
  };
  const accountPage = (siteId: string, handle: string) => {
    const site = scenario.sites.get(siteId);
    if (site?.kind === 'sns') return profileRecordId(siteId, handle);
    if (site?.kind === 'blog') return blogRecordId(siteId, handle);
    return undefined;
  };
  const pageOfHandle = (handle: string) => {
    for (const { account } of scenario.accounts.values()) if (account.handle === handle) return accountPage(account.siteId, handle);
    return undefined;
  };

  for (const r of scenario.records.values()) {
    const site = scenario.sites.get(r.siteId);
    if (r.doc) {
      for (const p of r.doc.body) {
        for (const l of extractLinks(p)) link(r.id, l);
        for (const m of extractMentions(p)) link(r.id, pageOfHandle(m));
      }
      const acc = scenario.characters.get(r.authorId)?.accounts?.find((a) => a.siteId === r.siteId);
      if (acc) link(r.id, accountPage(r.siteId, acc.handle));
      for (const c of r.doc.comments ?? []) {
        const ca = c.authorId ? scenario.characters.get(c.authorId)?.accounts?.find((a) => a.siteId === r.siteId) : undefined;
        if (ca) link(r.id, accountPage(r.siteId, ca.handle));
      }
      // 블로그 글 하단의 '이 블로그의 다른 글'
      if (site?.kind === 'blog') for (const p of postsBy(scenario, r.siteId, r.authorId)) link(r.id, p.id);
    }
    if (r.kind === 'profile' || r.kind === 'blogHome') {
      for (const p of postsBy(scenario, r.siteId, r.authorId)) link(r.id, p.id);
      for (const f of r.account?.following ?? []) link(r.id, pageOfHandle(f));
    }
    if (site?.kind === 'institution') {
      for (const n of site.nav ?? []) link(r.id, n.docId);
      link(r.id, site.homeDocId);
    }
  }

  const start: string[] = [];
  for (const r of scenario.records.values()) if (r.indexed) start.push(r.id);
  for (const s of scenario.sites.values()) {
    if (s.homeDocId) start.push(s.homeDocId);
    for (const h of s.featuredAccounts ?? []) {
      const p = pageOfHandle(h);
      if (p) start.push(p);
    }
  }
  const seen = new Set<string>(start);
  const queue = [...start];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const nxt of edges.get(cur) ?? []) {
      if (!seen.has(nxt)) {
        seen.add(nxt);
        queue.push(nxt);
      }
    }
  }
  return seen;
}
