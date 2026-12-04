require('dotenv').config();
const express = require('express'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const multer = require('multer'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');

const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const BASE = process.env.DATA_DIR || __dirname; // set DATA_DIR to a persistent disk when hosting
const DATA = path.join(BASE, 'data'), DB = path.join(DATA, 'db.json'), UP = path.join(BASE, 'uploads');
fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(UP, { recursive: true });

/* ---------- tiny JSON database ---------- */
const seed = {
  biz: {
    name: 'The Nail Boutique Shivu', tag: '', artist: "Hi, I'm the artist behind the studio",
    about: "What began as painting my friends' nails has grown into a studio devoted to detail, creativity and care. Every set is designed around you, using premium products and hygienic tools.",
    phone: '+91 90815 31226', wa: '919081531226',
    ig: 'https://www.instagram.com/the_nail_boutique_shivu?dmpr=MWxhM2k4ZXVicXFydQ=='
  },
  services: [
    { id: 's0', name: 'Gel Polish on Natural Nails', price: 200, price2: 400, desc: 'Glossy, long-lasting gel colour on your natural nails.', style: 'Classic', img: 'assets/n8.jpg' },
    { id: 's1', name: 'Temporary Extension', price: 350, price2: 700, desc: 'Temporary extension with art on two fingers only.', style: 'Classic', img: 'assets/n7.jpg' },
    { id: 's2', name: 'Cat Eye', price: 400, price2: 800, desc: 'Shimmering magnetic cat-eye gel finish.', style: 'Classic', img: 'assets/n3.jpg' },
    { id: 's3', name: 'Gel Extension', price: 450, price2: 900, desc: 'Strong, natural-looking gel extensions.', style: 'Classic', img: 'assets/p1.jpg' },
    { id: 's4', name: 'Gel Polish with Nail Art', price: 150, price2: 300, desc: 'Gel polish on natural nails with hand-painted art.', style: 'Classic', img: 'assets/p3.jpg' }
  ], gallery: [{ id: 'p1', cat: 'Custom', img: 'assets/p1.jpg' }, { id: 'p3', cat: 'Custom', img: 'assets/p3.jpg' }, { id: 'n1', cat: 'Custom', img: 'assets/n1.jpg' }, { id: 'n2', cat: 'French', img: 'assets/n2.jpg' }, { id: 'n3', cat: 'Chrome', img: 'assets/n3.jpg' }, { id: 'n4', cat: 'Custom', img: 'assets/n4.jpg' }, { id: 'n5', cat: 'French', img: 'assets/n5.jpg' }, { id: 'n6', cat: 'Custom', img: 'assets/n6.jpg' }, { id: 'n7', cat: 'Bridal', img: 'assets/n7.jpg' }, { id: 'n8', cat: 'Classic', img: 'assets/n8.jpg' }], bookings: [],
  pwHash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin123', 10)
};
let db = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, 'utf8')) : seed;
const save = () => { fs.writeFileSync(DB + '.tmp', JSON.stringify(db, null, 2)); fs.renameSync(DB + '.tmp', DB); };
if (db.biz && db.biz.wa === '919999999999') { db.biz.wa = '919081531226'; db.biz.phone = '+91 90815 31226'; } // replace old placeholder number in an existing db.json
save();
const uid = () => crypto.randomBytes(6).toString('hex');
const str = (v, n = 500) => String(v ?? '').trim().slice(0, n);
const rmFile = url => { if (url && url.startsWith('/uploads/')) fs.unlink(path.join(UP, path.basename(url)), () => {}); };

