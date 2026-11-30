// 당근 포트폴리오 사본만 고치는 작은 플러그인. 지금 글자가 예상한 문장과 같을 때만 바꾸고, 손으로 고친 곳은 건너뜁니다.
const DARK={r:0.06666667014360428,g:0.0941176488995552,b:0.15294118225574493};
const OR={r:0x25/255,g:0x63/255,b:0xEB/255}; // #2563EB
const P=(style)=>({family:'Pretendard',style});
async function loadNodeFonts(n){ if(n.characters.length===0){ if(n.fontName!==figma.mixed) await figma.loadFontAsync(n.fontName); return;} for(const s of n.getStyledTextSegments(['fontName'])) await figma.loadFontAsync(s.fontName); }
function parse(md){ let out='',ranges=[]; const re=/(\*\*|==)(.+?)\1/g; let last=0,m; while((m=re.exec(md))){ out+=md.slice(last,m.index); const st=out.length; out+=m[2]; ranges.push({st,en:out.length,kind:m[1]}); last=re.lastIndex;} out+=md.slice(last); return {out,ranges}; }
const GRAY = { r: 0.2784, g: 0.3333, b: 0.4118 }; // #475569
const NAVY = { r: 0.0588, g: 0.0902, b: 0.1647 }; // #0f172a
// keep the node's regular (non-bold) style as base, then bold / blue-bold the marked parts
async function richKeep(n, md) {
  await loadNodeFonts(n); const segs = n.getStyledTextSegments(['fontName', 'fills']);
  const seg = segs.find(s => s.fontName.style !== 'Bold') || segs[0];
  await figma.loadFontAsync(P('Bold'));
  const { out, ranges } = parse(md); n.characters = out;
  n.setRangeFontName(0, out.length, seg.fontName); n.setRangeFills(0, out.length, seg.fills);
  for (const r of ranges) { n.setRangeFontName(r.st, r.en, P('Bold')); n.setRangeFills(r.st, r.en, [{ type: 'SOLID', color: r.kind === '==' ? OR : NAVY }]); }
}
const BR = { r1: "daangn_resume_01", text: { r: 0xB9 / 255, g: 0x39 / 255, b: 0x01 / 255 }, mark: { r: 0xFF / 255, g: 0xD5 / 255, b: 0xC0 / 255 }, line: { r: 0xFF / 255, g: 0x66 / 255, b: 0x00 / 255 } };
const near = (c, h) => Math.abs(c.r - h.r) < 0.01 && Math.abs(c.g - h.g) < 0.01 && Math.abs(c.b - h.b) < 0.01;
const isAccent = c => near(c, OR) || near(c, BR.text);
const solidAccent = fills => Array.isArray(fills) && fills.some(f => f.type === 'SOLID' && isAccent(f.color));
function markRange(t, a, b, fs) {
  t.setRangeTextDecorationColor(a, b, { value: { type: 'SOLID', color: BR.mark } });
  t.setRangeTextDecorationThickness(a, b, { unit: 'PIXELS', value: Math.round(fs * 0.4) });
  t.setRangeTextDecorationOffset(a, b, { unit: 'PIXELS', value: -Math.round(fs * 0.26) });
  t.setRangeTextDecorationSkipInk(a, b, false);
}
// orange underlines left by earlier runs -> the same highlighter
async function linesToMarks(root) {
  let n = 0;
  for (const t of root.findAll(x => x.type === 'TEXT')) {
    const segs = t.getStyledTextSegments(['textDecoration', 'textDecorationColor', 'hyperlink', 'fontSize'])
      .filter(s => s.textDecoration === 'UNDERLINE' && !s.hyperlink && s.textDecorationColor && s.textDecorationColor.value && s.textDecorationColor.value.color && near(s.textDecorationColor.value.color, BR.line));
    if (!segs.length) continue;
    await loadNodeFonts(t);
    for (const s of segs) { markRange(t, s.start, s.end, s.fontSize); n++; }
  }
  return n;
}
// accent text -> navy; accent text that is not a link also gets a yellow highlighter behind it
async function brandText(t) {
  const segs = t.getStyledTextSegments(['fills', 'hyperlink', 'fontSize']).filter(s => solidAccent(s.fills));
  if (!segs.length) return 0;
  for (const s of segs) t.setRangeFills(s.start, s.end, [{ type: 'SOLID', color: BR.text }]);   // color needs no font
  // every accent gets the same highlighter (11-30 user: the thin orange underline strains the eyes)
  const marks = segs.filter(s => !s.hyperlink && s.characters.trim());
  if (!marks.length) return segs.length;
  await loadNodeFonts(t);   // decoration needs the node's fonts
  for (const s of marks) {
    t.setRangeTextDecoration(s.start, s.end, 'UNDERLINE');
    markRange(t, s.start, s.end, s.fontSize);
  }
  return segs.length;
}
// blue lines -> yellow (1-2px side lines become 3px so yellow is visible); blue icons -> navy
// export pages: frames cloned in page order, page 1 on top of the layer list
async function rebuildPdfPage(name, frames, gap) {
  let pg = figma.root.children.find(p => p.name === name); if (!pg) { pg = figma.createPage(); pg.name = name; }
  await pg.loadAsync(); for (const c of [...pg.children]) c.remove();
  for (const [i, f] of frames.slice().reverse().entries()) { const c = f.clone(); pg.appendChild(c); c.x = 0; c.y = (frames.length - 1 - i) * gap; if (f.name.startsWith(BR.r1.slice(0, -2))) c.name = f.name.slice(-2) + ' · ' + f.name; }
  return name;
}

