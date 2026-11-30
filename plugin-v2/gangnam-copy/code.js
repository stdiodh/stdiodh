// 강남언니(힐링페이퍼 KOS 백엔드 인턴) 지원용 사본을 만드는 플러그인.
// 당근 사본(가장 최근에 사실관계를 고친 판)을 복제해 색만 강남언니 주황으로 바꾸고, 공고에 맞춰 몇 문장과 순서를 고칩니다.
// 원본·다른 회사 사본은 건드리지 않습니다. 다시 실행하면 사본을 새로 만들지 않고, 플러그인이 쓴 문장 그대로인 곳만 고칩니다.
const DRY = typeof GN_DRY !== 'undefined' && GN_DRY;   // use_figma 점검용: 아무것도 바꾸지 않고 찾은 것만 보고
const P = s => ({ family: 'Pretendard', style: s });
const rgb = h => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const near = (c, h) => c && Math.abs(c.r - h.r) < 0.01 && Math.abs(c.g - h.g) < 0.01 && Math.abs(c.b - h.b) < 0.01;
// 당근 사본 색 -> 강남언니 색. 메인 주황 #FF540F는 강남언니 채용 사이트 버튼 색, 글자용은 같은 색상을 흰 바탕 5.6:1까지 어둡게, 형광펜은 25% 연하게
const DG = { text: rgb('#B93901'), mark: rgb('#FFD5C0'), line: rgb('#FF6600') };
const GN = { text: rgb('#B83C0B'), mark: rgb('#FFD4C3'), line: rgb('#FF540F') };
const MAP = [[DG.text, GN.text], [DG.mark, GN.mark], [DG.line, GN.line]];
const mapColor = c => { for (const [a, b] of MAP) if (near(c, a)) return b; return null; };

const R = { src1: 'daangn_resume_01', src2: 'daangn_resume_02', r1: 'gangnam_resume_01', r2: 'gangnam_resume_02', pdf: 'PDF · 강남언니 이력서' };
const PF = { src: '당근 · 포트폴리오', name: '강남언니 · 포트폴리오', pdf: 'PDF · 강남언니 포트폴리오' };