/* ---------- uploads ---------- */
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({ destination: UP, filename: (q, f, cb) => cb(null, uid() + Date.now() + EXT[f.mimetype]) }),
  limits: { fileSize: 8 * 1024 * 1024, files: 20 },
  fileFilter: (q, f, cb) => cb(EXT[f.mimetype] ? null : new Error('Only JPG, PNG or WebP images allowed'), !!EXT[f.mimetype])
});

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
app.use((q, r, n) => { r.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' }); n(); });
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(UP, { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/admin', (q, r) => r.sendFile(path.join(__dirname, 'public', 'admin.html')));

/* simple in-memory rate limiter */
const hits = new Map();
const limit = (max, ms) => (q, r, n) => {
  const k = q.ip + q.path, t = Date.now(), a = (hits.get(k) || []).filter(x => t - x < ms);
  if (a.length >= max) return r.status(429).json({ error: 'Too many requests, try again later' });
  a.push(t); hits.set(k, a); n();
};

/* ---------- public API ---------- */
app.get('/api/site', (q, r) => r.json({ biz: db.biz, services: db.services, gallery: db.gallery }));

app.post('/api/bookings', limit(10, 15 * 60 * 1000), (q, r) => {
  const b = q.body || {}, s = db.services.find(x => x.id === b.serviceId);
  const name = str(b.name, 80), mobile = str(b.mobile, 20);
  if (name.length < 2 || !/^[0-9+\-\s]{10,15}$/.test(mobile) || !s || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !/^\d{2}:\d{2}$/.test(b.time))
    return r.status(400).json({ error: 'Please check your booking details' });
  db.bookings.unshift({ id: uid(), name, mobile, service: s.name, price: s.price, date: b.date, time: b.time, msg: str(b.msg), status: 'Pending', createdAt: new Date().toISOString() });
  save(); r.json({ ok: true });
});

/* ---------- admin API ---------- */
app.post('/api/admin/login', limit(8, 15 * 60 * 1000), async (q, r) => {
  const ok = await bcrypt.compare(str(q.body?.password, 200), db.pwHash);
  if (!ok) return r.status(401).json({ error: 'Wrong password' });
  r.json({ token: jwt.sign({ admin: true }, SECRET, { expiresIn: '8h' }) });
});

const auth = (q, r, n) => {
  try { jwt.verify((q.headers.authorization || '').replace('Bearer ', ''), SECRET); n(); }
  catch { r.status(401).json({ error: 'Unauthorized' }); }
};
const admin = express.Router(); admin.use(auth);

admin.put('/biz', (q, r) => {
  for (const k of ['name', 'tag', 'artist', 'about', 'phone', 'wa', 'ig']) if (k in q.body) db.biz[k] = str(q.body[k], k === 'about' ? 2000 : 300);
  db.biz.wa = db.biz.wa.replace(/\D/g, '');
  if (!/^https:\/\//.test(db.biz.ig)) return r.status(400).json({ error: 'Instagram link must start with https://' });
  save(); r.json(db.biz);
});

admin.post('/services', upload.single('image'), (q, r) => {
  const price = Number(q.body.price);
  if (!str(q.body.name) || !(price >= 0)) return r.status(400).json({ error: 'Name and price are required' });
  const s = { id: uid(), name: str(q.body.name, 80), price, price2: Math.max(0, Number(q.body.price2) || 0), desc: str(q.body.desc, 200), style: 'Classic', img: q.file ? '/uploads/' + q.file.filename : '' };
  db.services.push(s); save(); r.json(s);
});
admin.put('/services/:id', upload.single('image'), (q, r) => {
  const s = db.services.find(x => x.id === q.params.id); if (!s) return r.status(404).json({ error: 'Not found' });
  if ('name' in q.body) s.name = str(q.body.name, 80) || s.name;
  if ('price' in q.body && Number(q.body.price) >= 0) s.price = Number(q.body.price);
  if ('price2' in q.body) s.price2 = Math.max(0, Number(q.body.price2) || 0);
  if ('desc' in q.body) s.desc = str(q.body.desc, 200);
  if (q.file) { rmFile(s.img); s.img = '/uploads/' + q.file.filename; }
  save(); r.json(s);
});
admin.delete('/services/:id', (q, r) => {
  const s = db.services.find(x => x.id === q.params.id);
  if (s) { rmFile(s.img); db.services = db.services.filter(x => x !== s); save(); }
  r.json({ ok: true });
});

admin.post('/gallery', upload.array('images', 20), (q, r) => {
  const cat = str(q.body.cat, 30) || 'Classic';
  const add = (q.files || []).map(f => ({ id: uid(), cat, img: '/uploads/' + f.filename }));
  db.gallery.unshift(...add); save(); r.json(add);
});
admin.delete('/gallery/:id', (q, r) => {
  const g = db.gallery.find(x => x.id === q.params.id);
  if (g) { rmFile(g.img); db.gallery = db.gallery.filter(x => x !== g); save(); }
  r.json({ ok: true });
});

admin.get('/bookings', (q, r) => r.json(db.bookings));
admin.patch('/bookings/:id', (q, r) => {
  const b = db.bookings.find(x => x.id === q.params.id);
  if (!b || !['Pending', 'Confirmed', 'Completed', 'Cancelled'].includes(q.body.status)) return r.status(400).json({ error: 'Invalid' });
  b.status = q.body.status; save(); r.json(b);
});
admin.delete('/bookings/:id', (q, r) => { db.bookings = db.bookings.filter(x => x.id !== q.params.id); save(); r.json({ ok: true }); });

admin.post('/password', async (q, r) => {
  const { current, next } = q.body || {};
  if (!(await bcrypt.compare(str(current, 200), db.pwHash))) return r.status(400).json({ error: 'Current password is wrong' });
  if (str(next, 200).length < 8) return r.status(400).json({ error: 'New password must be at least 8 characters' });
  db.pwHash = bcrypt.hashSync(next, 10); save(); r.json({ ok: true });
});
app.use('/api/admin', admin);

app.use((e, q, r, n) => r.status(400).json({ error: e.message || 'Something went wrong' }));
app.listen(PORT, () => console.log(`Studio running → http://localhost:${PORT}  (admin: /admin)`));
