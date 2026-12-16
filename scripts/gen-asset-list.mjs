// docs/ASSET_LIST.md 를 src/data/assets.json + src/data/audio.json 으로부터 생성합니다.
// 사용법: npm run docs:assets
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = JSON.parse(readFileSync(join(root, 'src/data/assets.json'), 'utf8'));
const audio = JSON.parse(readFileSync(join(root, 'src/data/audio.json'), 'utf8'));

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const ratio = (w, h) => {
  const g = gcd(w, h);
  const r = `${w / g}:${h / g}`;
  const known = { '16:9': '16:9', '4:3': '4:3', '3:2': '3:2', '1:1': '1:1', '4:5': '4:5', '3:4': '3:4', '2:3': '2:3', '8:3': '8:3' };
  if (known[r]) return r;
  return `${(w / h).toFixed(3)}:1 (≈${r})`;
};

const groups = [
  ['배경', (a) => a.id.startsWith('IMG-BG')],
  ['캐릭터 (안내자)', (a) => a.id.startsWith('IMG-CHAR')],
  ['프로필 사진', (a) => a.id.startsWith('IMG-PROFILE')],
  ['게시물 사진 (게임 속 웹사이트)', (a) => /^IMG-(BLOG|MOMENT|KINDER|CLUB|POST)/.test(a.id)],
  ['다이어리 삽화', (a) => a.id.startsWith('IMG-DIARY')],
  ['엔딩', (a) => a.id.startsWith('IMG-END')],
];

const lines = [];
const p = (s = '') => lines.push(s);

p('# ASSET_LIST — 이미지·음원 제작 목록');
p();
p('> 이 문서는 `npm run docs:assets`로 `src/data/assets.json`과 `src/data/audio.json`에서 자동 생성됩니다. 내용을 고칠 때는 JSON을 수정한 뒤 다시 생성하세요.');
p();
p('## 0. 공통 규칙');
p();
p('- 파일은 표의 **경로**에 같은 파일명으로 넣으면 됩니다. 확장자는 자유입니다(이미지: `.webp` `.png` `.jpg` `.jpeg` `.avif` `.svg`, 음원: `.mp3` `.ogg` `.m4a` `.wav` `.webm`).');
p('- 파일을 넣고 개발 서버를 다시 읽거나(자동 새로고침) 다시 빌드하면 플레이스홀더 대신 실제 이미지가 표시됩니다. 레이아웃 수정은 필요 없습니다.');
p('- **종횡비를 반드시 지켜 주세요.** 화면은 이 비율로 자리를 잡아 둡니다. 해상도는 권장값이며 같은 비율이면 더 커도 됩니다.');
p('- 모든 인물·기관·장소는 허구입니다. 실존 인물의 얼굴, 실존 기관의 로고·간판을 사용하지 마세요.');
p('- "퍼즐 단서"가 있는 이미지는 해당 요소가 **분명히 읽히도록** 그려야 합니다. 반대로 단서 목록에 없는 정답 정보(예: 그림책 제목)는 이미지에 넣지 마세요.');
p('- 2024년 이후 하람의 사진에는 얼굴이 나오지 않습니다(본인이 얼굴 사진을 올리지 않는 인물이라는 설정).');
p();
p('### 스타일 가이드');
p();
for (const [k, v] of Object.entries(assets.styleGuide)) p(`- **${k}**: ${v}`);
p();
p('## 1. 인물 외형 설정 (여러 이미지에 걸친 일관성)');
p();
for (const c of assets.characterSheets) {
  p(`### ${c.name}`);
  p();
  p(c.consistency);
  if (c.ages) {
    p();
    for (const [age, desc] of Object.entries(c.ages)) p(`- **${age}** — ${desc}`);
  }
  const used = assets.images.filter((a) => a.characterIds.includes(c.characterId)).map((a) => `\`${a.id}\``);
  if (used.length) {
    p();
    p(`등장 이미지: ${used.join(', ')}`);
  }
  p();
}

p('## 2. 이미지 목록');
p();
p(`총 ${assets.images.length}장 · 퍼즐 관련 ${assets.images.filter((a) => a.puzzleRelevant).length}장`);
p();
for (const [title, test] of groups) {
  const list = assets.images.filter(test);
  if (!list.length) continue;
  p(`### ${title}`);
  p();
  p('| ID | 크기 / 비율 | 내용 | 퍼즐 |');
  p('|---|---|---|---|');
  for (const a of list) {
    p(`| \`${a.id}\` | ${a.width}×${a.height} / ${ratio(a.width, a.height)} | ${a.description} | ${a.puzzleRelevant ? '●' : ''} |`);
  }
  p();
  for (const a of list) {
    p(`#### ${a.id}`);
    p();
    p(`- **경로**: \`public/${a.path}\``);
    p(`- **권장 해상도 / 종횡비**: ${a.width} × ${a.height} px / ${ratio(a.width, a.height)}`);
    p(`- **장면**: ${a.description}`);
    p(`- **스타일**: ${a.style}`);
    if (a.characterIds.length) p(`- **등장**: ${a.characterIds.join(', ')}${a.age ? ` (나이: ${a.age})` : ''}`);
    if (a.usage) p(`- **사용 위치**: ${a.usage}`);
    if (a.visualClues.length) {
      p(`- **반드시 보여야 하는 요소${a.puzzleRelevant ? ' (퍼즐 단서)' : ''}**:`);
      for (const v of a.visualClues) p(`  - ${v}`);
    }
    p(`- **상태**: ${a.status}`);
    p();
  }
}

p('## 3. 음악 및 효과음');
p();
p('음원이 없을 때: BGM은 합성 임시 음악(오르골풍)으로, 효과음은 Web Audio 합성음으로 대체됩니다. 실제 파일을 넣으면 자동으로 파일이 우선합니다.');
p();
p('| ID | 종류 | 경로 | 루프 | 설명 | 사용 위치 |');
p('|---|---|---|---|---|---|');
for (const t of audio.tracks) {
  p(`| \`${t.id}\` | ${t.kind} | \`public/${t.path}\` | ${t.loop ? '예' : ''} | ${t.description} | ${t.usage ?? ''} |`);
}
p();
p('### 연출 요구사항');
p();
p('- **전반부 BGM**은 타이틀에서 첫 클릭 이후 페이드인되어, 다이어리를 제출하는 순간 **끊기듯 멈춥니다**(0.15초 이내). 곡의 마지막 마디가 아니어도 괜찮도록 루프 구간을 만들어 주세요.');
p('- 제출 후에는 **짧은 정적**(약 2초)이 흐릅니다. 메신저 장면에는 음악을 넣지 않고, 필요하면 `amb_room`만 아주 작게 깔립니다.');
p('- 메신저의 **타이핑/전송/수신음은 일반 메신저와 똑같이 평범해야** 합니다. 불길한 가공, 저음 강조, 글리치 효과를 넣지 마세요. 평범함과 상황의 대비가 핵심입니다.');
p('- 오답 효과음은 "틀렸다"가 아니라 "음, 다시 볼까?"의 느낌이어야 합니다.');
p('- 모든 효과음은 피크 -3 dBFS 이하, 앞뒤 무음 최소화. BGM은 -16 LUFS 내외.');
p();

writeFileSync(join(root, 'docs/ASSET_LIST.md'), lines.join('\n'), 'utf8');
console.log(`docs/ASSET_LIST.md 생성 완료 (이미지 ${assets.images.length}, 음원 ${audio.tracks.length})`);