async function loadNodeFonts(n) { if (n.characters.length === 0) { if (n.fontName !== figma.mixed) await figma.loadFontAsync(n.fontName); return; } for (const s of n.getStyledTextSegments(['fontName'])) await figma.loadFontAsync(s.fontName); }
function parse(md) { let out = '', ranges = []; const re = /(\*\*|==)(.+?)\1/g; let last = 0, m; while ((m = re.exec(md))) { out += md.slice(last, m.index); const st = out.length; out += m[2]; ranges.push({ st, en: out.length, kind: m[1] }); last = re.lastIndex; } out += md.slice(last); return { out, ranges }; }
function markRange(t, a, b, fs) {
  t.setRangeTextDecoration(a, b, 'UNDERLINE');
  t.setRangeTextDecorationColor(a, b, { value: { type: 'SOLID', color: GN.mark } });
  t.setRangeTextDecorationThickness(a, b, { unit: 'PIXELS', value: Math.round(fs * 0.4) });
  t.setRangeTextDecorationOffset(a, b, { unit: 'PIXELS', value: -Math.round(fs * 0.26) });
  t.setRangeTextDecorationSkipInk(a, b, false);
}
// 첫 구간의 글꼴·색을 바탕으로 두고, **굵게(잉크색)**, ==굵게(강남언니 주황)+형광펜==
async function setMd(t, md, ink) {
  await loadNodeFonts(t); await figma.loadFontAsync(P('Bold'));
  const base = t.getStyledTextSegments(['fontName', 'fills'])[0];
  const { out, ranges } = parse(md); t.characters = out;
  t.setRangeFontName(0, out.length, base.fontName); t.setRangeFills(0, out.length, base.fills); t.setRangeTextDecoration(0, out.length, 'NONE');
  for (const r of ranges) {
    t.setRangeFontName(r.st, r.en, P('Bold'));
    t.setRangeFills(r.st, r.en, [{ type: 'SOLID', color: r.kind === '==' ? GN.text : ink }]);
    if (r.kind === '==') markRange(t, r.st, r.en, t.getRangeFontSize(r.st, r.st + 1));
  }
}
// 당근 색으로 칠한 글자·밑줄·선·아이콘을 강남언니 색으로
async function recolor(root) {
  let n = 0; const skipped = [];
  for (const x of root.findAll(() => true)) {
    if (x.type === 'TEXT') {
      try {
        for (const s of x.getStyledTextSegments(['fills'])) {
          if (s.fills.some(f => f.type === 'SOLID' && mapColor(f.color))) { x.setRangeFills(s.start, s.end, s.fills.map(f => f.type === 'SOLID' && mapColor(f.color) ? Object.assign({}, f, { color: mapColor(f.color) }) : f)); n++; }
        }
        const deco = x.getStyledTextSegments(['textDecoration', 'textDecorationColor']).filter(s => s.textDecoration === 'UNDERLINE' && s.textDecorationColor && s.textDecorationColor.value && s.textDecorationColor.value.color && mapColor(s.textDecorationColor.value.color));
        if (deco.length) { await loadNodeFonts(x); for (const s of deco) x.setRangeTextDecorationColor(s.start, s.end, { value: { type: 'SOLID', color: GN.mark } }); }
      } catch (e) { skipped.push(x.characters.slice(0, 10)); }
      continue;
    }
    for (const k of ['fills', 'strokes']) {
      if (!(k in x) || !Array.isArray(x[k]) || !x[k].some(f => f.type === 'SOLID' && mapColor(f.color))) continue;
      x[k] = x[k].map(f => f.type === 'SOLID' && mapColor(f.color) ? Object.assign({}, f, { color: mapColor(f.color) }) : f); n++;
    }
  }
  return { n, skipped };
}
// 페이지 순서대로 복제해 PDF 내보내기용 탭을 다시 만듦 (1쪽이 레이어 맨 위)
async function rebuildPdfPage(name, frames, gap, prefix) {
  let pg = figma.root.children.find(p => p.name === name); if (!pg) { pg = figma.createPage(); pg.name = name; }
  await pg.loadAsync(); for (const c of [...pg.children]) c.remove();
  for (const [i, f] of frames.slice().reverse().entries()) { const c = f.clone(); pg.appendChild(c); c.x = 0; c.y = (frames.length - 1 - i) * gap; if (prefix && f.name.startsWith(prefix)) c.name = f.name.slice(-2) + ' · ' + f.name; }
  return name;
}
function overflowReport(frame) {
  const limit = frame.height - frame.paddingBottom; let bottom = 0;
  for (const c of frame.children) bottom = Math.max(bottom, c.y + c.height);
  const over = Math.round(bottom - limit);
  return frame.name + (over > 0 ? ' 넘침 ' + over + 'px' : ' 여유 ' + (-over) + 'px');
}
// [지금 글자 후보(정확히 같을 때만), 새 문장]; 사본 안에서 글자로 찾음
async function applyEdits(root, edits, ink, rep) {
  const texts = root.findAll(n => n.type === 'TEXT');
  let done = 0;
  for (const [old, md] of edits) {
    const want = parse(md).out;
    if (texts.some(t => t.characters === want)) continue;   // 이미 반영
    const t = texts.find(t => [].concat(old).includes(t.characters));
    if (!t) { rep.push('손으로 고쳐 건너뜀: ' + [].concat(old)[0].split('\n')[0].slice(0, 16)); continue; }
    if (!DRY) await setMd(t, md, ink); done++;
  }
  return done;
}

