const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const MAX_PHOTOS = 4, DRAFT = 'jt-draft', CUR = 'jt-project';
const COMMON = ['ประดู่', 'สัก', 'ยางนา', 'มะม่วง', 'จามจุรี', 'หางนกยูง', 'นนทรี', 'ตะแบก', 'ไทร', 'พะยอม', 'ตะเคียน', 'มะขาม', 'ขนุน', 'อินทนิล', 'ราชพฤกษ์', 'สน', 'มะพร้าว', 'ยูคาลิปตัส', 'สะเดา', 'โพธิ์'];
const I = {
  tree: '<path d="M12 21v-8M12 16l-3-3M12 14.5l2.5-2.5"/><path d="M12 3a5 5 0 0 0-4.8 3.7A4.5 4.5 0 0 0 8 15.6h8a4.5 4.5 0 0 0 .8-8.9A5 5 0 0 0 12 3z"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/>',
  job: '<path d="M5 4h14v17H5zM9 2.5h6v3H9zM8.5 10h7M8.5 14h7M8.5 18h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', cam: '<path d="M3 7.5h4l1.5-2.5h7L17 7.5h4V19H3z"/><circle cx="12" cy="13" r="3.6"/>',
  pics: '<path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5"/><circle cx="16" cy="9" r="1.2"/>',
  gps: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.2"/>',
  ruler: '<path d="M2.5 16 16 2.5 21.5 8 8 21.5zM6 12.5l2 2M9 9.5l3 3M12 6.5l2 2"/>',
  find: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', down: '<path d="m6 9 6 6 6-6"/>', back: '<path d="m15 5-7 7 7 7"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

const S = { tab: 'list', projects: [], job: null, trees: [], q: '', draft: null, layout: 'table', busy: false, file: null };

/* ---------- ทั่วไป ---------- */
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function ask(title, text, yes, danger) {
  const d = $('#dlg'); d.className = 'ask';
  d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="two"><button class="btn line" value="0">ยกเลิก</button><button class="btn ${danger ? 'red' : ''}" value="1" id="dlgYes">${esc(yes)}</button></div>`;
  d.returnValue = ''; d.showModal();
  return new Promise(ok => {
    d.onclick = e => { const b = e.target.closest('button'); if (b) d.close(b.value); else if (e.target === d) d.close('0'); };
    d.onclose = () => ok(d.returnValue === '1');
  });
}
const num = s => { s = String(s ?? '').replace(/[,\s]/g, ''); if (!s) return null; return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const missing = t => [t.n == null && 'พิกัด', !t.species && 'ชื่อต้นไม้', t.trunk == null && 'ลำต้น', t.canopy == null && 'พุ่ม', !t.photos.length && 'รูป'].filter(Boolean);
// สัญลักษณ์ต้นไม้ในแปลน: วงพุ่มกับลำต้นตามสัดส่วนจริง
function symbol(canopy, d, box = 100) {
  const R = 42, has = canopy > 0, r = has && d ? Math.min(R, Math.max(1.6, d / 100 / canopy * R)) : 3;
  const p = a => `${(50 + Math.cos(a) * R * .93).toFixed(1)} ${(50 + Math.sin(a) * R * .93).toFixed(1)}`;
  const lobes = 'M' + p(0) + Array.from({ length: 10 }, (_, i) => `A14 14 0 0 1 ${p((i + 1) * Math.PI / 5)}`).join('');
  return `<svg class="sym ${has ? '' : 'empty'}" viewBox="0 0 100 100" width="${box}" height="${box}" aria-hidden="true"><path class="cn" d="${lobes}Z"/><path class="ax" d="M50 12v76M12 50h76"/><circle class="tr" cx="50" cy="50" r="${r}"/></svg>`;
}

/* ---------- หน้าจอ ---------- */
function render() {
  document.body.dataset.screen = S.draft ? 'edit' : S.tab;
  $('#tabs').innerHTML = [['list', 'tree', 'ต้นไม้'], ['export', 'share', 'ส่งออก'], ['job', 'job', 'ข้อมูลงาน']].map(([k, i, n]) => `<button data-act="tab" data-k="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('');
  $('#view').innerHTML = S.draft ? editView() : { list: listView, export: exportView, job: jobView }[S.tab]();
  if (S.draft) { paintPhotos(); paintLive(); }
  scrollTo(0, 0);
}
function listView() {
  return `<header class="top"><button class="jobbtn" data-act="tab" data-k="job"><span>${esc(S.job.name)}</span>${ic('down')}</button>
    <p>${CRS[S.job.crs]}</p>
    ${S.trees.length ? `<label class="search">${ic('find')}<input id="q" type="search" placeholder="ค้นหารหัสหรือชื่อต้นไม้" value="${esc(S.q)}" aria-label="ค้นหา"></label>` : ''}</header>
    <div id="rows">${rows()}</div>
    <div class="dock"><button class="btn big orange" id="add" data-act="add">${ic('plus')}เพิ่มต้นไม้</button></div>`;
}
function rows() {
  if (!S.trees.length) return `<section class="hello">${symbol(6, 60, 190)}<h1>ยังไม่มีต้นไม้ในงานนี้</h1><p>กด “เพิ่มต้นไม้” เพื่อถ่ายรูปและบันทึกต้นแรก ข้อมูลเก็บอยู่ในเครื่องนี้ ใช้ได้แม้ไม่มีสัญญาณ</p><button class="btn line" id="sample" data-act="sample">ลองด้วยข้อมูลตัวอย่าง</button></section>`;
  const q = S.q.trim().toLowerCase(), ls = S.trees.filter(t => !q || (t.code + ' ' + t.species).toLowerCase().includes(q)).sort((a, b) => b.created - a.created);
  const bad = S.trees.filter(t => missing(t).length).length;
  return `<p class="sum"><b>${q ? `พบ ${ls.length} จาก ${S.trees.length}` : S.trees.length} ต้น</b>${bad ? `<span>ข้อมูลไม่ครบ ${bad} ต้น</span>` : ''}</p>
    <ul class="list">${ls.map(t => { const m = missing(t); return `<li><button data-act="open" data-id="${t.id}">
      ${t.photos[0] ? `<span class="ph"><img src="${t.photos[0].thumb}" alt="">${t.photos.length > 1 ? `<i>${t.photos.length}</i>` : ''}</span>` : `<span class="ph">${symbol(t.canopy, dia(t), 70)}</span>`}
      <span class="tx"><span class="l1"><b>${esc(t.code)}</b> ${esc(t.species)}</span>
      <span class="ne">${t.n == null ? '' : `N ${fmt(t.n, 3)}<br>E ${fmt(t.e, 3)}${t.gps != null ? ` <em>GPS ±${Math.ceil(t.gps)} ม.</em>` : ''}`}</span>
      <span class="sz">${[t.trunk != null && `รอบวง ${estMark(t, 'trunk')}${fmt(girth(t), 0)} ซม.`, t.canopy != null && `พุ่ม ${estMark(t, 'canopy')}${fmt(t.canopy, 1)} ม.`].filter(Boolean).join('  ·  ')}</span>
      ${m.length ? `<span class="miss">ขาด ${m.join(', ')}</span>` : ''}</span></button></li>`; }).join('')}</ul>${ls.length ? '' : '<p class="none">ไม่พบต้นไม้ที่ค้นหา</p>'}`;
}

/* ---------- เพิ่ม/แก้ไข ---------- */
const nextCode = () => {
  const last = [...S.trees].sort((a, b) => b.created - a.created)[0]; if (!last) return 'T-001';
  const m = last.code.match(/^(.*?)(\d+)$/); if (!m) return '';
  let n = +m[2], c; do { c = m[1] + String(++n).padStart(m[2].length, '0'); } while (S.trees.some(t => t.code === c)); return c;
};
function startDraft(t) {
  const f = t ? { code: t.code, species: t.species, n: t.n ?? '', e: t.e ?? '', trunk: t.trunk ?? '', canopy: t.canopy ?? '', trunkType: t.trunkType, gps: t.gps ?? null, est: { ...t.est } } : { code: nextCode(), species: '', n: '', e: '', trunk: '', canopy: '', trunkType: S.job.trunkType, gps: null, est: {} };
  for (const k of ['n', 'e']) if (typeof f[k] === 'number') f[k] = fmt(f[k], 3);
  S.draft = { id: t ? t.id : null, project: S.job.id, f, photos: t ? [...t.photos] : [], added: [], removed: [] };
  keep(); render();
}
// เก็บร่างทุกครั้งที่พิมพ์: iOS อาจปิดแอประหว่างเปิดกล้อง ข้อมูลที่กรอกต้องไม่หาย
const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(S.draft)); } catch { } };
const dropDraft = () => { S.draft = null; stopGPS(); localStorage.removeItem(DRAFT); };
function editView() {
  const { f, id } = S.draft, dec = S.job.crs === 'local' ? 'text' : 'decimal';
  const inp = (k, label, unit, mode = 'decimal') => `<label class="fld" for="f-${k}"><span>${label}</span><span class="box"><input id="f-${k}" data-f="${k}" inputmode="${mode}" value="${esc(f[k])}" autocomplete="off" autocapitalize="off" spellcheck="false">${unit ? `<i>${unit}</i>` : ''}</span></label>`;
  return `<header class="top slim"><button class="txt" data-act="cancel">${ic('back')}ยกเลิก</button><h1>${id ? 'แก้ไขต้นไม้' : 'เพิ่มต้นไม้'}</h1></header>
  <form class="form" id="form" novalidate>
    <div><div id="photos"></div>
    <input type="file" id="cam" accept="image/*" capture="environment" hidden><input type="file" id="lib" accept="image/*" multiple hidden></div>
    <section>${inp('code', 'ชื่อ / รหัส', '', 'text')}<p class="err" id="e-code"></p></section>
    <section><h2>พิกัด <small>${CRS[S.job.crs]}</small></h2><div class="two">${inp('n', 'N', 'ม.', dec)}${inp('e', 'E', 'ม.', dec)}</div>
      <p class="err" id="e-ne"></p><div id="ne-info"></div>
      ${S.job.crs === 'local' ? '' : `<button type="button" class="btn line" id="gps" data-act="gps">${ic('gps')}<span>ใช้ตำแหน่ง GPS ของมือถือ</span></button>`}</section>
    <section>${inp('species', 'ชื่อต้นไม้', '', 'text')}<div class="chips" id="chips"></div></section>
    <section><h2>ขนาด</h2><button type="button" class="btn line" id="meas" data-act="measure">${ic('ruler')}วัดจากรูป</button><div class="size"><div>
      <fieldset class="seg"><legend class="vh">วิธีวัดลำต้น</legend>${[['C', 'เส้นรอบวง'], ['D', 'Ø ลำต้น']].map(([v, n]) => `<label><input type="radio" name="tt" id="tt-${v}" value="${v}" ${f.trunkType === v ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
      ${inp('trunk', 'ขนาดลำต้น', 'ซม.')}<p class="hint" id="conv"></p><p class="hint warn" id="est-trunk"></p><p class="err" id="e-trunk"></p>
      ${inp('canopy', 'ขนาดพุ่ม (Ø เฉลี่ย)', 'ม.')}<p class="hint warn" id="est-canopy"></p><p class="err" id="e-canopy"></p></div><figure id="fig"></figure></div></section>
    ${id ? '<button type="button" class="btn del" id="del" data-act="del">ลบต้นไม้นี้</button>' : ''}
  </form>
  <div class="dock ${id ? '' : 'two'}">${id ? '' : '<button class="btn line" id="saveNext" data-act="saveNext">บันทึก + ต้นถัดไป</button>'}<button class="btn orange" id="save" data-act="save">บันทึก</button></div>`;
}
function paintPhotos() {
  const d = S.draft, full = d.photos.length >= MAX_PHOTOS;
  $('#photos').innerHTML = `${d.photos.length ? `<div class="pics">${d.photos.map((p, i) => `<button type="button" data-act="view" data-i="${i}"><img src="${p.thumb}" alt="รูปที่ ${i + 1}"></button>`).join('')}</div>` : ''}
    ${full ? `<p class="hint">ครบ ${MAX_PHOTOS} รูปแล้ว แตะรูปเพื่อดูหรือลบ</p>` : `<div class="two shoot"><button type="button" class="btn" id="bCam" data-act="cam">${ic('cam')}ถ่ายรูป</button><button type="button" class="btn line" id="bLib" data-act="lib">${ic('pics')}เลือกรูป</button></div>`}`;
}
function paintLive() {
  const f = S.draft.f, n = num(f.n), e = num(f.e), tk = num(f.trunk), cn = num(f.canopy), utm = S.job.crs !== 'local';
  $('#conv').textContent = tk > 0 ? f.trunkType === 'C' ? `เท่ากับ Ø ${fmt(tk / Math.PI, 1)} ซม.` : `เท่ากับเส้นรอบวง ${fmt(tk * Math.PI, 1)} ซม.` : '';
  for (const k of ['trunk', 'canopy']) $('#est-' + k).textContent = f.est && f.est[k] ? 'ค่าประมาณจากรูป' : '';
  $('#fig').innerHTML = symbol(cn, tk > 0 ? dia({ trunk: tk, trunkType: f.trunkType }) : 0, 112) + `<figcaption>${cn > 0 ? `พุ่ม ${fmt(cn, 1)} ม.` : 'มุมมองจากบน'}</figcaption>`;
  const inN = v => v >= 600000 && v <= 2300000, inE = v => v >= 100000 && v <= 900000;
  let h = f.gps != null ? `<p class="hint warn">พิกัดจาก GPS มือถือ คลาดเคลื่อนประมาณ ±${Math.ceil(f.gps)} ม. ถ้าต้องการความละเอียดให้กรอกค่าจากกล้องหรือ RTK</p>` : '';
  if (utm && n != null && e != null && !(inN(n) && inE(e))) h = inN(e) && inE(n) ? `<p class="hint warn">ค่า N กับ E น่าจะสลับกัน <button type="button" class="link" id="swap" data-act="swap">สลับให้</button></p>` : `<p class="hint warn">ค่านี้อยู่นอกช่วงพิกัด UTM ของประเทศไทย ตรวจอีกครั้งก่อนบันทึก</p>`;
  $('#ne-info').innerHTML = h;
  const used = [...new Set([...S.trees].sort((a, b) => b.created - a.created).map(t => t.species).filter(Boolean))], q = f.species.trim();
  $('#chips').innerHTML = [...new Set([...used, ...COMMON])].filter(s => s !== q && s.includes(q)).slice(0, 8).map(s => `<button type="button" data-act="sp" data-v="${esc(s)}">${esc(s)}</button>`).join('');
}
function setF(k, v) { S.draft.f[k] = v; const i = $('#f-' + k); if (i) i.value = v; }
async function addFiles(files) {
  const d = S.draft, room = MAX_PHOTOS - d.photos.length; let bad = 0;
  if (files.length > room) toast(`ใส่ได้อีก ${room} รูป (สูงสุด ${MAX_PHOTOS} รูปต่อต้น)`);
  for (const f of files.slice(0, room)) {
    let p; try { p = await Img.store(f); } catch (e) { console.warn(e); bad++; continue; }
    if (S.draft !== d) { await DB.delPhotos([p.id]); return; }
    d.photos.push(p); d.added.push(p.id); keep(); paintPhotos();
  }
  if (bad) toast(`เพิ่มรูปไม่สำเร็จ ${bad} รูป ตรวจพื้นที่ว่างในเครื่องหรือลองรูปอื่น`);
}
async function save(next) {
  if (S.busy) return;
  const d = S.draft, f = d.f, v = { n: num(f.n), e: num(f.e), trunk: num(f.trunk), canopy: num(f.canopy) }, code = f.code.trim();
  const er = {
    code: !code ? 'ใส่ชื่อหรือรหัสต้นไม้ก่อนบันทึก' : S.trees.some(t => t.id !== d.id && t.code === code) ? `มีรหัส ${code} ในงานนี้แล้ว` : '',
    ne: Number.isNaN(v.n) || Number.isNaN(v.e) ? 'N และ E ต้องเป็นตัวเลข' : (v.n == null) !== (v.e == null) ? 'ใส่ทั้ง N และ E หรือเว้นว่างทั้งคู่' : '',
    trunk: v.trunk != null && !(v.trunk > 0) ? 'ขนาดลำต้นต้องเป็นตัวเลขมากกว่า 0' : '', canopy: v.canopy != null && !(v.canopy > 0) ? 'ขนาดพุ่มต้องเป็นตัวเลขมากกว่า 0' : ''
  };
  for (const k in er) $('#e-' + k).textContent = er[k];
  const first = Object.keys(er).find(k => er[k]);
  if (first) { $('#f-' + (first === 'ne' ? 'n' : first)).focus(); $('#e-' + first).scrollIntoView({ block: 'center' }); return; }
  const old = S.trees.find(t => t.id === d.id);
  const t = { id: d.id || uid(), project: d.project, code, species: f.species.trim(), ...v, trunkType: f.trunkType, gps: f.gps, est: { trunk: !!(f.est && f.est.trunk && v.trunk != null), canopy: !!(f.est && f.est.canopy && v.canopy != null) }, photos: d.photos, created: old ? old.created : Date.now(), updated: Date.now() };
  S.busy = true;
  try { await DB.saveTree(t, d.removed); } catch (e) { console.error(e); toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม ข้อมูลยังอยู่ในหน้านี้'); return; } finally { S.busy = false; }
  if (!d.id && S.job.trunkType !== f.trunkType) { S.job.trunkType = f.trunkType; await DB.put('projects', S.job); }
  dropDraft(); await reload(); toast(`บันทึก ${code} แล้ว`);
  next ? startDraft() : render();
}
async function cancelDraft() {
  const d = S.draft, touched = d.added.length || d.removed.length || d.dirty;
  if (touched && !await ask('ทิ้งข้อมูลที่แก้ไว้?', 'สิ่งที่กรอกและรูปที่เพิ่มในหน้านี้จะไม่ถูกบันทึก', 'ทิ้ง', true)) return;
  await DB.delPhotos(d.added); dropDraft(); render();
}

/* GPS: อ่านต่อเนื่องสูงสุด 15 วินาที ใช้ค่าที่แม่นที่สุด */
let gpsW = null, gpsT, gpsDone;
function stopGPS() { if (gpsW != null) navigator.geolocation.clearWatch(gpsW); gpsW = null; clearTimeout(gpsT); }
function gps() {
  if (gpsW != null) { gpsDone(); return; }
  if (!navigator.geolocation || !isSecureContext) { toast('GPS ใช้ได้เมื่อเปิดแอปผ่าน https เท่านั้น กรอกพิกัดเองได้'); return; }
  const lab = $('#gps span'), d = S.draft; let best = null;
  gpsDone = msg => {
    stopGPS(); if (S.draft !== d) return; lab.textContent = 'ใช้ตำแหน่ง GPS ของมือถือ';
    if (!best) { toast(msg || 'ยังหาตำแหน่งไม่ได้ ลองใหม่ในที่โล่ง'); return; }
    const u = Geo.utm(best.latitude, best.longitude, +S.job.crs);
    setF('n', fmt(u.n, 3)); setF('e', fmt(u.e, 3)); d.f.gps = best.accuracy; d.dirty = true; keep(); paintLive();
  };
  lab.textContent = 'กำลังหาตำแหน่ง...';
  gpsW = navigator.geolocation.watchPosition(p => { if (!best || p.coords.accuracy < best.accuracy) best = p.coords; lab.textContent = `±${Math.ceil(best.accuracy)} ม. แตะเพื่อใช้ค่านี้`; if (best.accuracy <= 4) gpsDone(); },
    e => gpsDone(e.code === 1 ? 'ไม่ได้รับอนุญาตให้ใช้ตำแหน่ง เปิดได้ที่ การตั้งค่า > ความเป็นส่วนตัว > บริการหาตำแหน่ง' : null), { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  gpsT = setTimeout(() => gpsDone(), 15000);
}
function measure() {
  const d = S.draft;
  if (!d.photos.length) { toast('ถ่ายรูปต้นไม้พร้อมไม้สตาฟที่ตั้งชิดต้นก่อน'); $('#photos').scrollIntoView({ block: 'center' }); return; }
  return Measure.open(d, r => {
    if (S.draft !== d) return; d.f.est ||= {};
    if (r.trunk) { setF('trunk', fmt(r.trunk * 100 * (d.f.trunkType === 'C' ? Math.PI : 1), 1)); d.f.est.trunk = true; }
    if (r.canopy) { setF('canopy', fmt(r.canopy, 2)); d.f.est.canopy = true; }
    d.dirty = true; keep(); paintLive();
  });
}
async function viewPhoto(i) {
  const p = S.draft.photos[i], b = await Img.blob(p.id), url = b ? URL.createObjectURL(b) : p.thumb, d = $('#dlg'); d.className = 'photo';
  d.innerHTML = `<img src="${url}" alt="รูปที่ ${i + 1}"><div class="two"><button class="btn line" value="x">ปิด</button><button class="btn red" id="phDel" value="del">ลบรูปนี้</button></div>`;
  d.returnValue = ''; d.showModal(); d.onclick = e => { const x = e.target.closest('button'); if (x) d.close(x.value); };
  d.onclose = () => {
    URL.revokeObjectURL(url); if (d.returnValue !== 'del') return; const r = S.draft; r.photos.splice(i, 1);
    if (r.added.includes(p.id)) { r.added = r.added.filter(x => x !== p.id); DB.delPhotos([p.id]); } else r.removed.push(p.id);
    r.dirty = true; keep(); paintPhotos();
  };
}

/* ---------- ส่งออก ---------- */
function exportView() {
  const n = S.trees.length, bad = S.trees.filter(t => missing(t).length).sort(byCode);
  return `<header class="top"><h1>ส่งออกรายงาน</h1><p>${esc(S.job.name)} · ${n} ต้น</p></header><div class="form">
  ${n ? `<section><h2>รูปแบบ</h2><div class="lay">${[['table', 'ตารางรวม', 'ทุกต้นในตารางเดียว ใช้รูปแรกของแต่ละต้น'], ['pages', 'หน้าละต้น', 'รูปใหญ่ครบทุกรูป พร้อมข้อมูลของต้นนั้น']].map(([k, t, s]) => `<label><input type="radio" name="lay" id="lay-${k}" value="${k}" ${S.layout === k ? 'checked' : ''}><span><i class="pv ${k}">${'<b></b>'.repeat(k === 'table' ? 6 : 3)}</i><strong>${t}</strong><small>${s}</small></span></label>`).join('')}</div></section>
  ${bad.length ? `<section><h2>ข้อมูลไม่ครบ ${bad.length} ต้น</h2><p class="hint">ส่งออกได้เลย ช่องที่ว่างจะแสดงเป็นขีด</p><ul class="bad">${bad.slice(0, 6).map(t => `<li><button data-act="open" data-id="${t.id}"><b>${esc(t.code)}</b><span>ขาด ${missing(t).join(', ')}</span></button></li>`).join('')}</ul>${bad.length > 6 ? `<p class="hint">และอีก ${bad.length - 6} ต้น</p>` : ''}</section>` : ''}
  <section id="out">${outView()}</section>` : '<p class="none">ยังไม่มีต้นไม้ให้ส่งออก เพิ่มต้นไม้อย่างน้อย 1 ต้นก่อน</p>'}</div>`;
}
function outView() {
  const f = S.file, can = f && navigator.canShare && navigator.canShare({ files: [f] });
  return `${f ? `<div class="file"><b>${esc(f.name)}</b><small>${(f.size / 1048576).toFixed(2)} MB พร้อมแล้ว</small>${can ? `<button class="btn orange" id="share" data-act="share">${ic('share')}แชร์ / บันทึกลงไฟล์</button>` : ''}<button class="btn ${can ? 'line' : 'orange'}" id="dl" data-act="dl">ดาวน์โหลด</button></div>` : ''}
  <div class="two"><button class="btn" id="xpdf" data-act="make" data-k="pdf">สร้าง PDF</button><button class="btn" id="xdocx" data-act="make" data-k="docx">สร้าง DOCX</button></div><p class="hint" id="prog"></p>`;
}
async function make(kind) {
  if (S.busy) return; S.busy = true; S.file = null; $('#out').innerHTML = outView();
  const job = S.job, n = S.trees.length, pr = $('#prog'); document.querySelectorAll('#out button, .lay input').forEach(b => b.disabled = true); pr.textContent = 'กำลังเตรียมเอกสาร...';
  let msg = '', file = null;
  try { file = await Report.make(kind, job, S.trees, S.layout, i => { pr.textContent = `กำลังใส่ข้อมูล ${i} / ${n} ต้น`; }); } catch (e) { console.error(e); msg = 'สร้างเอกสารไม่สำเร็จ: ' + e.message; }
  S.busy = false;
  if (S.tab === 'export' && !S.draft && S.job === job && $('#out')) { S.file = file; document.querySelectorAll('.lay input').forEach(b => b.disabled = false); $('#out').innerHTML = outView(); $('#prog').textContent = msg; $('#out').scrollIntoView({ block: 'end' }); }
}
function download(f) { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

/* ---------- ข้อมูลงาน ---------- */
function jobView() {
  const j = S.job, f = (k, n, type = 'text') => `<label class="fld" for="j-${k}"><span>${n}</span><span class="box"><input id="j-${k}" data-j="${k}" type="${type}" value="${esc(j[k])}" autocomplete="off"></span></label>`;
  return `<header class="top"><h1>ข้อมูลงาน</h1><p>ใช้เป็นหัวรายงาน บันทึกให้อัตโนมัติ</p></header><div class="form">
  <section>${f('name', 'ชื่อโครงการ')}${f('place', 'สถานที่')}${f('client', 'ผู้ว่าจ้าง')}${f('surveyor', 'ผู้สำรวจ')}${f('date', 'วันที่สำรวจ', 'date')}
  <label class="fld" for="j-crs"><span>ระบบพิกัด</span><span class="box"><select id="j-crs" data-j="crs">${Object.entries(CRS).map(([k, v]) => `<option value="${k}" ${j.crs === k ? 'selected' : ''}>${v}</option>`).join('')}</select>${ic('down')}</span></label>
  ${S.trees.some(t => t.n != null) ? '<p class="hint">ถ้าเปลี่ยนระบบพิกัด ค่า N/E ที่บันทึกไว้จะคงเดิม ไม่ถูกแปลง</p>' : ''}</section>
  <section><h2>งานทั้งหมด</h2><ul class="jobs">${S.projects.map(p => `<li><button data-act="pick" data-id="${p.id}" ${p.id === j.id ? 'aria-current="true"' : ''}><b>${esc(p.name)}</b><small>${thDate(p.date)}${p.id === j.id ? ' · กำลังใช้งาน' : ''}</small></button></li>`).join('')}</ul>
  <button class="btn line" id="newJob" data-act="newJob">${ic('plus')}สร้างงานใหม่</button></section>
  <button class="btn del" id="delJob" data-act="delJob">ลบงานนี้</button></div>`;
}
const newProject = (o = {}) => ({ id: uid(), name: 'งานใหม่', place: '', client: '', surveyor: 'JINGJAI SURVEY', date: today(), crs: S.job ? S.job.crs : '47', trunkType: 'C', created: Date.now(), ...o });
async function useProject(p) { S.job = p; S.q = ''; localStorage.setItem(CUR, p.id); await reload(); }
async function reload() { S.trees = await DB.trees(S.job.id); S.projects = (await DB.all('projects')).sort((a, b) => b.created - a.created); S.file = null; }
async function sample() {
  if (S.busy) return; S.busy = true;
  try {
    const p = newProject({ name: 'งานตัวอย่าง สำรวจต้นไม้ในสวน', place: 'ข้อมูลสมมติ ใช้ทดลองเท่านั้น' }), now = Date.now();
    await DB.put('projects', p);
    const D = [['T-001', 'จามจุรี', 1526412.318, 668204.771, 214, 11.5, null, [1, 4]], ['T-002', 'ประดู่', 1526418.905, 668211.402, 132, 7.2, null, [2]], ['T-003', 'มะม่วง', 1526425.66, 668198.14, 88, 5.4, 4.8, [3]], ['T-004', 'ยางนา', 1526431.027, 668220.583, 176, 8, null, [2, 1]], ['T-005', '', 1526440.212, 668215.936, 61, null, null, []]];
    for (const [i, [code, species, n, e, trunk, canopy, g, ph]] of D.entries()) {
      const photos = []; for (const k of ph) photos.push(await Img.store(new Blob([await Report.bin(`samples/${k}.jpg`)], { type: 'image/jpeg' })));
      await DB.put('trees', { id: uid(), project: p.id, code, species, n, e, trunk, canopy, trunkType: 'C', gps: g, photos, created: now + i, updated: now + i });
    }
    await useProject(p); render();
  } catch (e) { console.error(e); toast('ใส่ข้อมูลตัวอย่างไม่สำเร็จ'); } finally { S.busy = false; }
}

/* ---------- เหตุการณ์ ---------- */
const ACT = {
  tab: b => { S.tab = b.dataset.k; render(); }, add: () => startDraft(), open: b => startDraft(S.trees.find(t => t.id === b.dataset.id)), sample,
  cancel: cancelDraft, save: () => save(), saveNext: () => save(true), cam: () => $('#cam').click(), lib: () => $('#lib').click(), gps,
  measure, view: b => viewPhoto(+b.dataset.i), sp: b => { setF('species', b.dataset.v); S.draft.dirty = true; keep(); paintLive(); },
  swap: () => { const { n, e } = S.draft.f; setF('n', e); setF('e', n); S.draft.dirty = true; keep(); paintLive(); },
  del: async () => {
    const t = S.trees.find(x => x.id === S.draft.id);
    if (!await ask(`ลบ ${t.code}?`, 'ข้อมูลและรูปของต้นนี้จะถูกลบถาวร กู้คืนไม่ได้', 'ลบ', true)) return;
    await DB.delTrees([t]); await DB.delPhotos(S.draft.added); dropDraft(); await reload(); render(); toast(`ลบ ${t.code} แล้ว`);
  },
  make: b => make(b.dataset.k), dl: () => download(S.file),
  share: async () => { try { await navigator.share({ files: [S.file] }); } catch (e) { if (e.name !== 'AbortError') { console.warn(e); toast('เปิดหน้าต่างแชร์ไม่ได้ ใช้ปุ่มดาวน์โหลดแทน'); } } },
  pick: async b => { await useProject(S.projects.find(p => p.id === b.dataset.id)); S.tab = 'list'; render(); },
  newJob: async () => { const p = newProject(); await DB.put('projects', p); await useProject(p); render(); $('#j-name').select(); },
  delJob: async () => {
    if (!await ask(`ลบงาน “${S.job.name}”?`, `ต้นไม้ ${S.trees.length} ต้นพร้อมรูปทั้งหมดจะถูกลบถาวร กู้คืนไม่ได้`, 'ลบงาน', true)) return;
    await DB.delProject(S.job.id, S.trees); await pickStart(); render(); toast('ลบงานแล้ว');
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; e.preventDefault(); Promise.resolve(ACT[b.dataset.act](b)).catch(x => { console.error(x); toast('เกิดข้อผิดพลาด: ' + x.message); }); });
document.addEventListener('submit', e => { e.preventDefault(); document.activeElement.blur(); });
document.addEventListener('input', e => {
  const i = e.target, d = S.draft;
  if (i.id === 'q') { S.q = i.value; $('#rows').innerHTML = rows(); }
  else if (d && i.dataset.f) { d.f[i.dataset.f] = i.value; if (i.dataset.f === 'n' || i.dataset.f === 'e') d.f.gps = null; if (d.f.est) delete d.f.est[i.dataset.f]; d.dirty = true; keep(); paintLive(); }
  else if (d && i.name === 'tt') { { const v = num(d.f.trunk); if (d.f.est && d.f.est.trunk && v > 0 && d.f.trunkType !== i.value) setF('trunk', fmt(i.value === 'C' ? v * Math.PI : v / Math.PI, 1)); } d.f.trunkType = i.value; d.dirty = true; keep(); paintLive(); }
  else if (i.name === 'lay') { S.layout = i.value; S.file = null; $('#out').innerHTML = outView(); }
  else if (i.dataset.j) { S.job[i.dataset.j] = i.dataset.j === 'name' && !i.value.trim() ? 'ไม่มีชื่องาน' : i.value; S.file = null; DB.put('projects', S.job).catch(() => toast('บันทึกข้อมูลงานไม่สำเร็จ')); }
});
document.addEventListener('change', e => { if (e.target.type === 'file') { const fs = [...e.target.files]; e.target.value = ''; addFiles(fs); } });

async function pickStart() {
  const ps = (await DB.all('projects')).sort((a, b) => b.created - a.created); let p = ps.find(x => x.id === localStorage.getItem(CUR)) || ps[0];
  if (!p) { S.job = null; p = newProject({ name: 'งานสำรวจต้นไม้' }); await DB.put('projects', p); }
  await useProject(p);
}
(async () => {
  try {
    let d = null; try { d = JSON.parse(localStorage.getItem(DRAFT)); } catch { }
    if (d) { const p = await DB.get('projects', d.project); if (p) localStorage.setItem(CUR, p.id); else { d = null; localStorage.removeItem(DRAFT); } }
    await pickStart(); S.draft = d; render(); if (d) toast('กู้ข้อมูลที่กรอกค้างไว้ให้แล้ว');
  } catch (e) { console.error(e); $('#view').innerHTML = '<section class="hello"><h1>เปิดที่เก็บข้อมูลในเครื่องไม่ได้</h1><p>ปิดโหมดการเลือกชมส่วนตัวของ Safari แล้วเปิดแอปใหม่</p></section>'; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator && isSecureContext) {
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => toast('มีเวอร์ชันใหม่แล้ว ปิดแล้วเปิดแอปอีกครั้งเพื่อใช้งาน'));
    navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
  }
})();
