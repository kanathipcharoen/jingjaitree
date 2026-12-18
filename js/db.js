/* IndexedDB: projects / trees / photos (รูปเต็มแยกเก็บ รายการจึงเปิดเร็ว) */
const DB = {
  open() {
    return this.p ||= new Promise((ok, no) => {
      const q = indexedDB.open('jingjaitree', 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore('projects', { keyPath: 'id' });
        q.result.createObjectStore('trees', { keyPath: 'id' }).createIndex('project', 'project');
        q.result.createObjectStore('photos', { keyPath: 'id' });
      };
      q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
    });
  },
  // fn รับ object stores และคืน IDBRequest ได้ สำเร็จเมื่อ transaction เขียนลงดิสก์แล้วเท่านั้น
  async tx(stores, mode, fn) {
    const db = await this.open();
    return new Promise((ok, no) => {
      const t = db.transaction(stores, mode), r = fn(...stores.map(s => t.objectStore(s)));
      t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('บันทึกไม่สำเร็จ'));
    });
  },
  get: (s, id) => DB.tx([s], 'readonly', o => o.get(id)),
  all: s => DB.tx([s], 'readonly', o => o.getAll()),
  put: (s, v) => DB.tx([s], 'readwrite', o => o.put(v)),
  trees: pid => DB.tx(['trees'], 'readonly', o => o.index('project').getAll(pid)),
  delPhotos: ids => ids.length ? DB.tx(['photos'], 'readwrite', o => { ids.forEach(i => o.delete(i)); }) : null,
  saveTree: (tree, removed) => DB.tx(['trees', 'photos'], 'readwrite', (t, p) => { t.put(tree); removed.forEach(i => p.delete(i)); }),
  delTrees: trees => DB.tx(['trees', 'photos'], 'readwrite', (t, p) => { trees.forEach(x => { t.delete(x.id); x.photos.forEach(f => p.delete(f.id)); }); }),
  delProject: (id, trees) => DB.tx(['projects', 'trees', 'photos'], 'readwrite', (j, t, p) => { j.delete(id); trees.forEach(x => { t.delete(x.id); x.photos.forEach(f => p.delete(f.id)); }); })
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* รูปภาพ: รูปเต็มเก็บเป็น ArrayBuffer (JPEG) เพราะ Safari เคยมีปัญหากับ Blob ใน IndexedDB */
const Img = {
  async load(blob) {
    const url = URL.createObjectURL(blob), im = new Image();
    try { im.src = url; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  },
  draw(im, max, square) {
    const c = document.createElement('canvas'), W = im.naturalWidth, H = im.naturalHeight, m = Math.min(W, H);
    if (square) { c.width = c.height = Math.min(max, m); }
    else { const k = Math.min(1, max / Math.max(W, H)); c.width = Math.round(W * k); c.height = Math.round(H * k); }
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    square ? x.drawImage(im, (W - m) / 2, (H - m) / 2, m, m, 0, 0, c.width, c.height) : x.drawImage(im, 0, 0, c.width, c.height);
    return c;
  },
  bytes: (c, q) => new Promise((ok, no) => c.toBlob(b => b ? b.arrayBuffer().then(ok, no) : no(new Error('แปลงรูปไม่สำเร็จ')), 'image/jpeg', q)),
  async store(file) {
    const im = await this.load(file), id = uid();
    const thumb = this.draw(im, 216, true).toDataURL('image/jpeg', .72);
    await DB.put('photos', { id, buf: await this.bytes(this.draw(im, 1600), .82) });
    return { id, thumb };
  },
  async blob(id) { const p = await DB.get('photos', id); return p && new Blob([p.buf], { type: 'image/jpeg' }); },
  async forReport(id, max, square) {
    const b = await this.blob(id); if (!b) return null;
    const c = this.draw(await this.load(b), max, square);
    return { buf: await this.bytes(c, .8), w: c.width, h: c.height };
  }
};