// ── 이력서 ──────────────────────────────────────────────
const RINK = rgb('#111827');
const R_EDITS = [
  // [지금 글자 후보(당근 사본 문장, 이 플러그인의 첫 판 문장), 새 문장]. 11-30 사용자: 525번 판정 같은 AI 같은 표현 빼기
  [['설정과 필터에 흩어진 141개 API 경로의 권한 규칙을 Gateway로 모으고,\n권한이 걸린 105개 경로의 판정이 옮기기 전과 같은지 테스트로 확인했습니다.',
    '흩어진 141개 API 경로의 권한 규칙을 Gateway 한 목록으로 옮기고,\n옮기기 전후 525번 판정(105개 경로×5가지 사용자)이 같은지 확인했습니다.',
    '설정과 필터에 흩어져 있던 141개 API 경로의 권한 규칙을 Gateway로 모으고,\n옮긴 뒤에도 권한이 전과 똑같이 동작하는지 테스트로 확인했습니다.',
    '흩어져 있던 141개 API 경로의 권한 규칙을 Gateway 한 곳으로 모으고,\n옮긴 뒤에도 사용자마다 쓸 수 있는 기능이 그대로인지 테스트로 확인했습니다.'],
   '흩어져 있던 **141개** API 경로의 권한 규칙을 Gateway 한 곳으로 모으고,\n옮긴 뒤에도 ==경로별 허용·거부 결과==가 같은지 테스트로 확인했습니다.'],
  [['EC2에 접속해 컨테이너 로그를 하나씩 열지 않도록 Go로 운영 봇을 만들어,\ntraceId 하나로 여러 서비스 로그를 Discord에서 함께 찾게 했습니다.',
    '채점 오류 제보마다 EC2 로그를 하나씩 열던 일을 Go 운영 봇으로 바꿔,\ntraceId 하나로 여러 서비스 로그를 Discord에서 모아 원인을 찾게 했습니다.'],
   '채점 오류 제보가 오면 EC2에 접속해 로그를 하나씩 열어 봐야 해서,\nGo로 운영 봇을 만들어 **traceId 하나로** 여러 서비스 로그를 함께 찾게 했습니다.'],
];
// A&I 불릿 순서: 사용자 수, Gateway 이관, 운영 봇, 테스트, Batch, CI 시간
const AI_ORDER = ['과제·채점 플랫폼을', ['설정과 필터에', '흩어진 141개', '흩어져 있던'], ['EC2에 접속해', '채점 오류 제보'], '테스트를 188', '과제마다 하던', '테스트·성능 검증'];
const firstText = b => { const t = b.findAll(n => n.type === 'TEXT' && n.characters.trim().length > 1)[0]; return t ? t.characters : ''; };