// [노드 id, 지금 글자(정확히 같을 때만 바꿈), 새 문장]. **굵게(남색)**, ==강조(당근 주황)==
const FIX = [
  // 02 기술 선택: 처음·AI 도구 표현 빼기 (11-28 사용자 요청, aeed661 문장)
  ['273:1609',
    '백엔드가 처음이라 읽기 쉬운 코드가 가장 중요했습니다.\nSpring 생태계는 그대로 쓰면서, nullable 타입으로 null 여부가 드러나고\ndata class로 데이터 구조가 한눈에 보이는 Kotlin을 골랐습니다.',
    '백엔드를 시작하며 가장 중요하게 본 기준은 읽기 쉬운 코드였습니다.\nSpring 생태계는 그대로 쓰면서, ==nullable 타입으로 null 여부가 드러나고==\ndata class로 데이터 구조가 한눈에 보이는 Kotlin을 골랐습니다.'],
  ['273:1616',
    '채점이 실패할 때마다 EC2에 접속해 컨테이너 로그를 하나씩 열어야 했습니다.\nGateway가 요청마다 traceId를 붙이고, Go로 만든 Discord 봇이\ntraceId 하나로 여러 서비스의 CloudWatch 로그를 한 번에 조회합니다.\n처음 쓰는 Go는 Claude Code·Codex와 함께 만들었고,\n최근 성공한 CI 8번에서 봇 테스트는 13~46초에 끝났습니다.',
    '채점이 실패할 때마다 EC2에 접속해 컨테이너 로그를 하나씩 열어야 했습니다.\nGateway가 요청마다 traceId를 붙이고, Go로 만든 Discord 봇이\n==traceId 하나로 여러 서비스의 CloudWatch 로그==를 한 번에 조회합니다.\n봇은 Gateway와 다른 컨테이너라, 봇이 멈춰도 Gateway는 그대로입니다.\n최근 성공한 CI 8번에서 봇 테스트는 13~46초에 끝났습니다.'],

  // 04 서비스 간 이벤트: 3월 두 건은 QA, 운영(4월~)에서는 파싱 실패가 실패 큐에 쌓임 (11-29 사용자 답, WEB #40·#45)
  ['273:367',
    '두 번 어긋난 이벤트 형식을 \n한 기준으로 맞췄습니다.',
    '어긋난 메시지 형식을 \n**한 기준**으로 맞췄습니다.'],
  ['273:378', '메시지 형식이 달라 두 번 멈췄습니다', 'QA에서 형식 차이를 먼저 찾았습니다'],
  ['273:380',
    'Web은 테스트케이스 입력을 문자열 하나로, 채점 서버는 인자 목록으로\n알고 있었습니다. 회원 이벤트도 필드 이름이 달라 Web이 읽지 못했습니다.',
    'Web은 테스트케이스 입력을 **문자열 하나로**, 채점 서버는 **인자 목록으로**\n알고 있었습니다. 회원 이벤트도 필드 이름이 달랐습니다.\n필드 뜻과 값을 문서로 적고, 실제 메시지 모양 그대로 테스트를 남겼습니다.'],
  ['273:384', '형식을 문서로 맞추고 테스트로 남겼습니다', '운영에서는 파싱 실패가 쌓였습니다'],
  ['273:386',
    '필드마다 뜻과 값을 문서로 적고, 입력은 줄 단위 인자 목록으로 바꿨습니다.\n실제로 온 메시지 모양 그대로 테스트를 추가했습니다.',
    '4월 운영부터는 형식이 어긋난 메시지가 파싱에 실패해 실패 큐에 쌓였습니다.\nSNS가 감싼 메시지와 원래 JSON을 모두 읽게 하고,\n**저장에 실패한 메시지는 지우지 않고 다시 받게** 했습니다.'],

  // 07 운영 봇: 급한 표현 빼고, 운영 상황(1주일마다 과제)을 사실대로
  ['273:591', '마감 직전이 가장 급했습니다', '채점 오류는 주로 학생 제보로 알았습니다'],
  ['273:593',
    ['과제 마감 직전에 채점 대기가 길어지거나 타임아웃이 나면,\n어느 과제에서 무엇이 막혔는지 빨리 찾아야 했습니다.',
     '과제는 1주일마다 올라갑니다. 마감 직전에 채점 대기가 길어지거나\n타임아웃이 났다는 제보가 오면, 어느 과제의 어느 단계에서 막혔는지 찾기 어려웠습니다.'],
    // 11-30: 둘째 줄이 넘쳐 '다.'만 셋째 줄로 내려가 줄을 나눔
    '과제는 1주일마다 올라갑니다. 마감 직전에 채점 대기가 길어지거나\n타임아웃이 났다는 제보가 오면,\n**어느 과제의 어느 단계에서 막혔는지** 찾기 어려웠습니다.'],
  // 01 표지·03 A&I: 운영 기간과 사용자 수 (11-29 사용자 답: 2023년 시작·지금도 운영, 4월~이듬해 1월, 운영진 제외 11명)
  ['273:223', '과제·채점 플랫폼 · 2026 시즌 사용자 15명 · 서버 하나를 서비스 5개로', '과제·채점 플랫폼 · 2026 시즌 학생 11명 · 서버 하나를 서비스 5개로'],
  ['273:299',
    '2023년부터 운영하는 개발 교육 커뮤니티의 과제·채점 플랫폼입니다.\n운영진이 과제를 내면 학생이 코드를 제출하고 채점 결과를 받습니다.',
    '개발 교육 커뮤니티의 과제·채점 플랫폼으로, **2023년부터 운영** 중입니다.\n한 기수는 4월부터 이듬해 1월까지이고, **2026 시즌 학생은 11명**입니다.\n운영진이 과제를 내면 학생이 코드를 제출하고 채점 결과를 받습니다.'],
  // 01 표지: 테스트 서사를 '운영 중인 서비스를 바꿔도 같은 동작'으로 (나의당근: 레거시 점진 분리·운영 대응)
  ['273:211', '사용자의 신뢰를 얻는 가장 빠른 방법은 테스트라고 믿고, \n5개 프로젝트에 2,413개를 작성했습니다.',
    '운영 중인 서비스를 바꿔도 동작이 같다는 근거를 남기려고,\n5개 프로젝트에 테스트 2,413개를 작성했습니다.'],
];

