/* วัดขนาดจากรูป: เทียบสัดส่วนกับไม้ที่รู้ความยาวซึ่งอยู่ในระนาบเดียวกับต้นไม้
   จุดเก็บเป็นสัดส่วน 0–1 ของรูปใน photo.m = { len, ref:[[x,y],[x,y]], trunk:[...], canopy:[...] } */
const Measure = (() => {
  const REF = 'jt-ref', HIT = 40;
  const KIND = {
    ref: { name: 'ไม้เทียบ', color: '#fe914c', tips: ['แตะปลายไม้ด้านหนึ่ง', 'แตะปลายไม้อีกด้าน'] },
    trunk: { name: 'ลำต้น', color: '#ffe14d', tips: ['แตะขอบลำต้นด้านซ้าย', 'แตะขอบลำต้นด้านขวา'] },
    canopy: { name: 'พุ่ม', color: '#6fe3ff', tips: ['แตะขอบพุ่มด้านซ้ายสุด', 'แตะขอบพุ่มด้านขวาสุด'] }
  };
  let M = null;

  const px = line => line && line.length === 2 ? Math.hypot((line[0][0] - line[1][0]) * M.im.naturalWidth, (line[0][1] - line[1][1]) * M.im.naturalHeight) : 0;
  // ขนาดจริงเป็นเมตร คำนวณตอนวัดและเก็บไว้ต่อรูป เพราะแต่ละรูปมีสัดส่วนของตัวเอง
  const calc = (m, k) => { const a = px(m.ref), b = px(m[k]); return m.len > 0 && a > 0 && b > 0 ? b / a * m.len : null; };
  const cur = () => M.ms[M.i];

  async function open(draft, done) {
    const d = $('#dlg'); d.className = 'measure';
    const len = num(localStorage.getItem(REF));
    M = { d, photos: draft.photos, ms: draft.photos.map(p => p.m ? JSON.parse(JSON.stringify(p.m)) : { len: len > 0 ? len : null }), i: -1, mode: 'ref', val: {}, ptr: new Map(), v: { k: 1, x: 0, y: 0 }, type: draft.f.trunkType };
    d.innerHTML = `<div class="mstage"><canvas id="mcv" aria-label="รูปสำหรับวัด"></canvas><canvas id="mlens" width="260" height="260" hidden></canvas>
        ${M.photos.length > 1 ? `<div class="mpics">${M.photos.map((p, i) => `<button type="button" data-mi="${i}"><img src="${p.thumb}" alt="รูปที่ ${i + 1}"></button>`).join('')}</div>` : ''}</div>
      <div class="mpanel"><div class="mseg" role="group" aria-label="สิ่งที่จะวัด">${Object.entries(KIND).map(([k, o]) => `<button type="button" id="m-${k}" data-mk="${k}"><i style="background:${o.color}"></i>${o.name}<b></b></button>`).join('')}</div>
        <p id="mtip" aria-live="polite"></p>
        <label class="fld mlen" for="mlen"><span>ความยาวจริงของไม้</span><span class="box"><input id="mlen" inputmode="decimal" autocomplete="off" placeholder="เช่น 2.00"><i>ม.</i></span></label>
        <div class="two"><button type="button" class="btn line" id="mno">ยกเลิก</button><button type="button" class="btn orange" id="mok">ใช้ค่านี้</button></div></div>`;
    d.returnValue = ''; d.showModal();
    const cv = $('#mcv'), ro = new ResizeObserver(() => { if (M && M.im) { resize(); draw(); } });
    d.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mk) { M.mode = b.dataset.mk; ui(); draw(); }
      else if (b.dataset.mi) show(+b.dataset.mi);
      else if (b.id === 'mclear') { delete cur()[M.mode]; changed(M.mode, true); }
      else if (b.id === 'mno') d.close('0');
      else if (b.id === 'mok') d.close('1');
    };
    $('#mlen').oninput = e => { const v = num(e.target.value); cur().len = v > 0 ? v : null; changed('ref'); };
    cv.onpointerdown = down; cv.onpointermove = move; cv.onpointerup = cv.onpointercancel = up;
    cv.onwheel = e => { e.preventDefault(); zoom(e.offsetX, e.offsetY, e.deltaY < 0 ? 1.15 : 1 / 1.15); draw(); };
    d.onclose = () => {
      ro.disconnect(); const r = M; M = null; d.innerHTML = '';
      if (d.returnValue !== '1') return;
      const last = r.ms[r.i].len; if (last) localStorage.setItem(REF, last);
      r.ms.forEach((m, i) => { if (m.ref || m.trunk || m.canopy) r.photos[i].m = m; });
      done({ trunk: r.val.trunk && r.val.trunk.v, canopy: r.val.canopy && r.val.canopy.v });
    };
    ro.observe(cv); await show(0);
  }
  async function show(i) {
    const self = M, b = await Img.blob(M.photos[i].id), im = b && await Img.load(b); if (M !== self) return;
    if (!im) { toast('เปิดรูปนี้ไม่ได้'); return; }
    M.im = im; M.i = i; M.mode = !cur().ref || !cur().len ? 'ref' : M.mode; $('#mlen').value = cur().len || ''; fit(); ui(); draw();
  }
  // ค่าที่จะใช้คือค่าที่แตะวัดล่าสุดของแต่ละอย่าง ไม่แตะก็ไม่เขียนทับค่าเดิมในฟอร์ม
  function changed(k) {
    const m = cur();
    for (const t of k === 'ref' ? ['trunk', 'canopy'] : [k]) {
      const own = M.val[t] && M.val[t].i === M.i; if (k === 'ref' && M.val[t] && !own) continue;
      const v = calc(m, t); if (v) M.val[t] = { v, i: M.i }; else if (own) delete M.val[t];
    }
    ui(); draw();
  }
  const size = (k, v) => k === 'canopy' ? `${fmt(v, 2)} ม.` : M.type === 'C' ? `รอบวง ${fmt(v * 100 * Math.PI, 1)} ซม.` : `Ø ${fmt(v * 100, 1)} ซม.`;
  function ui() {
    const m = cur(), n = (m[M.mode] || []).length, v = M.mode !== 'ref' && calc(m, M.mode);
    for (const k in KIND) { const b = $('#m-' + k); b.setAttribute('aria-pressed', k === M.mode); $('b', b).textContent = k === 'ref' ? (m.len && px(m.ref) ? `${m.len} ม.` : '') : M.val[k] ? k === 'canopy' ? `${fmt(M.val[k].v, 2)} ม.` : `Ø ${fmt(M.val[k].v * 100, 1)}` : ''; }
    M.d.querySelectorAll('[data-mi]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.mi === M.i));
    $('.mlen').hidden = M.mode !== 'ref'; $('#mok').disabled = !M.val.trunk && !M.val.canopy;
    let t;
    if (n < 2) t = KIND[M.mode].tips[n] + (n ? '' : M.mode === 'ref' ? ' ไม้ต้องตั้งชิดต้นไม้และเห็นเต็มความยาว' : M.mode === 'trunk' ? ' ที่ความสูงเดียวกับที่ใช้วัดจริง' : '');
    else if (M.mode === 'ref') t = m.len ? 'ลากจุดปรับได้ ใช้สองนิ้วซูม แล้วไปที่ลำต้นหรือพุ่ม' : 'ใส่ความยาวจริงของไม้ด้านล่าง';
    else if (!v) t = 'กลับไปแตะไม้เทียบและใส่ความยาวก่อน';
    else t = `ประมาณ ${size(M.mode, v)}`;
    // แตะพลาดไม่กี่พิกเซลมีผลเกิน 5% เมื่อเส้นสั้น
    const rough = v && Math.hypot(3 / px(m.ref), 3 / px(m[M.mode])) > .05;
    $('#mtip').innerHTML = `<span>${esc(t)}${rough ? '<em>เส้นสั้นมากในรูป ค่าจะหยาบ ถ่ายให้ใกล้ขึ้นจะแม่นกว่า</em>' : ''}</span>${n ? '<button type="button" class="link" id="mclear">แตะใหม่</button>' : ''}`;
  }

  /* ---------- ภาพและการสัมผัส ---------- */
  const scr = p => [p[0] * M.im.naturalWidth * M.v.k + M.v.x, p[1] * M.im.naturalHeight * M.v.k + M.v.y];
  const img = (x, y) => [Math.min(1, Math.max(0, (x - M.v.x) / M.v.k / M.im.naturalWidth)), Math.min(1, Math.max(0, (y - M.v.y) / M.v.k / M.im.naturalHeight))];
  function fit() {
    const c = $('#mcv'), W = c.clientWidth, H = c.clientHeight, dpr = Math.min(3, devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr; M.dpr = dpr; M.size = [W, H];
    const k = Math.min(W / M.im.naturalWidth, H / M.im.naturalHeight); M.fit = k; M.v = { k, x: (W - M.im.naturalWidth * k) / 2, y: (H - M.im.naturalHeight * k) / 2 };
  }
  // แผงล่างหรือแป้นพิมพ์เปลี่ยนความสูง: คงจุดกลางภาพและระดับซูมที่ผู้ใช้ตั้งไว้
  function resize() {
    const c = $('#mcv'), z = M.v.k / M.fit, o = M.size || [c.clientWidth, c.clientHeight], u = [(o[0] / 2 - M.v.x) / M.v.k, (o[1] / 2 - M.v.y) / M.v.k];
    fit(); if (!(z > 1.01)) return; const k = M.fit * z; M.v = { k, x: c.clientWidth / 2 - u[0] * k, y: c.clientHeight / 2 - u[1] * k }; clamp();
  }
  function zoom(x, y, f) { const k = Math.min(Math.max(M.v.k * f, M.fit), M.fit * 12), r = k / M.v.k; M.v = { k, x: x - (x - M.v.x) * r, y: y - (y - M.v.y) * r }; clamp(); }
  function clamp() { const c = $('#mcv'), w = M.im.naturalWidth * M.v.k, h = M.im.naturalHeight * M.v.k, f = (p, s, W) => s <= W ? (W - s) / 2 : Math.min(0, Math.max(W - s, p)); M.v.x = f(M.v.x, w, c.clientWidth); M.v.y = f(M.v.y, h, c.clientHeight); }
  function lines(x, at, s) {
    for (const k of ['canopy', 'trunk', 'ref']) {
      const l = cur()[k]; if (!l || !l.length) continue; const on = k === M.mode, q = l.map(at);
      if (q[1]) for (const [c, w] of [['#000b', 5], [KIND[k].color, 2.5]]) { x.strokeStyle = c; x.lineWidth = w * s; x.beginPath(); x.moveTo(...q[0]); x.lineTo(...q[1]); x.stroke(); }
      for (const [a, b] of q) for (const [c, w] of [['#000b', 5], [KIND[k].color, 2.5]]) { x.strokeStyle = c; x.lineWidth = w * s; x.beginPath(); x.arc(a, b, (on ? 13 : 5) * s, 0, 7); x.stroke(); if (on) { x.beginPath(); x.moveTo(a - 4 * s, b); x.lineTo(a + 4 * s, b); x.moveTo(a, b - 4 * s); x.lineTo(a, b + 4 * s); x.stroke(); } }
    }
  }
  function draw() {
    const c = $('#mcv'), x = c.getContext('2d'); x.setTransform(M.dpr, 0, 0, M.dpr, 0, 0); x.clearRect(0, 0, c.width, c.height);
    x.drawImage(M.im, M.v.x, M.v.y, M.im.naturalWidth * M.v.k, M.im.naturalHeight * M.v.k); lines(x, scr, 1);
    const L = $('#mlens'), p = M.drag && cur()[M.mode][M.drag.n]; L.hidden = !p; if (!p) return;
    // แว่นขยายอยู่ฝั่งตรงข้ามนิ้ว จะได้เห็นจุดที่นิ้วบัง
    const [sx] = scr(p), z = Math.max(M.v.k * 3, .9) * 2, g = L.getContext('2d'); L.classList.toggle('right', sx < c.clientWidth / 2);
    const ox = 130 - p[0] * M.im.naturalWidth * z, oy = 130 - p[1] * M.im.naturalHeight * z;
    g.fillStyle = '#16211b'; g.fillRect(0, 0, 260, 260); g.drawImage(M.im, ox, oy, M.im.naturalWidth * z, M.im.naturalHeight * z);
    lines(g, q => [q[0] * M.im.naturalWidth * z + ox, q[1] * M.im.naturalHeight * z + oy], 2);
  }
  const pos = e => { const r = $('#mcv').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function down(e) {
    if (!M.im) return; e.preventDefault(); if (document.activeElement === $('#mlen')) $('#mlen').blur();
    const [x, y] = pos(e); try { $('#mcv').setPointerCapture(e.pointerId); } catch { } M.ptr.set(e.pointerId, [x, y]);
    if (M.ptr.size > 1) { undo(); M.drag = null; draw(); return; }
    const l = cur()[M.mode] || [], w = M.im.naturalWidth * M.v.k, h = M.im.naturalHeight * M.v.k;
    // จุดยังไม่ครบ: กดตรงไหนวางตรงนั้นแล้วเลื่อนต่อได้ (ลำต้นแคบ จุดสองจุดอยู่ใกล้กันมาก) / ครบแล้ว: จับจุดที่ใกล้ที่สุด
    let best = l.length < 2 ? 10 : HIT; l.forEach((p, n) => { const [a, b] = scr(p), d = Math.hypot(a - x, b - y); if (d < best) { best = d; M.drag = { n, dx: a - x, dy: b - y }; } });
    if (!M.drag && l.length < 2 && x >= M.v.x && y >= M.v.y && x <= M.v.x + w && y <= M.v.y + h) { cur()[M.mode] = [...l, img(x, y)]; M.drag = { n: l.length, dx: 0, dy: 0, fresh: true }; changed(M.mode); return; }
    draw();
  }
  // วางนิ้วที่สองเพื่อซูม: จุดที่เพิ่งเกิดจากนิ้วแรกไม่นับ
  function undo() { if (!M.drag || !M.drag.fresh) return; const m = cur(); m[M.mode].splice(M.drag.n, 1); if (!m[M.mode].length) delete m[M.mode]; M.drag = null; changed(M.mode); }
  function move(e) {
    const old = M && M.ptr.get(e.pointerId); if (!old) return; const [x, y] = pos(e);
    if (M.ptr.size === 2) {
      const o = [...M.ptr.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(old[0] - o[0], old[1] - o[1]), d1 = Math.hypot(x - o[0], y - o[1]);
      M.v.x += (x - old[0]) / 2; M.v.y += (y - old[1]) / 2; if (d0 > 0) zoom((x + o[0]) / 2, (y + o[1]) / 2, d1 / d0); M.ptr.set(e.pointerId, [x, y]); draw(); return;
    }
    if (M.drag) { M.ptr.set(e.pointerId, [x, y]); cur()[M.mode][M.drag.n] = img(x + M.drag.dx, y + M.drag.dy); changed(M.mode); return; }
    M.v.x += x - old[0]; M.v.y += y - old[1]; clamp(); M.ptr.set(e.pointerId, [x, y]); draw();
  }
  function up(e) {
    if (!M || !M.ptr.delete(e.pointerId)) return;
    if (e.type === 'pointercancel') undo();
    M.drag = null; draw();
  }
  return { open, zoomed: () => M ? M.v.k / M.fit : 0 };
})();