async function applyResume() {
  const page = figma.root.children.find(p => p.id === '375:4'); await figma.setCurrentPageAsync(page);
  const rep = [];
  let k1 = page.children.find(c => c.name === R.r1), k2 = page.children.find(c => c.name === R.r2);
  const s1 = page.children.find(c => c.name === R.src1), s2 = page.children.find(c => c.name === R.src2);
  if ((!k1 || !k2) && (!s1 || !s2)) throw new Error('당근 이력서 사본(daangn_resume_01/02)이 없습니다');
  if (DRY) { k1 = k1 || s1; k2 = k2 || s2; }
  if (!k1) { k1 = s1.clone(); k1.name = R.r1; k1.x = s1.x + 994; k1.y = s1.y; page.appendChild(k1); rep.push('1장 사본 생성'); }
  if (!k2) { k2 = s2.clone(); k2.name = R.r2; k2.x = s2.x + 994; k2.y = s2.y; page.appendChild(k2); rep.push('2장 사본 생성'); }
  if (!DRY) { const c = await recolor(k1), d = await recolor(k2); rep.push('색 ' + (c.n + d.n) + '곳'); if (c.skipped.length + d.skipped.length) rep.push('글꼴 없어 밑줄 색 못 바꿈: ' + c.skipped.concat(d.skipped).join(', ')); }
  // A&I 불릿 순서
  const ai = k1.children.find(r => r.name === 'Row' && r.findOne(n => n.type === 'TEXT' && n.characters === 'A&I.com'));
  const list = ai && ai.findOne(n => n.name === 'BulletList');
  if (list) {
    const pick = keys => list.children.find(b => [].concat(keys).some(k => firstText(b).startsWith(k)));
    const want = AI_ORDER.map(pick);
    if (want.every(Boolean) && want.length === list.children.length) {
      if (want.some((b, i) => list.children[i] !== b)) { if (!DRY) want.forEach((b, i) => list.insertChild(i, b)); rep.push('A&I 불릿 순서 조정'); }
    } else rep.push('A&I 불릿을 손으로 고쳐 순서 건너뜀');
  } else rep.push('A&I 목록 못 찾음');
  const n1 = await applyEdits(k1, R_EDITS, RINK, rep); if (n1) rep.push('문장 ' + n1 + '곳');
  // Skills: 공고 스택(Spring Webflux)과 같은 A&I Web 서버의 WebFlux를 드러냄
  const be = k2.findOne(n => n.type === 'TEXT' && n.characters === 'Backend  Kotlin, Java, Spring Boot, Go');
  if (be) { if (!DRY) { await loadNodeFonts(be); be.insertCharacters('Backend  Kotlin, Java, Spring Boot'.length, '(WebFlux)', 'BEFORE'); } rep.push('Skills에 WebFlux'); }
  // AI Tools 줄: 공고에 언급이 없어 뺌(카카오 사본과 같은 기준)
  const aiTool = k2.findOne(n => n.type === 'TEXT' && n.characters.startsWith('AI Tools'));
  if (aiTool) { let b = aiTool; while (b.parent && b.parent.name !== 'BulletList') b = b.parent; if (b.parent) { if (!DRY) b.remove(); rep.push('AI Tools 줄 뺌'); } }
  if (DRY) return '점검(이력서): ' + rep.join(' · ');
  rep.push(overflowReport(k1), overflowReport(k2));
  rep.push(await rebuildPdfPage(R.pdf, [k1, k2], 1223, 'gangnam_resume') + ' 갱신'); await figma.setCurrentPageAsync(page);
  return '강남언니 이력서: ' + rep.join(' · ');
}

// ── 포트폴리오 ──────────────────────────────────────────
const PINK = rgb('#0f172a');
const P_EDITS = [
  [['각 장에는 무엇을 왜 바꿨고 무엇이 막혔는지를 적었습니다.', '각 장에는 무엇이 문제였고, 바꾼 뒤 무엇으로 확인했는지를 적었습니다.'],
   '각 장에는 **무엇이 문제였고 어떻게 확인했는지**를 적었습니다.'],
  // 첫 판에서 바꾼 Gateway 제목은 원래 문장으로 되돌림
  [['권한 규칙을 Gateway로 옮기고 \n전후 판정이 같은지 확인했습니다.'], '허용한 API만 들어오도록 \n**권한을 Gateway**에 모았습니다.'],
  [['장애가 나면 Discord에서 \n요청 하나를 따라가게 했습니다.'], '제보가 들어오면 Discord에서 \n**요청 하나를 따라가게** 했습니다.'],
  // Gateway 장 결과: 525번 판정 표현 빼기 (11-30 사용자)
  [['옮기기 전후 판정이 같습니다', '옮긴 뒤에도 결과가 같았습니다'], '옮긴 뒤에도 권한은 그대로였습니다'],
  [['권한이 걸린 105개 경로를 5가지 사용자로 요청한 525번의 판정이\n옮기기 전과 모두 같았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.',
    '권한이 걸린 105개 경로를 사용자 종류 5가지로 모두 요청해 보니,\n옮기기 전과 결과가 하나도 다르지 않았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.',
    '권한이 필요한 기능 105개를 사용자 종류 5가지로 하나씩 요청해 보니,\n사용자마다 쓸 수 있는 기능이 옮기기 전과 모두 같았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.'],
   '권한이 걸린 105개 경로를 사용자 종류 5가지로 모두 요청해 보니,\n==경로별 허용·거부 결과==가 옮기기 전과 모두 같았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.'],
];
// A&I 안에서 공고와 가까운 장을 앞으로: 소개 → 운영 봇(제보→원인) → Gateway(옮기기 전후 판정) → 테스트·배포 기준 → 이벤트 → 목록 조회
const ORDER = ['01', 'tech', '02', '03b', '03a', '03c', '02a', '03', '04a', '04', '04b', '04c', '05', '06', '07'];
const PROJECT_PAGES = { 'A&I.com': ['02', '02a', '03', '03a', '03b', '03c'], '디딤로그': ['04a', '04', '04b', '04c'], '고찌봄': ['05'], 'SoloPlay': ['06'], 'Investopia': ['07'] };