// 이력서 파일(HgErN8…): A&I 사용자 수 줄을 포트폴리오와 같은 기준으로 (11-29 사용자 답: 운영진 제외 11명)
const R_OLD = '과제·채점 플랫폼을 2026 시즌 15명(저 제외), 2025 시즌 8명이 사용했습니다.';
const R_NEW = '과제·채점 플랫폼을 2026 시즌 15명(학생 11명), 2025 시즌 8명이 사용했습니다.';
async function fixResume() {
  const k1 = await figma.getNodeByIdAsync('507:19'), k2 = await figma.getNodeByIdAsync('507:144');
  const t = await figma.getNodeByIdAsync('507:279');
  let msg;
  if (t && t.characters === R_NEW) msg = '이미 반영';
  else if (t && t.characters === R_OLD) {
    await loadNodeFonts(t);
    const a = R_OLD.indexOf('2026 시즌 15명') + '2026 시즌 15명'.length;
    t.deleteCharacters(a, a + '(저 제외)'.length); t.insertCharacters(a, '(학생 11명)', 'BEFORE');
    msg = '사용자 수 줄 수정';
  } else msg = '사용자 수 줄을 손으로 고쳐 건너뜀';
  const page = k1.parent;
  await rebuildPdfPage('PDF · 당근 이력서', [k1, k2], 1223); await figma.setCurrentPageAsync(page);
  figma.closePlugin('완료(이력서): ' + msg + ' · PDF · 당근 이력서 갱신');
}

(async () => {
  try {
    const r1 = await figma.getNodeByIdAsync('507:19');
    if (r1 && r1.name === 'daangn_resume_01') return await fixResume();
    const page = figma.root.children.find(p => p.id === '144:2'); if (!page) throw new Error('이 파일은 대상이 아닙니다');
    await figma.setCurrentPageAsync(page);
    const sec = page.children.find(c => c.name === '당근 · 포트폴리오'); if (!sec) throw new Error('당근 · 포트폴리오 섹션이 없습니다');
    let changed = 0; const already = [], skipped = [];
    for (const [id, oldText, newMd] of FIX) {
      const t = await figma.getNodeByIdAsync(id);
      if (!t || t.type !== 'TEXT' || !sec.findOne(n => n.id === id)) { skipped.push(id); continue; }
      if (t.characters === parse(newMd).out) { already.push(id); continue; }
      if (![].concat(oldText).includes(t.characters)) { skipped.push(t.characters.split('\n')[0].slice(0, 16)); continue; }
      await richKeep(t, newMd); t.setRangeTextDecoration(0, t.characters.length, 'NONE'); await brandText(t); changed++;
    }
    const marked = await linesToMarks(sec);
    const ordered = sec.children.filter(f => /^Portfolio \d\d · /.test(f.name)).sort((x, y) => x.name.localeCompare(y.name));
    await rebuildPdfPage('PDF · 당근 포트폴리오', ordered, 1000); await figma.setCurrentPageAsync(page);
    figma.closePlugin('완료: ' + changed + '곳 수정' + (already.length ? ' · 이미 반영 ' + already.length : '') + (skipped.length ? ' · 손으로 고쳐 건너뜀: ' + skipped.join(', ') : '') + (marked ? ' · 주황 밑줄 ' + marked + '곳 형광펜으로' : '') + ' · PDF · 당근 포트폴리오 갱신');
  } catch (e) {
    figma.closePlugin('실패: ' + (e && e.message ? e.message : String(e)));
  }
})();
