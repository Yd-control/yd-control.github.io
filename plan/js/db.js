// طبقة قاعدة البيانات: Firebase (الإنتاج) + محاكي محلي للاختبار فقط (?mock=1)
import { firebaseConfig as FILE_CONFIG } from './config.js?v=21';

const FB = 'https://www.gstatic.com/firebasejs/10.14.1/';
const DOMAIN = 'alkhalil-plan.app';
export const pinToPassword = (pin) => 'kp!' + String(pin);
export const PIN_RE = /^[A-Za-z0-9]{5}$/;
export const USER_RE = /^[a-z0-9_]{3,20}$/;

export function getConfig() {
  if (FILE_CONFIG && FILE_CONFIG.apiKey) return FILE_CONFIG;
  try { const c = JSON.parse(localStorage.getItem('kp_fb_config') || 'null'); if (c && c.apiKey) return c; } catch (e) {}
  return null;
}
export const isMock = () => new URLSearchParams(location.search).has('mock');

/* ===================== Firebase ===================== */
class FirebaseBackend {
  constructor(cfg) { this.cfg = cfg; this.mode = 'firebase'; }
  async init() {
    const [app, auth, fs] = await Promise.all([
      import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
    this.m = { ...app, ...auth, ...fs };
    const m = this.m;
    this.app = m.initializeApp(this.cfg);
    this.auth = m.getAuth(this.app);
    try { await m.setPersistence(this.auth, m.browserLocalPersistence); } catch (e) {}
    try {
      this.db = m.initializeFirestore(this.app, { localCache: m.persistentLocalCache({ tabManager: m.persistentMultipleTabManager() }) });
    } catch (e) { this.db = m.getFirestore(this.app); }
  }
  ref(path) { const p = path.split('/'); return p.length % 2 ? this.m.collection(this.db, ...p) : this.m.doc(this.db, ...p); }
  onAuth(cb) { return this.m.onAuthStateChanged(this.auth, (u) => cb(u ? { uid: u.uid } : null)); }
  async lookupLogin(username) { const s = await this.m.getDoc(this.ref('logins/' + username)); return s.exists() ? s.data() : null; }
  async signIn(username, pin) {
    const l = await this.lookupLogin(username);
    if (!l) throw new Error('اسم المستخدم غير مسجل');
    try { await this.m.signInWithEmailAndPassword(this.auth, l.email, pinToPassword(pin)); }
    catch (e) {
      if (String(e.code).includes('too-many')) throw new Error('محاولات كثيرة خاطئة. انتظر قليلاً ثم أعد المحاولة');
      throw new Error('رمز PIN غير صحيح');
    }
  }
  signOut() { return this.m.signOut(this.auth); }
  // إنشاء حساب لمستخدم آخر دون إخراج المدير من جلسته (تطبيق ثانوي)
  async createAccount(username, pin, version = 0) {
    const m = this.m;
    const sec = m.initializeApp(this.cfg, 'secondary-' + Date.now());
    const sauth = m.getAuth(sec);
    const email = version ? `${username}.r${version}@${DOMAIN}` : `${username}@${DOMAIN}`;
    try {
      const cred = await m.createUserWithEmailAndPassword(sauth, email, pinToPassword(pin));
      await m.signOut(sauth);
      return { uid: cred.user.uid, email };
    } catch (e) {
      if (String(e.code).includes('email-already-in-use')) throw new Error('اسم المستخدم مستخدم سابقاً');
      throw e;
    } finally { try { await m.deleteApp(sec); } catch (e) {} }
  }
  async createOwnAccount(username, pin) {
    const email = `${username}@${DOMAIN}`;
    const cred = await this.m.createUserWithEmailAndPassword(this.auth, email, pinToPassword(pin));
    return { uid: cred.user.uid, email };
  }
  async changeMyPin(oldPin, newPin) {
    const u = this.auth.currentUser; const m = this.m;
    const cred = m.EmailAuthProvider.credential(u.email, pinToPassword(oldPin));
    await m.reauthenticateWithCredential(u, cred);
    await m.updatePassword(u, pinToPassword(newPin));
  }
  subscribe(col, cb, err) {
    return this.m.onSnapshot(this.ref(col), (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), err);
  }
  async get(path) { const s = await this.m.getDoc(this.ref(path)); return s.exists() ? { id: s.id, ...s.data() } : null; }
  async list(path) { const s = await this.m.getDocs(this.ref(path)); return s.docs.map((d) => ({ id: d.id, ...d.data() })); }
  set(path, data, merge = true) { return this.m.setDoc(this.ref(path), clean(data), { merge }); }
  newId(col) { return this.m.doc(this.ref(col)).id; }
  del(path) { return this.m.deleteDoc(this.ref(path)); }
  async batch(ops) { // ops: [{op:'set'|'del', path, data, merge}]
    for (let i = 0; i < ops.length; i += 400) {
      const b = this.m.writeBatch(this.db);
      for (const o of ops.slice(i, i + 400)) {
        if (o.op === 'del') b.delete(this.ref(o.path)); else b.set(this.ref(o.path), clean(o.data), { merge: o.merge !== false });
      }
      await b.commit();
    }
  }
}

/* ===================== محاكي محلي (للاختبار فقط) ===================== */
class MockBackend {
  constructor() { this.mode = 'mock'; this.subs = []; this.authCbs = []; }
  async init() {
    this.data = JSON.parse(localStorage.getItem('kp_mock_db') || '{}');
    this.accounts = JSON.parse(localStorage.getItem('kp_mock_acc') || '{}');
    this.user = JSON.parse(localStorage.getItem('kp_mock_user') || 'null');
  }
  persist() {
    localStorage.setItem('kp_mock_db', JSON.stringify(this.data));
    localStorage.setItem('kp_mock_acc', JSON.stringify(this.accounts));
    localStorage.setItem('kp_mock_user', JSON.stringify(this.user));
  }
  emit() { for (const s of this.subs) s.cb(this._col(s.col)); }
  _col(col) {
    const pre = col + '/'; const n = col.split('/').length + 1; const out = [];
    for (const k in this.data) if (k.startsWith(pre) && k.split('/').length === n) out.push({ id: k.split('/').pop(), ...JSON.parse(JSON.stringify(this.data[k])) });
    return out;
  }
  onAuth(cb) { this.authCbs.push(cb); setTimeout(() => cb(this.user), 0); return () => {}; }
  _setUser(u) { this.user = u; this.persist(); this.authCbs.forEach((c) => c(u)); }
  async lookupLogin(username) { return this.data['logins/' + username] || null; }
  async signIn(username, pin) {
    const l = await this.lookupLogin(username); if (!l) throw new Error('اسم المستخدم غير مسجل');
    const a = this.accounts[l.email]; if (!a || a.pw !== pinToPassword(pin)) throw new Error('رمز PIN غير صحيح');
    this._setUser({ uid: a.uid });
  }
  async signOut() { this._setUser(null); }
  async createAccount(username, pin, version = 0) {
    const email = version ? `${username}.r${version}@${DOMAIN}` : `${username}@${DOMAIN}`;
    if (this.accounts[email]) throw new Error('اسم المستخدم مستخدم سابقاً');
    const uid = 'u' + Math.random().toString(36).slice(2, 12);
    this.accounts[email] = { uid, pw: pinToPassword(pin) }; this.persist(); return { uid, email };
  }
  async createOwnAccount(username, pin) { const r = await this.createAccount(username, pin); this._setUser({ uid: r.uid }); return r; }
  async changeMyPin(oldPin, newPin) {
    const e = Object.entries(this.accounts).find(([, a]) => a.uid === this.user.uid);
    if (!e || e[1].pw !== pinToPassword(oldPin)) throw new Error('رمز PIN الحالي غير صحيح');
    e[1].pw = pinToPassword(newPin); this.persist();
  }
  subscribe(col, cb) { const s = { col, cb }; this.subs.push(s); setTimeout(() => cb(this._col(col)), 0); return () => { this.subs = this.subs.filter((x) => x !== s); }; }
  async get(path) { const d = this.data[path]; return d ? { id: path.split('/').pop(), ...JSON.parse(JSON.stringify(d)) } : null; }
  async list(path) { return this._col(path); }
  async set(path, data, merge = true) { this.data[path] = merge ? { ...(this.data[path] || {}), ...clean(data) } : clean(data); this.persist(); this.emit(); }
  newId() { return Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4); }
  async del(path) { delete this.data[path]; this.persist(); this.emit(); }
  async batch(ops) {
    for (const o of ops) { if (o.op === 'del') delete this.data[o.path]; else this.data[o.path] = o.merge === false ? clean(o.data) : { ...(this.data[o.path] || {}), ...clean(o.data) }; }
    this.persist(); this.emit();
  }
}

function clean(o) { // إزالة undefined (Firestore يرفضها)
  if (Array.isArray(o)) return o.map(clean);
  if (o && typeof o === 'object' && !(o instanceof Date)) { const r = {}; for (const k in o) if (o[k] !== undefined) r[k] = clean(o[k]); return r; }
  return o;
}

export async function createBackend() {
  let b;
  if (isMock()) b = new MockBackend();
  else { const cfg = getConfig(); if (!cfg) return null; b = new FirebaseBackend(cfg); }
  await b.init();
  return b;
}
