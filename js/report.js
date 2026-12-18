/* ส่งออก DOCX / PDF ทำในเครื่องทั้งหมด ไม่ส่งข้อมูลออกไปไหน */
const fmt = (v, d) => v == null ? '–' : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false });
const girth = t => t.trunk == null ? null : t.trunkType === 'D' ? t.trunk * Math.PI : t.trunk;
const dia = t => t.trunk == null ? null : t.trunkType === 'D' ? t.trunk : t.trunk / Math.PI;
const estMark = (t, k) => t.est && t.est[k] ? '~' : '';
const thDate = s => { if (!s) return '–'; const [y, m, d] = s.split('-').map(Number); return `${d} ${['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][m - 1]} ${y + 543}`; };
const byCode = (a, b) => a.code.localeCompare(b.code, 'th', { numeric: true });

const Report = {
  GREEN: '2E7553', TITLE: 'รายงานข้อมูลต้นไม้',
  // หัวตาราง: [ชื่อ, ความกว้าง มม., จัดแนว]
  COLS: [['ลำดับ', 11, 'center'], ['รูป', 24, 'center'], ['ชื่อ/รหัส', 19, 'left'], ['ชื่อต้นไม้', 27, 'left'], ['N (ม.)', 25, 'right'], ['E (ม.)', 22, 'right'], ['รอบวง (ซม.)', 21, 'right'], ['Ø (ซม.)', 15, 'right'], ['พุ่ม (ม.)', 16, 'right']],
  load(src, test) {
    return test() ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('โหลดตัวสร้างเอกสารไม่สำเร็จ')); document.head.append(s); });
  },
  bin: async u => { const r = await fetch(u); if (!r.ok) throw new Error('โหลดไฟล์ไม่สำเร็จ: ' + u); return r.arrayBuffer(); },
  meta: j => [['โครงการ', j.name], ['สถานที่', j.place], ['ผู้ว่าจ้าง', j.client], ['ผู้สำรวจ', j.surveyor], ['วันที่สำรวจ', thDate(j.date)], ['ระบบพิกัด', CRS[j.crs]]].map(([k, v]) => [k, v || '–']),
  fields: (t, j) => [
    ['ชื่อ/รหัส', t.code], ['ชื่อต้นไม้', t.species || '–'],
    ['พิกัด N (ม.)', fmt(t.n, 3)], ['พิกัด E (ม.)', fmt(t.e, 3)],
    ['เส้นรอบวงลำต้น', t.trunk == null ? '–' : estMark(t, 'trunk') + fmt(girth(t), 1) + ' ซม.'], ['เส้นผ่านศูนย์กลางลำต้น', t.trunk == null ? '–' : estMark(t, 'trunk') + fmt(dia(t), 1) + ' ซม.'],
    ['ขนาดพุ่มใบ (Ø)', t.canopy == null ? '–' : estMark(t, 'canopy') + fmt(t.canopy, 2) + ' ม.'],
    ['ที่มาพิกัด', t.n == null ? '–' : t.gps != null ? `GPS มือถือ ±${Math.ceil(t.gps)} ม.` : 'กรอกเอง']],
  row: (t, i) => [String(i + 1), null, t.code + (t.gps != null && t.n != null ? '*' : ''), t.species || '–', fmt(t.n, 3), fmt(t.e, 3), estMark(t, 'trunk') + fmt(girth(t), 1), estMark(t, 'trunk') + fmt(dia(t), 1), estMark(t, 'canopy') + fmt(t.canopy, 2)],
  EST: '~ ขนาดประมาณจากรูปถ่าย เทียบกับไม้ที่รู้ความยาว',
  hasEst: t => !!(t.est && (t.est.trunk || t.est.canopy)),
  notes(trees) { return [trees.some(t => t.gps != null && t.n != null) && '* พิกัดจาก GPS ของมือถือ คลาดเคลื่อนได้หลายเมตร ใช้อ้างอิงเบื้องต้นเท่านั้น', trees.some(this.hasEst) && this.EST].filter(Boolean); },
  async photos(t, layout) {
    const out = [];
    for (const p of layout === 'table' ? t.photos.slice(0, 1) : t.photos) { const r = await Img.forReport(p.id, layout === 'table' ? 320 : 1100, layout === 'table'); if (r) out.push(r); }
    return out;
  },
  async make(kind, j, trees, layout, tick) {
    trees = [...trees].sort(byCode);
    const blob = await this[kind](j, trees, layout, tick);
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const name = `${String(d.getFullYear() + 543).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}_ข้อมูลต้นไม้_${j.name.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60)}.${kind}`;
    return new File([blob], name, { type: blob.type });
  },

  /* ---------- PDF ---------- */
  async pdf(j, trees, layout, tick) {
    await this.load('vendor/pdfkit.js', () => window.PDFDocument);
    const [reg, bold, logo] = await Promise.all(['fonts/Sarabun_400Regular.ttf', 'fonts/Sarabun_700Bold.ttf', 'icons/logo.png'].map(this.bin));
    const mm = 72 / 25.4, L = 15 * mm, W = 180 * mm, PW = 210 * mm, BOT = 280 * mm, G = '#' + this.GREEN;
    const doc = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: false, bufferPages: true, lang: 'th', info: { Title: `${this.TITLE} ${j.name}`, Author: 'JINGJAI SURVEY' } });
    const chunks = [], done = new Promise((ok, no) => { doc.on('data', c => chunks.push(c)); doc.on('end', () => ok(new Blob(chunks, { type: 'application/pdf' }))); doc.on('error', no); });
    doc.registerFont('r', reg); doc.registerFont('b', bold);
    const F = (b, s, c = '#16211b') => doc.font(b ? 'b' : 'r').fontSize(s).fillColor(c);
    const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
    // ตัดบรรทัดไทยตามคำ เพราะ PDF ไม่ตัดคำไทยให้
    const wrap = (s, w) => {
      const out = []; let ln = '';
      for (const word of seg ? [...seg.segment(s)].map(x => x.segment) : s.split(/(\s+)/)) {
        if (doc.widthOfString(ln + word) <= w) { ln += word; continue; }
        if (ln.trim()) out.push(ln.trim()); ln = '';
        if (doc.widthOfString(word) <= w) { ln = word; continue; }
        for (const ch of word.match(/.[\u0E31\u0E33-\u0E3A\u0E47-\u0E4E]*/gu) || []) { if (doc.widthOfString(ln + ch) > w && ln) { out.push(ln); ln = ''; } ln += ch; }
      }
      if (ln.trim() || !out.length) out.push(ln.trim()); return out;
    };
    const put = (s, x, y, w, al = 'left') => { const tw = doc.widthOfString(s); doc.text(s, al === 'right' ? x + w - tw : al === 'center' ? x + (w - tw) / 2 : x, y, { lineBreak: false }); };
    const page = () => {
      doc.addPage(); doc.image(logo, L, 9 * mm, { height: 15 * mm });
      F(1, 15, G); put(this.TITLE, L, 10 * mm, W, 'right');
      F(0, 9.5, '#4b5a52'); put(wrap(j.name, 110 * mm)[0], L, 17.5 * mm, W, 'right');
      doc.rect(L, 26 * mm, W, .7 * mm).fill(G); return 31 * mm;
    };
    const metaBlock = y => {
      const m = this.meta(j), cw = W / 2, lh = 14;
      for (let i = 0; i < m.length; i += 2) {
        const h = Math.max(...[0, 1].map(k => { const x = L + k * cw; F(1, 10); put(m[i + k][0], x, y, 60); F(0, 10); const ls = wrap(m[i + k][1], cw - 70); ls.forEach((s, q) => put(s, x + 62, y + q * lh, cw)); return ls.length; }));
        y += h * lh + 2;
      }
      return y + 6;
    };
    if (layout === 'table') {
      const xs = []; let acc = L; this.COLS.forEach(c => { xs.push(acc); acc += c[1] * mm; });
      const head = y => {
        doc.rect(L, y, W, 22).fill(G); F(1, 9, '#fff');
        this.COLS.forEach((c, i) => put(c[0], xs[i] + 4, y + 5, c[1] * mm - 8, c[2])); return y + 22;
      };
      let y = head(metaBlock(page()));
      for (let i = 0; i < trees.length; i++) {
        const cells = this.row(trees[i], i), ph = (await this.photos(trees[i], layout))[0];
        F(0, 10); const lines = cells.map((c, k) => c == null ? [] : wrap(c, this.COLS[k][1] * mm - 8));
        const H = Math.max(ph ? 22 * mm : 9 * mm, Math.max(...lines.map(l => l.length)) * 14 + 8);
        if (y + H > BOT) y = head(page());
        if (ph) doc.image(ph.buf, xs[1] + 2 * mm, y + 1 * mm, { width: 20 * mm, height: 20 * mm });
        lines.forEach((ls, k) => { F(k === 2, 10); ls.forEach((s, q) => put(s, xs[k] + 4, y + (H - ls.length * 14) / 2 + q * 14, this.COLS[k][1] * mm - 8, this.COLS[k][2])); if (cells[k] == null && !ph) { F(0, 10); put('–', xs[k], y + H / 2 - 7, this.COLS[k][1] * mm, 'center'); } });
        y += H; doc.moveTo(L, y).lineTo(L + W, y).lineWidth(.5).stroke('#b9c6be');
        tick(i + 1);
      }
      F(0, 9.5, '#4b5a52'); if (y + 34 > BOT) y = page();
      put(`รวม ${trees.length} ต้น`, L, y + 6, W, 'right');
      this.notes(trees).forEach((n, q) => put(n, L, y + 6 + q * 14, W));
    } else for (let i = 0; i < trees.length; i++) {
      const t = trees[i], ph = await this.photos(t, layout); let y = page(); if (!i) y = metaBlock(y);
      F(1, 20); put(t.code, L, y, W); const cw = doc.widthOfString(t.code);
      F(0, 15); put(wrap(t.species || '', W - cw - 14)[0], L + cw + 12, y + 5, W); y += 32;
      const f = this.fields(t, j).slice(2), col = W / 2;
      f.forEach(([k, v], q) => { const x = L + (q % 2) * col, yy = y + (q >> 1) * 21; F(0, 10.5, '#4b5a52'); put(k, x, yy + 3, col); F(1, 11.5); put(v, x, yy + 2, col - 10, 'right'); doc.moveTo(x, yy + 20).lineTo(x + col - 10, yy + 20).lineWidth(.5).stroke('#b9c6be'); });
      y += Math.ceil(f.length / 2) * 21 + 12;
      if (this.hasEst(t)) { F(0, 9.5, '#4b5a52'); put(this.EST, L, y - 6, W); y += 12; }
      if (!ph.length) { F(0, 11, '#4b5a52'); put('ไม่มีรูปถ่าย', L, y + 8, W, 'center'); }
      const cols = ph.length > 1 ? 2 : 1, rows = Math.ceil(ph.length / cols) || 1, g = 4 * mm, bw = (W - g * (cols - 1)) / cols, bh = (BOT - y - g * (rows - 1)) / rows;
      ph.forEach((p, q) => { const k = Math.min(bw / p.w, bh / p.h), w = p.w * k, h = p.h * k; doc.image(p.buf, L + (q % cols) * (bw + g) + (bw - w) / 2, y + (q / cols | 0) * (bh + g), { width: w, height: h }); });
      tick(i + 1);
    }
    const { count } = doc.bufferedPageRange();
    for (let i = 0; i < count; i++) { doc.switchToPage(i); F(0, 9, '#4b5a52'); put('JINGJAI SURVEY', L, 285 * mm, W); put(`หน้า ${i + 1} / ${count}`, L, 285 * mm, W, 'right'); }
    doc.end(); return done;
  },

  /* ---------- DOCX ---------- */
  async docx(j, trees, layout, tick) {
    await this.load('vendor/docx.js', () => window.docx);
    const [reg, bold, logo] = await Promise.all(['fonts/Sarabun_400Regular.ttf', 'fonts/Sarabun_700Bold.ttf', 'icons/logo.png'].map(this.bin));
    const D = window.docx, tw = v => Math.round(v * 1440 / 25.4), px = v => v * 96 / 25.4;
    const T = (text, o = {}) => new D.TextRun({ text, ...o });
    const P = (kids, o = {}) => new D.Paragraph({ children: [].concat(kids), ...o });
    const pic = (p, w, h, type = 'jpg') => new D.ImageRun({ type, data: p.buf || p, transformation: { width: Math.round(w), height: Math.round(h) } });
    const no = { style: D.BorderStyle.NONE, size: 0, color: 'auto' }, hair = { style: D.BorderStyle.SINGLE, size: 4, color: 'B9C6BE' };
    const none = { top: no, bottom: no, left: no, right: no, insideHorizontal: no, insideVertical: no };
    const cell = (kids, w, o = {}) => new D.TableCell({ children: [].concat(kids), width: { size: tw(w), type: D.WidthType.DXA }, verticalAlign: D.VerticalAlign.CENTER, ...o });
    const table = (rows, ws, borders) => new D.Table({ rows, columnWidths: ws.map(tw), width: { size: tw(ws.reduce((a, b) => a + b)), type: D.WidthType.DXA }, layout: D.TableLayoutType.FIXED, borders, margins: { top: 40, bottom: 40, left: 70, right: 70 } });
    const meta = () => { const m = this.meta(j), rows = []; for (let i = 0; i < m.length; i += 2) rows.push(new D.TableRow({ children: [0, 1].flatMap(k => [cell(P(T(m[i + k][0], { bold: true })), 24, { verticalAlign: 'top' }), cell(P(T(m[i + k][1])), 66, { verticalAlign: 'top' })]) })); return [table(rows, [24, 66, 24, 66], none), P([], { spacing: { after: 60 } })]; };
    const body = [...meta()];
    if (layout === 'table') {
      const ws = this.COLS.map(c => c[1]);
      const rows = [new D.TableRow({ tableHeader: true, children: this.COLS.map(c => cell(P(T(c[0], { bold: true, color: 'FFFFFF', size: 17 }), { alignment: c[2] }), c[1], { shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: this.GREEN } })) })];
      for (let i = 0; i < trees.length; i++) {
        const ph = (await this.photos(trees[i], layout))[0];
        rows.push(new D.TableRow({ cantSplit: true, children: this.row(trees[i], i).map((c, k) => cell(P(c == null ? ph ? pic(ph, px(20), px(20)) : T('–') : T(c, { bold: k === 2, size: 19 }), { alignment: this.COLS[k][2] }), ws[k])) }));
        tick(i + 1);
      }
      body.push(table(rows, ws, { top: hair, bottom: hair, left: no, right: no, insideHorizontal: hair, insideVertical: no }), P(T(`รวม ${trees.length} ต้น`), { alignment: 'right', spacing: { before: 100 } }));
      for (const n of this.notes(trees)) body.push(P(T(n, { size: 18, color: '4B5A52' })));
    } else for (let i = 0; i < trees.length; i++) {
      const t = trees[i], ph = await this.photos(t, layout), f = this.fields(t, j).slice(2), rows = [];
      body.push(P([T(t.code, { bold: true, size: 38 }), T('   ' + (t.species || ''), { size: 28 })], { pageBreakBefore: i > 0, keepNext: true, spacing: { after: 80 } }));
      for (let q = 0; q < f.length; q += 2) rows.push(new D.TableRow({ children: [0, 1].flatMap(k => [cell(P(T(f[q + k][0], { color: '4B5A52' }), { indent: { left: k ? 160 : 0 } }), 47), cell(P(T(f[q + k][1], { bold: true }), { alignment: 'right' }), 43)]) }));
      body.push(table(rows, [47, 43, 47, 43], { top: hair, bottom: hair, left: no, right: no, insideHorizontal: hair, insideVertical: no }), P([], { spacing: { after: 60 } }));
      if (this.hasEst(t)) body.push(P(T(this.EST, { size: 18, color: '4B5A52' }), { spacing: { after: 60 } }));
      if (!ph.length) body.push(P(T('ไม่มีรูปถ่าย', { color: '4B5A52' }), { alignment: 'center' }));
      const cols = ph.length > 1 ? 2 : 1, nr = Math.ceil(ph.length / cols) || 1, bw = 180 / cols - 4, bh = ((i ? 188 : 164) - (this.hasEst(t) ? 8 : 0)) / nr - 4, pr = [];
      for (let q = 0; q < ph.length; q += cols) pr.push(new D.TableRow({ cantSplit: true, children: Array.from({ length: cols }, (_, k) => { const p = ph[q + k], z = p && Math.min(px(bw) / p.w, px(bh) / p.h); return cell(P(p ? pic(p, p.w * z, p.h * z) : [], { alignment: 'center' }), 180 / cols); }) }));
      if (pr.length) body.push(table(pr, Array(cols).fill(180 / cols), none));
      tick(i + 1);
    }
    const header = new D.Header({ children: [table([new D.TableRow({ children: [cell(P(pic(logo, px(38.9), px(15), 'png')), 60), cell([P(T(this.TITLE, { bold: true, size: 30, color: this.GREEN }), { alignment: 'right' }), P(T(j.name, { size: 19, color: '4B5A52' }), { alignment: 'right' })], 120)] })], [60, 120], { ...none, bottom: { style: D.BorderStyle.SINGLE, size: 16, color: this.GREEN } }), P([], { spacing: { after: 40 } })] });
    const footer = new D.Footer({ children: [P([T('JINGJAI SURVEY\tหน้า ', { size: 18 }), new D.TextRun({ size: 18, children: [D.PageNumber.CURRENT, ' / ', D.PageNumber.TOTAL_PAGES] })], { tabStops: [{ type: 'right', position: tw(180) }] })] });
    const doc = new D.Document({
      creator: 'JINGJAI SURVEY', title: `${this.TITLE} ${j.name}`,
      fonts: [{ name: 'Sarabun', data: new Uint8Array(reg), bold: new Uint8Array(bold) }],
      styles: { default: { document: { run: { font: { ascii: 'Sarabun', hAnsi: 'Sarabun', cs: 'Sarabun', eastAsia: 'Sarabun' }, size: 20, language: { value: 'th-TH', bidirectional: 'th-TH' } } } } },
      sections: [{ properties: { page: { size: { width: tw(210), height: tw(297) }, margin: { top: tw(32), bottom: tw(17), left: tw(15), right: tw(15), header: tw(8), footer: tw(8) } } }, headers: { default: header }, footers: { default: footer }, children: body }]
    });
    return D.Packer.toBlob(doc);
  }
};
