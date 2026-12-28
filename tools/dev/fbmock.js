// 管理画面のスクリーンショット用の Firebase の偽物（メモリの中だけ）
export const OWNER = "owner@example.com";
const STORE = new Map();
const tnow = () => Date.now();
export class Timestamp { constructor(ms) { this.ms = ms; this.seconds = Math.floor(ms / 1000); this.nanoseconds = 0; } toMillis() { return this.ms; } toDate() { return new Date(this.ms); } static now() { return new Timestamp(tnow()); } static fromMillis(m) { return new Timestamp(m); } static fromDate(d) { return new Timestamp(+d); } }
export const serverTimestamp = () => Timestamp.now();
export const app = {}; export const firebaseConfig = { projectId: "mock" };
export const db = { mock: true };
const U = { uid: "u_owner", emailVerified: true, email: OWNER, displayName: "オーナー", photoURL: "" };
export const auth = { currentUser: U };
export const GoogleAuthProvider = class {}; export const signInWithPopup = async () => ({ user: U }); export const signOut = async () => {};
export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb(U), 0); return () => {}; };
const P = (segs) => segs.join("/");
export const doc = (base, ...segs) => { const p = base && base.path && !base.mock ? P([base.path, ...segs]) : P(segs); return { type: "doc", path: p, id: p.split("/").pop() }; };
export const collection = (base, ...segs) => { const p = base && base.path && !base.mock ? P([base.path, ...segs]) : P(segs); return { type: "coll", path: p, id: p.split("/").pop() }; };
export const query = (c, ...cs) => ({ type: "coll", path: c.path, cs });
export const orderBy = (f, d) => ({ k: "order", f, d }); export const limit = n => ({ k: "limit", n }); export const where = (f, op, v) => ({ k: "where", f, op, v }); export const documentId = () => "__id";
const snapDoc = (p) => { const d = STORE.get(p); return { id: p.split("/").pop(), ref: { path: p, id: p.split("/").pop() }, exists: () => !!d, data: () => d ? structuredClone(d) : undefined, get: k => d && d[k], metadata: { hasPendingWrites: false, fromCache: false } }; };
const listColl = (c) => { const pre = c.path + "/"; let ks = [...STORE.keys()].filter(k => k.startsWith(pre) && !k.slice(pre.length).includes("/")); let docs = ks.map(snapDoc); for (const x of c.cs || []) if (x.k === "limit") docs = docs.slice(0, x.n); return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f), docChanges: () => docs.map(d => ({ type: "added", doc: d })), metadata: { fromCache: false, hasPendingWrites: false } }; };
export const getDoc = async r => snapDoc(r.path);
export const getDocs = async c => listColl(c);
export const getCountFromServer = async c => ({ data: () => ({ count: listColl(c).size }) });
const L = []; const fire = () => L.forEach(([r, cb]) => cb(r.type === "doc" ? snapDoc(r.path) : listColl(r)));
export const onSnapshot = (r, a, b) => { const cb = typeof a === "function" ? a : (a && a.next) || b; const e = [r, cb]; L.push(e); setTimeout(() => cb(r.type === "doc" ? snapDoc(r.path) : listColl(r)), 5); return () => { const i = L.indexOf(e); if (i >= 0) L.splice(i, 1); }; };
const put = (p, d, merge) => { STORE.set(p, merge ? Object.assign({}, STORE.get(p) || {}, d) : d); };
export const setDoc = async (r, d, o) => { put(r.path, structuredClone(d), o && o.merge); fire(); };
export const updateDoc = async (r, d) => { put(r.path, structuredClone(d), true); fire(); };
export const deleteDoc = async r => { STORE.delete(r.path); fire(); };
export const writeBatch = () => { const ops = []; return { set: (r, d, o) => ops.push(() => put(r.path, structuredClone(d), o && o.merge)), update: (r, d) => ops.push(() => put(r.path, structuredClone(d), true)), delete: r => ops.push(() => STORE.delete(r.path)), commit: async () => { ops.forEach(f => f()); fire(); } }; };
export const runTransaction = async (dbx, fn) => { const tx = { get: async r => snapDoc(r.path), set: (r, d, o) => put(r.path, structuredClone(d), o && o.merge), update: (r, d) => put(r.path, structuredClone(d), true), delete: r => STORE.delete(r.path) }; const v = await fn(tx); fire(); return v; };
// 種：data/*.json と data/all.json
const T = ["chars", "scripts", "babel", "teams", "seals", "people", "styles", "bosses", "events", "swords"];
const now = Timestamp.now();
await Promise.all(T.map(async k => { try { const j = await (await fetch(`/data/${k}.json`)).json(); STORE.set(`tables/${k}`, { headers: j.headers }); j.rows.forEach((r, i) => { const c = {}; j.headers.forEach((h, x) => c[h] = r[x] ?? ""); STORE.set(`tables/${k}/rows/r${k}${i}`, { c, o: i, t: now, ts: now, rev: 1, by: "u_owner" }); }); } catch (e) { console.warn("seed", k, e); } }));
try { const a = await (await fetch("/data/all.json")).json(); for (const k of ["crops", "options", "tiers"]) if (a[k] != null) STORE.set(`public/${k}`, { json: JSON.stringify(a[k]), sig: "x" }); STORE.set("public/all", { json: JSON.stringify(a), sig: "x", gh: "x", ghAt: now }); } catch (e) {}
for (const [k, f] of [["news", "news"], ["guide", "guide"], ["testlist", "testlist"]]) { try { STORE.set(`public/${k}`, { json: JSON.stringify(await (await fetch(`/data/${f}.json`)).json()) }); } catch (e) {} }
STORE.set("names/u_owner", { name: "オーナー", custom: true, role: "owner" });
STORE.set("tables/tips/rows/t1", { title: "95Fの攻略メモ", body: "## はじめに\n本文のサンプルです。", tags: ["バベル"], status: "draft", by: "u_owner", at: now, t: now, ts: now, rev: 1, c: {} });
globalThis.__fbput = (p, d) => { put(p, d); fire(); }; // 見本のデータを足す（スクリーンショット用）