async function applyPortfolio() {
  const page = figma.root.children.find(p => p.id === '144:2'); await figma.setCurrentPageAsync(page);
  const src = page.children.find(c => c.name === PF.src); if (!src) throw new Error('당근 · 포트폴리오 섹션이 없습니다');
  const rep = [];
  let sec = page.children.find(c => c.name === PF.name);
  if (DRY) sec = sec || src;
  if (!sec) { sec = src.clone(); sec.name = PF.name; sec.x = src.x; sec.y = src.y + src.height + 400; page.appendChild(sec); rep.push('사본 생성'); }
  if (!DRY) { const c = await recolor(sec); rep.push('색 ' + c.n + '곳'); if (c.skipped.length) rep.push('글꼴 없어 밑줄 색 못 바꿈: ' + c.skipped.join(', ')); }
  const n1 = await applyEdits(sec, P_EDITS, PINK, rep); if (n1) rep.push('문장 ' + n1 + '곳');
  // 순서·쪽 번호·표지 목차
  const frames = sec.children.filter(f => /^Portfolio \d\d · /.test(f.name)); const key = f => f.name.split(' · ')[1];
  if (frames.length !== ORDER.length || frames.some(f => ORDER.indexOf(key(f)) < 0)) throw new Error('장 구성이 예상과 다릅니다: ' + frames.map(key).join(','));
  const xs = [...new Set(frames.map(f => f.x))].sort((a, b) => a - b).slice(0, 5), ys = [...new Set(frames.map(f => f.y))].sort((a, b) => a - b);
  const total = String(ORDER.length).padStart(2, '0'), no = k => String(ORDER.indexOf(k) + 1).padStart(2, '0');
  let moved = 0;
  for (const f of frames) {
    const i = ORDER.indexOf(key(f)), name = 'Portfolio ' + no(key(f)) + ' · ' + key(f);
    if (f.name === name) continue; moved++; if (DRY) continue;
    f.name = name; f.x = xs[i % xs.length]; f.y = ys[Math.floor(i / xs.length)];
    const pn = f.findOne(t => t.type === 'TEXT' && /^\d\d \/ \d\d$/.test(t.characters));
    if (pn) { await loadNodeFonts(pn); pn.characters = no(key(f)) + ' / ' + total; }
  }
  if (moved) rep.push('순서·쪽 번호 ' + moved + '장 조정');
  if (DRY) return '점검(포트폴리오): ' + rep.join(' · ') + ' · 장 ' + frames.length;
  frames.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((f, i) => sec.insertChild(i, f));   // 레이어 순서 = 쪽 순서
  const cover = frames.find(f => key(f) === '01');
  for (const [name, keys] of Object.entries(PROJECT_PAGES)) {
    let r = cover.findOne(x => x.type === 'TEXT' && x.characters === name); while (r && r.layoutMode !== 'HORIZONTAL') r = r.parent; if (!r) continue;
    const nums = keys.map(k => ORDER.indexOf(k) + 1), lo = Math.min(...nums), hi = Math.max(...nums);
    const want = lo === hi ? String(lo).padStart(2, '0') : String(lo).padStart(2, '0') + '-' + String(hi).padStart(2, '0');
    const t = r.findOne(x => x.type === 'TEXT' && /^\d\d(-\d\d)?$/.test(x.characters));
    if (t && t.characters !== want) { await loadNodeFonts(t); t.characters = want; }
  }
  const ordered = sec.children.filter(f => /^Portfolio \d\d · /.test(f.name)).sort((x, y) => x.name.localeCompare(y.name));
  rep.push(await rebuildPdfPage(PF.pdf, ordered, 1000) + ' 갱신'); await figma.setCurrentPageAsync(page);
  return '강남언니 포트폴리오: ' + rep.join(' · ');
}


