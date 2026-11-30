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