// ── 모든 사본 문장 고치기 (11-30 사용자: "525번 판정" 같은 AI 같은 문장 빼기, 모든 사본) ──
// 파일의 모든 페이지에서 글자가 정확히 같은 텍스트만 바꿉니다. 강조(==)는 그 텍스트에 원래 있던 강조 구간의 색·형광펜을 그대로 씁니다.
const FIXALL = [
  [['설정과 필터에 흩어진 141개 API 경로의 권한 규칙을 Gateway로 모으고,\n권한이 걸린 105개 경로의 판정이 옮기기 전과 같은지 테스트로 확인했습니다.',
    '흩어진 141개 API 경로의 권한 규칙을 Gateway 한 목록으로 옮기고,\n옮기기 전후 525번 판정(105개 경로×5가지 사용자)이 같은지 확인했습니다.',
    '설정과 필터에 흩어져 있던 141개 API 경로의 권한 규칙을 Gateway로 모으고,\n옮긴 뒤에도 권한이 전과 똑같이 동작하는지 테스트로 확인했습니다.',
    '흩어져 있던 141개 API 경로의 권한 규칙을 Gateway 한 곳으로 모으고,\n옮긴 뒤에도 사용자마다 쓸 수 있는 기능이 그대로인지 테스트로 확인했습니다.'],
   '흩어져 있던 **141개** API 경로의 권한 규칙을 Gateway 한 곳으로 모으고,\n옮긴 뒤에도 ==경로별 허용·거부 결과==가 같은지 테스트로 확인했습니다.'],
  [['옮기기 전후 판정이 같습니다', '옮긴 뒤에도 결과가 같았습니다'], '옮긴 뒤에도 권한은 그대로였습니다'],
  [['권한이 걸린 105개 경로를 5가지 사용자로 요청한 525번의 판정이\n옮기기 전과 모두 같았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.',
    '권한이 걸린 105개 경로를 사용자 종류 5가지로 모두 요청해 보니,\n옮기기 전과 결과가 하나도 다르지 않았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.',
    '권한이 필요한 기능 105개를 사용자 종류 5가지로 하나씩 요청해 보니,\n사용자마다 쓸 수 있는 기능이 옮기기 전과 모두 같았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.'],
   '권한이 걸린 105개 경로를 사용자 종류 5가지로 모두 요청해 보니,\n==경로별 허용·거부 결과==가 옮기기 전과 모두 같았습니다.\n테스트를 늘리다 로그 마스킹에서 빠진 비밀번호 필드도 찾아 고쳤습니다.'],
];
async function setKeepAccent(t, md) {
  await loadNodeFonts(t); await figma.loadFontAsync(P('Bold'));
  const segs = t.getStyledTextSegments(['fontName', 'fills', 'textDecoration', 'textDecorationColor', 'textDecorationThickness', 'textDecorationOffset', 'textDecorationSkipInk']);
  const base = segs[0], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const acc = segs.find(s => s.fontName.style === 'Bold' && !same(s.fills, base.fills)) || null;
  const { out, ranges } = parse(md); t.characters = out;
  t.setRangeFontName(0, out.length, base.fontName); t.setRangeFills(0, out.length, base.fills); t.setRangeTextDecoration(0, out.length, 'NONE');
  for (const r of ranges) {
    t.setRangeFontName(r.st, r.en, P('Bold'));
    if (r.kind !== '==' || !acc) continue;
    t.setRangeFills(r.st, r.en, acc.fills);
    if (acc.textDecoration === 'UNDERLINE') {
      t.setRangeTextDecoration(r.st, r.en, 'UNDERLINE');
      if (acc.textDecorationColor) t.setRangeTextDecorationColor(r.st, r.en, acc.textDecorationColor);
      if (acc.textDecorationThickness) t.setRangeTextDecorationThickness(r.st, r.en, acc.textDecorationThickness);
      if (acc.textDecorationOffset) t.setRangeTextDecorationOffset(r.st, r.en, acc.textDecorationOffset);
      t.setRangeTextDecorationSkipInk(r.st, r.en, acc.textDecorationSkipInk);
    }
  }
}
async function fixAll() {
  const byPage = []; let n = 0;
  for (const pg of figma.root.children) {
    await pg.loadAsync(); let k = 0;
    for (const t of pg.findAllWithCriteria({ types: ['TEXT'] })) {
      const hit = FIXALL.find(([olds]) => olds.includes(t.characters)); if (!hit) continue;
      await setKeepAccent(t, hit[1]); k++;
    }
    if (k) { byPage.push(pg.name + ' ' + k); n += k; }
  }
  return n ? '문장 고침 ' + n + '곳(' + byPage.join(', ') + ')' : '고칠 문장 없음';
}
// 회사별 사본이 바뀌었으니 PDF 탭을 다시 만듦 (강남언니 탭은 아래에서 따로)
const COPIES = [['kakao_resume', '카카오 · 포트폴리오', '카카오모빌리티'], ['naver_resume', '네이버웹툰 · 포트폴리오', '네이버웹툰'], ['daangn_resume', '당근 · 포트폴리오', '당근']];
async function refreshPdf(isResume) {
  const page = figma.root.children.find(p => p.id === (isResume ? '375:4' : '144:2')); await figma.setCurrentPageAsync(page);
  const done = [];
  for (const [r, sec, label] of COPIES) {
    if (isResume) {
      const a = page.children.find(c => c.name === r + '_01'), b = page.children.find(c => c.name === r + '_02'); if (!a || !b) continue;
      await rebuildPdfPage('PDF · ' + label + ' 이력서', [a, b], 1223, r); done.push(label);
    } else {
      const s = page.children.find(c => c.name === sec); if (!s) continue;
      const ordered = s.children.filter(f => /^Portfolio \d\d · /.test(f.name)).sort((x, y) => x.name.localeCompare(y.name));
      await rebuildPdfPage('PDF · ' + label + ' 포트폴리오', ordered, 1000); done.push(label);
    }
  }
  return 'PDF 탭 갱신(' + done.join('·') + ')';
}

async function main() {
  const ids = figma.root.children.map(p => p.id);
  const isResume = ids.includes('375:4');
  if (!isResume && !ids.includes('144:2')) throw new Error('이 파일은 대상이 아닙니다 (이력서 파일 또는 포트폴리오 파일에서 실행해 주세요)');
  const f = await fixAll(), pdf = await refreshPdf(isResume);
  const g = isResume ? await applyResume() : await applyPortfolio();
  return f + ' · ' + pdf + ' · ' + g;
}
if (!DRY) (async () => {
  try { figma.closePlugin('완료: ' + await main()); }
  catch (e) { figma.closePlugin('실패: ' + (e && e.message ? e.message : String(e))); }
})();
