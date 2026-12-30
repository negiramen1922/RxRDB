// RxRDB 管理画面（Firebase: Google ログイン + Firestore）
// index.html の footer「管理者ログイン」（#admin）から読み込まれる。
import * as F from "./fb.js";

let R = null;            // index.html 側の橋渡し (window.RXR)
const AM = document.getElementById("admin");
const NAV = document.getElementById("adminTabs");
const TABLES = ["chars", "scripts", "babel", "teams", "seals", "people", "styles", "bosses", "events", "swords"];
const TLABEL = { chars: "キャラ", scripts: "スクリプト", babel: "バベル", teams: "編成例", seals: "封印戦", people: "騎士", styles: "スタイル", bosses: "ボス", events: "イベント", swords: "魔剣", options: "選択肢" };
const KEYCOLS = { chars: ["ID"], scripts: ["名前"], babel: ["バベル種類", "階層"], teams: ["バベル種類", "階層", "編成名"], seals: ["封印戦名"], people: ["名前"], styles: ["スタイル"], bosses: ["名前"], events: ["イベント名"], swords: ["名前"] };
// 画像を持つ表：種類と、画像のキーになる列
const IMGOF = { chars: ["char", "ID"], scripts: ["script", "名前"], seals: ["seal", "封印戦名"], people: ["knight", "名前"], bosses: ["boss", "名前"], events: ["event", "イベント名"], swords: ["sword", "名前"] };
// 画像が2種類ある表（編集画面で切り替える）：[種類, 表示名]
const IMGSLOTS = { swords: [["sword", "魔剣（本体）"], ["fate", "運命の立ち絵"]] };
const edIk = () => IMGSLOTS[ED.k] ? IMGSLOTS[ED.k][Math.min(ED.imslot || 0, IMGSLOTS[ED.k].length - 1)][0] : IMGOF[ED.k][0];
/* ---- 入力フォームの設計（列名 → 入力の種類）。ここにない列は「その他の列」に出る ---- */
// t: text / num / auto（自動で入る・編集不可） / floor（バベルの階層を選ぶ） / hide（フォームに出さない） / team（編成のキャラ6人） / long / big / date / opt:選択肢キー / people / style / id / master / cond / charpick
const SCHEMA = {
  chars: [
    { g: "基本", note: "公開サイトのキャラ詳細と同じ並びです。ID・キャラ名・ひらがな・No は、キャラとスタイルを選ぶと自動で入ります。", f: [["No", "auto"], ["ID", "id"], ["キャラ名", "auto"], ["名前 ひらがな", "auto"], ["キャラ", "people"], ["スタイル", "style"], ["レアリティ", "opt:レアリティ"], ["ロール", "opt:ロール"], ["属性", "opt:属性"], ["ダメージタイプ", "opt:ダメージタイプ"], ["実装日", "date"], ["実装", "sel:未実装"], ["限定", "sel:限定|周年限定"]] },
    { g: "騎士の設定から（自動）", note: "騎士団・階級・性別は「騎士」の設定がそのまま使われます。変えるときは騎士のほうを編集してください。", f: [["騎士団", "master"], ["階級", "master"], ["性別", "master"]] },
    { g: "強いところ・弱いところ", note: "キャラ詳細の上の方に表示されます。改行もそのまま出ます。", f: [["強いところ", "long"], ["弱いところ", "long"]] },
    { g: "効果タグ", note: "キャラ一覧の絞り込み（攻撃・防御・HP・その他）に使います。説明文から自動で付いたものに「自動」と出ます。チェックで追加・外すことができ、説明文を直すと自動の分も変わります。", f: [["効果タグ", "tags"]] },
    { g: "おすすめセット", note: "一緒に使うと相性の良いキャラ。何人でも追加でき、キャラごとにシナジーの説明を書けます。相手のキャラ詳細にも「このキャラをおすすめに挙げているキャラ」として出ます。", f: [["おすすめセット", "synergy"]] },
    { g: "持ちスク・おすすめスクリプト", note: "持ちスク＝そのキャラ用に実装されたスクリプト、おすすめスクリプト＝持ちスク以外でも合うもの。スクリプト一覧から選びます（最初はこのキャラのロールとワイルドだけ）。キャラ詳細と、スクリプト詳細にも表示されます。", f: [["持ちスク", "scpick"], ["おすすめスクリプト", "scpick"]] },
    { g: "ステータス", f: [["HP初期値", "num"], ["Lv200 HP", "num"], ["完凸 HP", "num"], ["攻撃力初期値", "num"], ["Lv200 攻撃力", "num"], ["完凸 攻撃力", "num"], ["物理防御", "num"], ["特殊防御", "num"], ["攻撃速度", "opt:攻撃速度"], ["抵抗値", "num"]] },
    { g: "コスト", f: [["初期コスト", "num"], ["育成後コスト", "num"], ["再出撃コスト", "num"], ["再出撃時間(S)", "num"]] },
    { g: "スキル", f: [["スキル名", "text"], ["スキルクールタイム", "num"], ["覚醒1 スキル効果", "long"], ["覚醒7 スキル効果", "long"], ["覚醒13 スキル効果", "long"]] },
    { g: "BLADE", f: [["BLADE名", "text"], ["BLADEゲージ", "num"], ["Lv1 BLADE効果", "long"], ["Lv7 BLADE効果", "long"], ["Lv13 BLADE効果", "long"]] },
    { g: "特性", f: [["特性名称", "text"], ["Lv1 特性効果", "long"], ["Lv3 特性効果", "long"], ["Lv5 特性効果", "long"], ["特性開放 ★4", "long"], ["特性開放 ★5", "long"]] },
  ],
  scripts: [
    { g: "基本", note: "よみ＝ひらがなで（英語・漢字の名前も読みを入れる）。スクリプト一覧の名前順と、ひらがなでの検索に使います。", f: [["名前", "text"], ["ID", "id"], ["よみ", "text"], ["レアリティ", "opt:レアリティ"], ["ロール", "opt:ロール"], ["実装日", "date"], ["実装", "sel:未実装"], ["限定", "sel:限定|周年限定"]] },
    { g: "ステータス", note: "スクリプトの Lv200 のステータスは星で変わりません。完凸（限界突破しきった状態）の値は分かるものだけ入れてください。", f: [["HP初期値", "num"], ["Lv200 HP", "num"], ["完凸 HP", "num"], ["攻撃力初期値", "num"], ["Lv200 攻撃力", "num"], ["完凸 攻撃力", "num"], ["物理防御", "num"], ["特殊防御", "num"]] },
    { g: "スキル1", f: [["スキル1効果", "long"]] },
    { g: "スキル2", f: [["条件2", "cond"], ["スキル2効果", "long"]] },
    { g: "スキル3", f: [["条件3", "cond"], ["スキル3効果", "long"]] },
  ],
  babel: [
    { g: "基本", f: [["バベル種類", "opt:バベル種類"], ["階層", "num"], ["ボス", "bossref"], ["推奨属性", "opt:属性"]] },
    { g: "解析データ", note: "1行に1つの効果。【特性】【味方】【敵】などの見出し行で区切ります。「上昇」「低下」などから自動で ▲▼ を判定します。", f: [["解析データ", "big"]] },
    { g: "WAVE情報", note: "ウェーブ数を選ぶと、その数だけ入力欄が出ます。各 wave の特徴（出てくる敵・敵の行動・注意点）と立ち回りのコツを書いてください。公開サイトの階層ページに WAVE 1 から順に表示されます。", f: [["WAVE", "waves"]] },
    { g: "攻略のコツ・コメント", f: [["おすすめキャラID", "hide"], ["攻略のコツ", "long"], ["コメント", "long"]] },
  ],
  teams: [
    { g: "基本", f: [["バベル種類", "floor"], ["階層", "hide"], ["編成名", "text"]] },
    { g: "編成", note: "最大6人。星の数はキャラのレアリティ（R=★1・SR=★2・SSR=★3 から）に合わせて選べます。スクリプトはキャラごとに1枚です。枠の1〜6はゲームの編成画面の左からの並びです。「出撃順」はゲームの「出撃AUTOカスタマイズ」の順番です（同じ番号を選ぶと入れ替わります）。", f: [["メンバー", "team"], ["魔剣", "swordref"]] },
    { g: "コメント", f: [["コメント", "long"]] },
  ],
  people: [
    { g: "基本", f: [["名前", "text"], ["ID", "id"], ["ふりがな", "text"], ["騎士団", "opt:騎士団"], ["階級", "opt:階級"], ["性別", "opt:性別"], ["誕生日", "text"], ["CV", "text"], ["立ち絵", "sel:なし"]] },
    { g: "プロフィール", f: [["プロフィール", "long"]] },
  ],
  seals: [
    { g: "基本", f: [["封印戦名", "text"], ["ID", "id"], ["キャラ名", "knref"], ["ダメージタイプ", "sel:物理|特殊"]] },
    { g: "ステージ効果", note: "1行に1つの効果。「上昇」「低下」などから自動で ▲▼ を判定し、Tier表の未配置キャラの並び（適性順）に使います。", f: [["ステージ効果", "big"]] },
    { g: "WAVE情報", note: "ウェーブ数を選ぶと、その数だけ入力欄が出ます。各 wave の特徴（出てくる敵・敵の行動・注意点）と立ち回りのコツを書いてください。公開サイトの階層ページに WAVE 1 から順に表示されます。", f: [["WAVE", "waves"]] },
    { g: "過去開催日", note: "開催されるたびに日付を追加してください。", f: [["過去開催日", "datelist"]] },
  ],
  bosses: [
    { g: "基本", f: [["名前", "text"], ["ID", "id"], ["よみ", "text"], ["説明", "long"]] },
  ],
  swords: [
    { g: "基本", note: "画像（魔剣本体・運命の立ち絵）は、保存したあとに上の画像の欄から追加できます（「画像」タブからまとめても入れられます）。", f: [["名前", "text"], ["ID", "id"], ["よみ", "text"]] },
    { g: "効果", f: [["メイン効果", "long"], ["サブ効果", "long"]] },
    { g: "入手方法", f: [["入手方法", "long"]] },
  ],
  events: [
    { g: "基本", f: [["イベント名", "text"], ["ID", "id"], ["復刻", "sel:復刻|常設"], ["開始日", "date"], ["終了日", "date"]] },
    { g: "説明", f: [["説明", "long"]] },
    { g: "実装キャラ", f: [["実装キャラID", "charpick"]] },
    { g: "登場ボス", f: [["登場ボス", "bosspick"]] },
  ],
  styles: [
    { g: "基本", note: "略称は「カノン 聖典」のようにキャラ名を自動で作るとき、よみはひらがなを作るときに使います。", f: [["スタイル", "text"], ["略称", "text"], ["よみ", "text"], ["メモ", "long"]] },
  ],
};
// 列名の変更（古い列名 → 新しい列名）。Firestore に古い列名が残っていれば、管理画面を開いたときに自動で付け替える
const RENAMES = { babel: { "ポイント": "攻略のコツ" }, chars: { "HP最大値": "完凸 HP", "攻撃力最大値": "完凸 攻撃力" }, scripts: { "HP最大値": "Lv200 HP", "攻撃力最大値": "Lv200 攻撃力" } };
const PH = { "誕生日": "例：4月1日", "CV": "声優", "階層": "例：110", "略称": "例：聖典", "よみ": "例：せいてん" };
const STALE = 5 * 60e3;

const S = {
  open: false, user: null, role: null, authReady: false, tab: "home",
  unsubs: [], heartbeat: null,
};
const T = {};            // T[k] = {headers, hdrReady, rowsReady, rows: Map(id -> {id,c,o,t,by,rev})}
TABLES.forEach(k => { T[k] = { headers: [], hdrExists: false, hdrReady: false, rowsReady: false, rows: new Map() }; });
const PUB = {};          // PUB[k] = {sig, at, by, count}
let EDITING = {};        // uid -> {email,name,k,id,at}
let ROLES = [];          // [{email, at, by}]
let FEEDBACK = [];       // [{id, ...}]
let LOG = [];            // [{id, ...}]
let STATS = null;        // [{day, pv, uv}]
let NEWSLIST = [];
let OPTS = null;         // public/options（プルダウンの選択肢）
let TIERPUB = {};        // public/tiers の中身（サーバー側）
let TIERORD = {};        // public/tiers の orders（Tier行の中の並び順）
let TIERNOTES = {};      // public/tiers の notes（キャラごとの運用メモ）
let TIERCRIT = {};       // public/tiers の crit（評価基準の文言。"バベル"・"封印戦"・"全体"＝基本、階層キー＝その階層だけ）
const TIERPEND = [];
// 自分が上書きした直前の public/tiers の json。保存のあとにこの古い内容のスナップショットが届いても無視する（動かしたキャラが一瞬戻るのを防ぐ）
const TIERSTALE = new Set();     // 送信中の配置変更（画面には先に反映）       // public/news
let GH = null;           // {token, repo, branch} GitHub 連携（secrets/github）

const esc = s => R.esc(s);
const toast = (m, ms) => R.toast(m, ms);
const now = () => Date.now();
const rid = () => now().toString(36) + Math.random().toString(36).slice(2, 10);
const me = () => S.user ? (S.user.email || "").toLowerCase() : "";
// 表示名: Google のアカウント名は使わない。本人が決めた名前 → オーナーが招待時に付けた名前 → 「メンバー」/「オーナー」
const meName = () => S.user ? (S.dname || (S.role === "owner" ? "オーナー" : "メンバー")) : "";
const meId = () => S.user ? S.user.uid : "";
let NAMES = {};          // uid -> {name}（メンバーの表示名。メールアドレスは持たない）
// 表示名：uid → 名前。古いデータのメールアドレスはオーナーにだけ見せる
const shortName = x => { if (!x) return "メンバー"; if (NAMES[x] && NAMES[x].name) return NAMES[x].name; if (x === meId()) return meName(); if (String(x).includes("@")) { if (S.role !== "owner") return "メンバー"; const r = ROLES.find(m => m.email === x); return (r && r.name) || x.split("@")[0]; } return "メンバー"; };
const fmtTime = t => { if (!t) return ""; const d = new Date(t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : t); if (isNaN(d)) return ""; const p = n => String(n).padStart(2, "0"); return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const ago = t => { const s = (now() - t) / 1000; if (s < 60) return "たった今"; if (s < 3600) return Math.floor(s / 60) + "分前"; if (s < 86400) return Math.floor(s / 3600) + "時間前"; return fmtTime(t); };
function fbErr(e) {
  const c = e && e.code || "";
  if (c === "permission-denied" || c === "permission_denied") return "保存できませんでした（権限エラー）。Firestore のルールが最新か確認してください。直らなければログインし直してください";
  if (c === "resource-exhausted") return "Firestore の今日の無料枠（読み取り5万回/日）を使い切ったため保存できません。日本時間の16時（冬時間は17時）にリセットされます";
  if (c === "unavailable") return "サーバーにつながりません。通信状態を確認してください";
  return "失敗しました：" + (e && (e.message || c) || "不明なエラー");
}

/* ================= entry ================= */
export async function start(rxr) {
  R = rxr;
  injectStyle();
  window.RXR_ADMIN = { open, close, pick: pickFromList };
  F.onAuthStateChanged(F.auth, async u => {
    stopListeners();
    S.user = u; S.role = null; S.authReady = true;
    if (u) S.role = await resolveRole(u);
    if (S.role) startListeners();
    if (S.open) renderAll();
  });
  open();
}
function open() {
  S.open = true; document.body.dataset.tab = "admin";
  R.setMode("admin", soft => renderAdmin(soft));
  document.getElementById("main").hidden = true;
  AM.hidden = false;
  document.getElementById("userTabs").hidden = true;
  { const st = document.getElementById("subTabs"); if (st) st.hidden = true; }
  NAV.hidden = false;
  const ab = document.getElementById("actionbar"); if (ab) ab.classList.add("hidden");
  headerButton(true);
  renderAll();
  window.scrollTo(0, 0);
}
function close() {
  if (!S.open) return;
  S.open = false;
  clearPresence();
  R.setMode("user");
  if (DLG && DLG.open) { ED.dirty = false; DLG.close(); }
  R.setTierEdit(false);
  headerButton(false);
  AM.hidden = true; NAV.hidden = true;
  document.getElementById("main").hidden = false;
  document.getElementById("userTabs").hidden = false;
  { const st = document.getElementById("subTabs"); if (st) st.hidden = false; }
  R.rebuild(); R.renderUser(); R.setNews(R.NEWS);
  if (location.hash === "#admin" || location.hash === "#") history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo(0, 0);
}
// 管理画面ではヘッダーの「不具合・ご要望」を「ユーザー画面へ」に置き換える（タブの押し間違い防止）
function headerButton(admin) {
  const fb = document.querySelector(".top .acts [data-feedback]");
  let b = document.getElementById("toUser");
  if (!b && fb) { b = document.createElement("button"); b.id = "toUser"; b.className = fb.className; b.textContent = "← ユーザー画面へ"; fb.after(b); b.addEventListener("click", () => { if (ED.dirty && !confirm("保存していない変更があります。破棄してユーザー画面に戻りますか？")) return; ED.dirty = false; location.hash = ""; close(); }); }
  if (fb) fb.hidden = admin; if (b) b.hidden = !admin;
  const nb = document.querySelector(".top .acts [data-news]"); if (nb) nb.hidden = admin;
  const bar = document.getElementById("newsbar"); if (bar && admin) bar.hidden = true;
}
/* ---- 表示名（本人が決める。ほかのメンバーにはこの名前だけが見える） ---- */
async function initName() {
  const ref = F.doc(F.db, "names", meId());
  const cur = await F.getDoc(ref).catch(() => null);
  const d = cur && cur.exists() ? cur.data() : null;
  const custom = !!(d && d.custom && d.name);
  S.dname = custom ? d.name : (S.roleName || "");
  S.nameSet = custom;
  await F.setDoc(ref, { name: meName(), custom, role: S.role, at: now() });
  softRender();
}
async function saveName() {
  const el = document.getElementById("myname"); const v = (el ? el.value : "").trim().slice(0, 30);
  if (!v) return toast("表示名を入力してください");
  if (v.includes("@")) return toast("メールアドレスは表示名にできません");
  try { await F.setDoc(F.doc(F.db, "names", meId()), { name: v, custom: true, role: S.role, at: now() }); S.dname = v; S.nameSet = true; S.nameEdit = false; toast("表示名を保存しました"); renderAll(); }
  catch (e) { toast(fbErr(e)); }
}
async function resolveRole(u) {
  const e = (u.email || "").toLowerCase();
  if (!u.emailVerified) return null;
  S.deny = null;
  if (e === F.OWNER) {
    // ルール側もオーナーと認めているか確認（ルールの貼り忘れ・古いルールを検出）
    try { await F.getDoc(F.doc(F.db, "tables", "chars")); return "owner"; }
    catch (err) { S.deny = err && err.code === "permission-denied" ? "rules" : "net"; S.denyMsg = err && (err.message || err.code); return null; }
  }
  try { const s = await F.getDoc(F.doc(F.db, "roles", e)); S.roleName = s.exists() ? (s.data().name || "") : ""; return s.exists() ? "editor" : null; }
  catch (err) { if (err && err.code !== "permission-denied") { S.deny = "net"; S.denyMsg = err.message || err.code; } return null; }
}

/* ================= live listeners ================= */
function stopListeners() { S.unsubs.forEach(f => { try { f(); } catch (e) { } }); S.unsubs = []; clearInterval(S.heartbeat); S.on = null; LAZY.log = LAZY.fb = LAZY.todo = LAZY.test = LAZY.posts = LAZY.tips = false; TP.list = null; }
function startListeners() {
  const on = (ref, fn, opt) => S.unsubs.push(F.onSnapshot(ref, opt || {}, fn, err => {
    console.warn(ref.path, err);
    if (err && err.code === "permission-denied" && !S.deny) { S.deny = "rules"; S.role = null; stopListeners(); renderAll(); return; }
    toast(fbErr(err), 5000);
  }));
  TABLES.forEach(k => {
    on(F.doc(F.db, "tables", k), s => { T[k].hdrExists = s.exists(); T[k].headers = s.exists() ? (s.data().headers || []) : []; T[k].dels = s.exists() ? (s.data().dels || {}) : {}; T[k].delKeys = s.exists() ? (s.data().delKeys || {}) : {}; T[k].hdrReady = true; applyDels(k); tableChanged(k); });
    listenRows(k, on);
  });
  TABLES.concat(["crops", "news", "tiers", "options", "guide", "testlist", "tips"]).forEach(k => on(F.doc(F.db, "public", k), s => {
    const d = s.exists() ? s.data() : null;
    if (k === "tiers" && d && TIERSTALE.has(d.json)) return;
    PUB[k] = d ? { sig: d.sig, at: d.at, by: d.by, count: d.count } : null;
    if (BUNDLE_KEYS.includes(k)) { PUBRAW[k] = d && typeof d.json === "string" ? d.json : null; scheduleBundle(); }
    if (k === "crops") { try { R.setCrops(d && d.json ? JSON.parse(d.json) : {}); } catch (e) { } }
    else if (k === "tiers") { if (d && TIERSTALE.has(d.json)) return; TIERSTALE.clear(); let v = {}; try { v = d && d.json ? JSON.parse(d.json) : {}; } catch (e) { } TIERPUB = v.tiers || {}; TIERORD = v.orders || {}; TIERNOTES = v.notes || {}; TIERCRIT = v.crit || {}; applyOfficial(v.at); if (S.tab === "tier") softRender(); return; }
    else if (k === "options") { try { OPTS = d && d.json ? JSON.parse(d.json) : null; } catch (e) { OPTS = null; } if (OPTS) R.setOptions(OPTS); softRender(); return; }
    else if (k === "guide") { let v = null; try { v = d && d.json ? JSON.parse(d.json) : null; } catch (e) { } GUIDEDOC = v; GUIDEAT = d ? d.at || 0 : 0; if (v) R.setDocs(v); if (!GD.dirty) GD.draft = null; if (S.tab === "guide") softRender(); return; }
    else if (k === "tips") { try { R.setTips(d && d.json ? JSON.parse(d.json) : { list: [] }); } catch (e) { } return; }
    else if (k === "testlist") { let v = null; try { v = d && d.json ? JSON.parse(d.json) : null; } catch (e) { } TESTLIST = v; TESTAT = d ? d.at || 0 : 0; if (!TS.dirty) TS.text = null; if (S.tab === "test") softRender(); return; }
    else if (k === "news") {
      // Firestore にまだお知らせが無いときは、GitHub の data/news.json（公開のお知らせなど）を元にする（空で上書きしない）
      if (!d || !d.json) { fetch("data/news.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : []).then(v => { if (PUB.news) return; NEWSLIST = Array.isArray(v) ? v : []; R.setNews(NEWSLIST); if (S.tab === "news" && !NW.edit) renderNews(); }).catch(() => { }); }
      else { try { NEWSLIST = JSON.parse(d.json); } catch (e) { NEWSLIST = []; } R.setNews(NEWSLIST); }
    }
    else maybePublish(k);
    softRender();
  }));
  on(F.doc(F.db, "public", "all"), s => { const d = s.exists() ? s.data() : {}; ALLSIG = s.exists() ? (d.sig || "") : ""; GHP.gh = d.gh || ""; GHP.ghAt = d.ghAt || 0; GHP.at = d.at || 0; scheduleBundle(); scheduleGh(); });
  on(F.collection(F.db, "editing"), q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); EDITING = o; softRender(); });
  if (S.role === "owner") on(F.collection(F.db, "roles"), q => { ROLES = q.docs.map(d => Object.assign({ email: d.id }, d.data())); softRender(); });
  else ROLES = [];
  S.unsubs.push(F.onSnapshot(F.collection(F.db, "names"), q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); NAMES = o; softRender(); }, () => { }));
  initName().then(() => { S.rulesOld = false; }).catch(e => { if (e && e.code === "permission-denied") { S.rulesOld = true; renderAll(); } });
  if (S.role === "owner") setTimeout(() => scrubEmails().catch(e => console.warn("scrub", e)), 4000);
  S.on = on; LAZY.log = LAZY.fb = LAZY.todo = LAZY.test = LAZY.posts = LAZY.tips = false;
  // ご意見・変更履歴は、そのタブを開いたときに読む（未対応のご意見の数だけは件数クエリで数える＝1回の読み取り）
  F.getCountFromServer(F.query(F.collection(F.db, "feedback"), F.where("status", "==", "new"))).then(c => { S.fbNew = c.data().count; renderNav(); }).catch(e => console.warn("fbcount", e));
  S.unsubs.push(F.onSnapshot(F.doc(F.db, "secrets", "github"), s => { GH = s.exists() && s.data().token ? s.data() : null; softRender(); }, () => { GH = null; }));
  S.heartbeat = setInterval(() => { if (ED.id && document.visibilityState === "visible") setPresence(); }, 120e3);
}
/* ---- 行データの読み込み（差分だけ読む） ----
   管理画面を開くたびに全行を読むと Firestore の読み取り枠をすぐ使い切るので、行はこのブラウザに保存しておき、
   前回より後に変わった行（ts = サーバー時刻）だけを読む。削除は tables/{k}.dels（行ID→削除時刻）で知る。
   保存してから RESYNC_DAYS 日たったら、念のため全行を読み直す */
const RCACHE = "rxr-admin-rows-v1-" + F.firebaseConfig.projectId + "-";
const RESYNC_DAYS = 3, TS_MARGIN = 5 * 60e3;
const rowOf = d => { const x = Object.assign({ id: d.id }, d.data()); x.ts = x.ts && x.ts.toMillis ? x.ts.toMillis() : (typeof x.ts === "number" ? x.ts : 0); return x; };
function loadRowCache(k) { try { const v = JSON.parse(localStorage.getItem(RCACHE + k) || "null"); return v && v.rows && now() - (v.full || 0) < RESYNC_DAYS * 864e5 ? v : null; } catch (e) { return null; } }
const rcTimers = {};
function saveRowCache(k) {
  clearTimeout(rcTimers[k]);
  rcTimers[k] = setTimeout(() => { const t = T[k]; if (!t.rowsReady) return; const rows = {}; let ts = 0; t.rows.forEach((r, id) => { rows[id] = r; if (r.ts > ts) ts = r.ts; }); try { localStorage.setItem(RCACHE + k, JSON.stringify({ rows, ts: Math.max(ts, t.cacheTs || 0), full: t.fullAt || now() })); } catch (e) { } }, 1500);
}
function clearRowCache() { try { Object.keys(localStorage).filter(x => x.startsWith(RCACHE)).forEach(x => localStorage.removeItem(x)); } catch (e) { } }
// 行を消したときの記録：dels（行ID→時刻。ほかの端末のキャッシュから消すため）と delKeys（識別子→時刻。GitHub の古いデータから復活させないため）
function delMark(k, id, c) { const key = keyOfCells(k, c || {}); return Object.assign({ dels: { [id]: now() } }, key.replace(/\|/g, "") ? { delKeys: { [key]: now() } } : {}); }
function applyDels(k) {
  const d = T[k].dels || {}; let ch = false;
  Object.entries(d).forEach(([id, at]) => { const r = T[k].rows.get(id); if (r && (r.t || 0) <= at) { T[k].rows.delete(id); ch = true; } });
  if (ch && T[k].rowsReady) saveRowCache(k);
}
function listenRows(k, on) {
  const t = T[k]; const cache = loadRowCache(k);
  const col = F.collection(F.db, "tables", k, "rows");
  if (cache) {
    t.rows = new Map(Object.entries(cache.rows)); t.fullAt = cache.full; t.cacheTs = cache.ts;
    const q = F.query(col, F.where("ts", ">", F.Timestamp.fromMillis(Math.max(0, (cache.ts || 0) - TS_MARGIN))));
    on(q, s => {
      if (s.metadata.fromCache && !t.rowsReady) return;
      s.docChanges().forEach(c => {
        if (c.type === "removed") { if (!c.doc.metadata.hasPendingWrites) t.rows.delete(c.doc.id); }   // 送信中（サーバー時刻が未確定）で一時的に外れただけのときは消さない
        else t.rows.set(c.doc.id, rowOf(c.doc));
      });
      t.rowsReady = true; t.pending = s.metadata.hasPendingWrites; applyDels(k); saveRowCache(k); tableChanged(k);
    }, { includeMetadataChanges: true });
  } else {
    on(col, s => {
      if (s.metadata.fromCache && !t.rowsReady) return;
      const m = new Map(); s.docs.forEach(d => m.set(d.id, rowOf(d)));
      if (!t.rowsReady) t.fullAt = now();
      t.rows = m; t.rowsReady = true; t.pending = s.metadata.hasPendingWrites; saveRowCache(k); tableChanged(k);
    }, { includeMetadataChanges: true });   // 一括書き込みのあと「送信中」が解けたことを受け取り、公開データを作り直すため
  }
}
const LAZY = { log: false, fb: false, todo: false, test: false, posts: false, tips: false };
function ensureLazy(tab) {
  if (!S.on) return;
  if (tab === "log" && !LAZY.log) { LAZY.log = true; S.on(F.query(F.collection(F.db, "log"), F.orderBy("at", "desc"), F.limit(150)), q => { LOG = q.docs.map(d => Object.assign({ id: d.id }, d.data())); if (S.tab === "log") softRender(); }); }
  if (tab === "fb" && !LAZY.fb) { LAZY.fb = true; S.on(F.query(F.collection(F.db, "feedback"), F.orderBy("at", "desc"), F.limit(200)), q => {
    FEEDBACK = q.docs.map(d => { const x = d.data(); return Object.assign({ id: d.id }, x, { at: x.at && x.at.toMillis ? x.at.toMillis() : (x.at || 0) }); });
    S.fbNew = FEEDBACK.filter(f => f.status === "new").length; renderNav(); if (S.tab === "fb") softRender();
  }); }
  if (tab === "posts" && !LAZY.posts) { LAZY.posts = true;
    const tsm = x => x && x.toMillis ? x.toMillis() : 0;
    S.on(F.query(F.collection(F.db, "posts"), F.orderBy("at", "desc"), F.limit(150)), q => { PSTS = q.docs.map(d => { const x = d.data(); return Object.assign({ id: d.id }, x, { at: tsm(x.at), t: tsm(x.t) }); }); if (S.tab === "posts") softRender(); });
    S.on(F.query(F.collection(F.db, "reports"), F.orderBy("at", "desc"), F.limit(200)), q => { REPS = q.docs.map(d => { const x = d.data(); return Object.assign({ id: d.id }, x, { at: tsm(x.at) }); }); if (S.tab === "posts") softRender(); });
    S.on(F.collection(F.db, "banned"), q => { BANNED = new Set(q.docs.map(d => d.id)); if (S.tab === "posts") softRender(); });
  }
  if (tab === "test" && !LAZY.test) { LAZY.test = true; S.on(F.collection(F.db, "testers"), q => {
    TESTERS = q.docs.map(d => { const x = d.data(); let v = {}; try { v = JSON.parse(x.d || "{}"); } catch (e) { } return { id: d.id, name: x.name || v.name || "", ua: x.ua || "", t: x.t && x.t.toMillis ? x.t.toMillis() : 0, chk: x.chk || {}, r: v.r || {}, f: v.f || {}, rep: v.rep || [] }; }).sort((a, b) => b.t - a.t);
    if (S.tab === "test") softRender();
  }); }
}
function derive(k) {
  const t = T[k];
  const rows = [...t.rows.values()].sort((a, b) => (a.o - b.o) || (a.id < b.id ? -1 : 1));
  return { headers: t.headers.slice(), rows: rows.map(r => t.headers.map(h => r.c && r.c[h] != null ? String(r.c[h]) : "")), ids: rows.map(r => r.id) };
}
const seeded = k => T[k].hdrExists && T[k].rowsReady;
const allReady = () => TABLES.every(k => T[k].hdrReady && T[k].rowsReady);
/* ID が空の行に、今の名前を ID として入れる（ID を使い始める前のデータ・読み込んだ行用）。表が落ち着いてから。rev は変えない */
const IDFILL = {}, IDFT = {};
function ensureIds(k) { clearTimeout(IDFT[k]); IDFT[k] = setTimeout(() => fillIds(k).catch(e => console.warn("ensureIds", k, e)), 3000); }
async function fillIds(k) {
  if (!IDT[k] || !S.role || !seeded(k) || T[k].pending || SEEDING) return;
  const done = IDFILL[k] || (IDFILL[k] = new Set());
  const todo = [...T[k].rows.values()].filter(r => !done.has(r.id) && !String((r.c || {})["ID"] || "").trim() && String((r.c || {})[IDT[k]] || "").trim());
  const needHdr = !T[k].headers.includes("ID");
  if (!todo.length && !needHdr) return;
  todo.forEach(r => done.add(r.id));
  let b = F.writeBatch(F.db), n = 0;
  if (needHdr) { b.set(F.doc(F.db, "tables", k), { headers: T[k].headers.concat(["ID"]) }, { merge: true }); n++; }
  for (const r of todo) { b.update(F.doc(F.db, "tables", k, "rows", r.id), { "c.ID": String(r.c[IDT[k]]).trim(), ts: F.serverTimestamp() }); if (++n >= 400) { await b.commit(); b = F.writeBatch(F.db); n = 0; } }
  if (n) await b.commit();
}
function tableChanged(k) {
  if (IDT[k] && seeded(k)) ensureIds(k);
  if (seeded(k) && (k === "chars" || k === "scripts" || k === "babel" || k === "teams" || k === "seals" || k === "people" || k === "events" || k === "bosses" || k === "swords")) { R.setLive(k, publicData(k)); R.rebuild(); }
  // 新しく増えた表（編成例など）は、ほかの表が登録済みなら空の表を自動で作る
  if (T[k].hdrReady && T[k].rowsReady && !T[k].hdrExists && seeded("babel") && !AUTOHDR[k]) { AUTOHDR[k] = true; staticJson(`data/${k}.json`).then(d => F.setDoc(F.doc(F.db, "tables", k), { headers: d.headers, t: now(), by: meId() }, { merge: true })).catch(e => { AUTOHDR[k] = false; console.warn(e); }); }
  if (k === "people" && seeded("chars")) { R.setLive("chars", publicData("chars")); R.rebuild(); maybePublish("chars"); }
  // someone else changed the row I'm editing?
  if (ED.k === k && ED.id && !ED.isNew) {
    const r = T[k].rows.get(ED.id);
    if (!r) { if (!ED.saving) ED.gone = true; }
    else if (r.rev !== ED.baseRev && !ED.saving) {
      if (!ED.dirty) loadRow(k, ED.id);
      else ED.remote = r;
    }
  }
  if (RENAMES[k]) migrateColumns(k);
  maybePublish(k);
  softRender();
}
const AUTOHDR = {};
// RENAMES の古い列名を Firestore 上で新しい列名に付け替える（誰かが管理画面を開いたときに一度だけ走る）
const MIGRATED = {};
async function migrateColumns(k) {
  const m = RENAMES[k]; if (!m || !seeded(k) || T[k].pending) return;
  const rows = [...T[k].rows.values()];
  const olds = Object.keys(m).filter(o => T[k].headers.includes(o) || rows.some(r => r.c && o in r.c)); if (!olds.length) return;
  if (MIGRATED[k] === true || (MIGRATED[k] && now() - MIGRATED[k] < 60e3)) return;   // 実行中 / 失敗して1分以内
  MIGRATED[k] = true;
  try {
    const hd = []; T[k].headers.forEach(h => { const x = olds.includes(h) ? m[h] : h; if (!hd.includes(x)) hd.push(x); });
    let b = F.writeBatch(F.db), n = 0;
    const hdrCh = T[k].headers.some(h => olds.includes(h));
    if (hdrCh) { b.set(F.doc(F.db, "tables", k), { headers: hd, t: now(), by: meId() }, { merge: true }); n++; }
    for (const r of rows) {
      const c = Object.assign({}, r.c || {}); let ch = false;
      olds.forEach(o => { if (o in c) { if (!String(c[m[o]] || "")) c[m[o]] = c[o]; delete c[o]; ch = true; } });
      if (!ch) continue;
      b.set(F.doc(F.db, "tables", k, "rows", r.id), { c, o: r.o || 0, t: r.t || now(), by: r.by || "", rev: rid(), ts: F.serverTimestamp() });
      if (++n >= 400) { await b.commit(); b = F.writeBatch(F.db); n = 0; }
    }
    if (hdrCh) b.set(F.doc(F.db, "log", rid()), logDoc({ act: "columns", k, label: olds.map(o => `列「${o}」を「${m[o]}」に変更`).join("、") }));
    await b.commit();
    MIGRATED[k] = 0;
  } catch (e) { console.warn("migrate", e); MIGRATED[k] = now(); }
}
// 読み込み・取り込みのデータに古い列名があれば、新しい列名に読み替える
function renameHeaders(k, d) {
  const m = RENAMES[k]; if (!m || !d || !d.headers) return d;
  return Object.assign({}, d, { headers: d.headers.map(h => m[h] && !d.headers.includes(m[h]) ? m[h] : h) });
}

/* ================= publish (Firestore rows → public/{k}) ================= */
function sigOf(k) {
  const t = T[k]; const ids = [...t.rows.values()].map(r => r.id + ":" + r.rev).sort();
  const own = R.hashId(t.headers.join("\u0001") + "\u0002" + ids.join(","));
  return k === "chars" && seeded("people") ? own + "+" + sigOf("people") : own;
}
// 公開用のキャラ表には、キャラクター設定（騎士団・階級・性別）を合流させる
const MASTER_COLS = ["騎士団", "階級", "性別"];
// 公開しない列（運営用の印。以前の「よみ確認」が残っていても出さない）
const PRIVATE_COLS = { scripts: ["よみ確認"] };
function publicData(k) {
  const d0 = derive(k), pc = PRIVATE_COLS[k] || [];
  const keep = d0.headers.map((h, i) => pc.includes(h) ? -1 : i).filter(i => i >= 0);
  const d = pc.length ? { headers: keep.map(i => d0.headers[i]), rows: d0.rows.map(r => keep.map(i => r[i])) } : d0;
  if (k !== "chars" || !seeded("people")) return { headers: d.headers, rows: d.rows };
  const pm = {}; T.people.rows.forEach(r => { const c = r.c || {}; if (c["名前"]) pm[c["名前"]] = c; }); T.people.rows.forEach(r => { const c = r.c || {}; const id = idOf("people", c); if (id) pm[id] = c; });
  const hd = d.headers.slice(); MASTER_COLS.forEach(h => { if (!hd.includes(h)) hd.push(h); });
  const ci = d.headers.indexOf("キャラ"), ni = d.headers.indexOf("キャラ名");
  // 騎士の名前を直したら、キャラ名の先頭（作ったときの騎士の名前）も今の名前で出す
  const rows = d.rows.map(r => { const o = hd.map((h, i) => i < r.length ? r[i] : ""); const ref = String(r[ci] || "").trim(), m = pm[ref]; if (m) { MASTER_COLS.forEach(h => { if (m[h]) o[hd.indexOf(h)] = m[h]; }); const nm = String(m["名前"] || "").trim(); if (ni >= 0 && nm && nm !== ref && String(o[ni] || "").startsWith(ref)) o[ni] = nm + String(o[ni]).slice(ref.length); } return o; });
  return { headers: hd, rows };
}
const pubTimers = {};
function maybePublish(k) {
  if (!TABLES.includes(k) || !seeded(k) || T[k].pending || !(k in PUB)) return;
  const sig = sigOf(k);
  if (PUB[k] && PUB[k].sig === sig && !String(PUB[k].by || "").includes("@")) return;
  clearTimeout(pubTimers[k]);
  pubTimers[k] = setTimeout(() => publish(k).catch(e => { console.warn(e); toast(`${TLABEL[k]}を公開サイトに反映できませんでした：` + fbErr(e), 8000); }), 1200 + Math.random() * 1500);
}
async function publish(k, force) {
  if (!seeded(k)) return;
  const sig = sigOf(k);
  if (!force && PUB[k] && PUB[k].sig === sig && !String(PUB[k].by || "").includes("@")) return;
  const d = publicData(k);
  const json = JSON.stringify({ headers: d.headers, rows: d.rows });
  if (json.length > 1000000) { toast(`${TLABEL[k]}データが大きすぎて公開できません（1MB超）`, 6000); return; }
  await F.setDoc(F.doc(F.db, "public", k), { json, sig, at: now(), count: d.rows.length });
  if (BUNDLE_KEYS.includes(k)) { PUBRAW[k] = json; await writeBundle(); }
}
/* ---- public/all：公開サイトが読む データ一式（1回の読み取りで済ませ、Firestore の無料枠を節約する） ----
   public/{chars,scripts,babel,teams,seals,crops,options,news,tiers} の json をまとめたもの。どれかが変わるたびに作り直す */
const BUNDLE_KEYS = ["chars", "scripts", "babel", "teams", "seals", "people", "events", "bosses", "swords", "crops", "options", "news", "tiers", "guide", "testlist", "tips"];
const PUBRAW = {};       // k -> public/{k} の json（文字列）。ドキュメントがなければ null
let ALLSIG;              // public/all の sig（undefined = まだ読んでいない）
const BUNDLE = { t: null, pending: false, busy: false, failed: false };
function bundleSig() { return R.hashId(BUNDLE_KEYS.map(k => PUBRAW[k] == null ? "-" : PUBRAW[k].length + "." + R.hashId(PUBRAW[k])).join("|")); }
const bundleReady = () => ALLSIG !== undefined && BUNDLE_KEYS.every(k => k in PUBRAW);
function scheduleBundle() {
  if (!bundleReady() || bundleSig() === ALLSIG) { BUNDLE.pending = false; return; }
  BUNDLE.pending = true;
  clearTimeout(BUNDLE.t);
  BUNDLE.t = setTimeout(() => writeBundle().catch(e => { console.warn(e); toast("公開サイトへの反映に失敗しました：" + fbErr(e), 8000); }), 600 + Math.random() * 600);
}
async function writeBundle() {
  if (!bundleReady()) { BUNDLE.pending = false; return; }
  if (BUNDLE.busy) { scheduleBundle(); return; }
  const sig = bundleSig(); if (sig === ALLSIG) { BUNDLE.pending = false; return; }
  clearTimeout(BUNDLE.t); BUNDLE.busy = true;
  try {
    let json = "{" + BUNDLE_KEYS.filter(k => PUBRAW[k] != null).map(k => JSON.stringify(k) + ":" + PUBRAW[k]).join(",") + "}";
    // 1MB を超えるときは空にして、公開サイトには個別のドキュメントを読ませる
    if (new TextEncoder().encode(json).length > 1000000) json = "";
    await F.setDoc(F.doc(F.db, "public", "all"), { json, sig, at: now(), ghAt: GHP.ghAt || 0 });   // ghAt（前回 GitHub に出した時刻）は残す
    ALLSIG = sig; BUNDLE.failed = false; GHP.gh = ""; GHP.at = now();
  } catch (e) { BUNDLE.failed = true; BUNDLE.pending = false; setTimeout(scheduleBundle, 30000); scheduleGh(); throw e; } finally { BUNDLE.busy = false; }
  scheduleBundle(); scheduleGh();
}
/* ---- 公開データを GitHub（data/all.json）にも置く ----
   公開サイトは GitHub Pages の data/all.json を読む（Firestore を読まない＝閲覧で読み取り枠・費用を使わない）。
   public/all が変わってから少し落ち着いたら（GH_QUIET）、前回から GH_MIN 空けて1コミット。GitHub Pages の作り直しは1時間に10回が目安。
   反映済みかどうかは public/all の gh（公開した sig）・ghAt で全員が分かる。開いている管理画面のどれかが出せばよい */
const GH_QUIET = 60 * 1000, GH_MIN = 6 * 60 * 1000;
const GHP = { gh: "", ghAt: 0, at: 0, t: null, due: 0, busy: false, err: "" };
const needGh = () => !!(GH && ALLSIG && GHP.gh !== ALLSIG && !BUNDLE.pending);
function scheduleGh() {
  clearTimeout(GHP.t); GHP.t = null; GHP.due = 0;
  if (needGh() && !GHP.busy) {
    const wait = Math.max(GH_QUIET - (now() - GHP.at), GH_MIN - (now() - GHP.ghAt), 0) + Math.random() * 15000;
    GHP.due = Date.now() + wait; GHP.t = setTimeout(() => ghPublish(), wait);
  }
  ghStatus();
}
function ghStatusHtml() {
  if (!ALLSIG) return "";
  if (!GH) return `<span class="ghpub warn" title="公開サイトは Firestore から読むままです">公開サイト：GitHub 連携が未登録</span>`;
  // 切り抜き位置を変えたのにサムネイル画像に反映していないものが多いと、公開サイトでは元の画像のまま（ずれた位置）で表示される
  const ub = cropUnbaked().length, cw = ub ? `<span class="ghpub warn">サムネイルの切り抜き位置が <b>${ub}件</b> 未反映です（公開サイトでは前の位置のまま） <button class="btn small" data-a="cropbake">まとめて反映する</button></span> ` : "";
  if (GHP.busy) return cw + `<span class="ghpub mid">公開サイトに反映中…</span>`;
  if (GHP.err) return cw + `<span class="ghpub warn">公開サイトへの反映に失敗：${esc(GHP.err)} <button class="btn small" data-a="ghpubnow">もう一度</button></span>`;
  if (BUNDLE.pending || GHP.gh !== ALLSIG) { const m = GHP.due ? Math.max(1, Math.ceil((GHP.due - Date.now()) / 60000)) : 0; return cw + `<span class="ghpub mid" title="${esc(`pending:${BUNDLE.pending} busy:${BUNDLE.busy} failed:${BUNDLE.failed} sig:${ALLSIG} gh:${GHP.gh || "-"}`)}">公開サイト：反映待ち${m ? `（約${m}分後に自動で反映）` : ""} <button class="btn small" data-a="ghpubnow">今すぐ公開</button></span>`; }
  return cw + `<span class="ghpub ok">公開サイト：反映済み（${fmtTime(GHP.ghAt)}）</span>`;
}
function ghStatus() { document.querySelectorAll(".ghpubwrap").forEach(el => { const h = ghStatusHtml(); if (el._h !== h) { el.innerHTML = h; el._h = h; } }); }
setInterval(ghStatus, 30000);
// 公開データ一式（public/all と同じ中身。GitHub には 1MB の上限が無いので常に全部入れる）
const bundleJson = () => "{" + BUNDLE_KEYS.filter(k => PUBRAW[k] != null).map(k => JSON.stringify(k) + ":" + PUBRAW[k]).join(",") + `,"_at":${now()}}`;
// 検索エンジン用のサイトマップ（公開サイトの各ページの URL。index.html の urlState と同じ形）。data/all.json と一緒に出す
const SITE_ORIGIN = "https://rxrwiki.com/";
function sitemapXml() {
  const tb = k => { try { const d = JSON.parse(PUBRAW[k] || "null"); return d && d.headers ? d : { headers: [], rows: [] }; } catch (e) { return { headers: [], rows: [] }; } };
  const urls = [""].concat(["tips", "guide", "faq", "updates", "credits", "chars", "swords", "rank", "knights", "ctier", "scripts", "babel", "feed", ...(window.SITE && window.SITE.hideSeal ? [] : ["seal"]), "events"].map(t => "?tab=" + t));
  try { (JSON.parse(PUBRAW.tips || "null") || { list: [] }).list.forEach(x => urls.push("?tip=" + encodeURIComponent(x.id))); } catch (e) { }
  const add = (k, cols, fn) => { const d = tb(k), ix = c => d.headers.indexOf(c); d.rows.forEach(r => { const v = c => { const i = ix(c); return i >= 0 ? String(r[i] == null ? "" : r[i]).trim() : ""; }; const u = fn(v); if (u) urls.push(u); }); };
  const q = (k, v) => v ? `?${k}=${encodeURIComponent(v)}` : "";
  add("chars", 0, v => v("実装") === "未実装" ? "" : q("char", v("ID")));
  add("scripts", 0, v => v("実装") === "未実装" ? "" : q("script", v("ID") || v("名前")));
  add("babel", 0, v => v("階層") ? q("floor", (v("バベル種類") || "バベル") + "|" + v("階層")) : "");
  if (!(window.SITE && window.SITE.hideSeal)) add("seals", 0, v => v("封印戦名") ? q("floor", "封印戦|" + (v("ID") || v("封印戦名"))) : "");
  add("events", 0, v => q("event", v("ID") || v("イベント名")));
  add("people", 0, v => q("knight", v("ID") || v("名前")));
  add("swords", 0, v => q("sword", v("ID") || v("名前")));
  const x = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + [...new Set(urls)].map(u => `<url><loc>${x(SITE_ORIGIN + u)}</loc></url>`).join("\n") + "\n</urlset>\n";
}
async function ghPublish(force) {
  if (!GH || GHP.busy || !ALLSIG || (!force && !needGh())) { scheduleGh(); return; }
  const sig = ALLSIG, body = bundleJson();
  GHP.busy = true; GHP.err = ""; ghStatus();
  try {
    const br = GH.branch || "main";
    for (let attempt = 0; attempt < GH_TRY; attempt++) {
      const ref = await gh(`/git/ref/heads/${br}`); const base = ref.object.sha;
      const commit = await gh(`/git/commits/${base}`);
      const t = await gh("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: commit.tree.sha, tree: [{ path: "data/all.json", mode: "100644", type: "blob", content: body }, { path: "sitemap.xml", mode: "100644", type: "blob", content: sitemapXml() }] }) });
      if (t.sha === commit.tree.sha) break;   // ほかの人がもう同じ内容を出していた
      const c = await gh("/git/commits", { method: "POST", body: JSON.stringify({ message: `公開データを更新\n\n管理画面から ${meName()}`, tree: t.sha, parents: [base] }) });
      try { await gh(`/git/refs/heads/${br}`, { method: "PATCH", body: JSON.stringify({ sha: c.sha, force: false }) }); break; }
      catch (e) { if (e.status === 422 && attempt < GH_TRY - 1) { await ghWait(attempt); continue; } throw e; }
    }
    // 出した内容が今の public/all のままなら「反映済み」にする（途中で変わっていたら次の回で出す）
    if (ALLSIG === sig) await F.setDoc(F.doc(F.db, "public", "all"), { gh: sig, ghAt: now() }, { merge: true });
  } catch (e) { console.warn(e); GHP.err = ghErr(e).replace(/^GitHub へのアップロードに失敗しました：/, ""); }
  GHP.busy = false; scheduleGh();
}
function pubState(k) {
  if (!seeded(k)) return { cls: "warn", t: "未登録" };
  if (!PUB[k]) return { cls: "mid", t: "反映中…" };
  if (PUB[k].sig !== sigOf(k)) return { cls: "mid", t: "反映中…" };
  if (BUNDLE_KEYS.includes(k) && BUNDLE.pending) return { cls: "mid", t: "反映中…" };
  return { cls: "ok", t: "公開中" };
}

/* ================= presence ================= */
function setPresence() {
  if (!S.user || !ED.id) return;
  F.setDoc(F.doc(F.db, "editing", S.user.uid), { name: meName(), k: ED.k, id: ED.id, at: now() }).catch(() => { });
}
function clearPresence() {
  if (!S.user) return;
  F.deleteDoc(F.doc(F.db, "editing", S.user.uid)).catch(() => { });
}
window.addEventListener("pagehide", () => { if (S.open) clearPresence(); });
function othersOn(k, id) {
  return Object.entries(EDITING).filter(([uid, e]) => S.user && uid !== S.user.uid && e.k === k && e.id === id && now() - (e.at || 0) < STALE).map(([, e]) => e);
}

/* ================= shell ================= */
const TABS = [["home", "ホーム"], ["edit", "データ編集"], ["tier", "Tier表"], ["todo", "入力状況"], ["news", "お知らせ"], ["tips", "Tips"], ["guide", "ガイド・Q&A"], ["io", "読み込み・書き出し"], ["img", "画像"], ["log", "変更履歴"], ["fb", "ご意見"], ["posts", "投稿"], ["ownst", "所持率"], ["test", "テスト"], ["stats", "アクセス"], ["members", "メンバー"]];
function renderNav() {
  if (!S.role) { NAV.innerHTML = ""; return; }
  const nf = S.fbNew || 0;
  NAV.innerHTML = TABS.map(([k, l]) => `<button role="tab" data-atab="${k}" aria-selected="${S.tab === k}"${ATAB_MAIN.includes(k) ? "" : ' class="atsub"'}>${l}${k === "fb" && nf ? `<span class="nbadge">${nf}</span>` : ""}</button>`).join("")
    // スマホ：よく使う4つ＋「その他」（押すと下から全部のタブ）
    + (() => { const cur = TABS.find(([k]) => k === S.tab); const other = cur && !ATAB_MAIN.includes(cur[0]); return `<button class="atmore" data-atmore="1" aria-selected="${!!other}">${other ? esc(cur[1]) : "その他"} ▾${nf && S.tab !== "fb" ? `<span class="nbadge">${nf}</span>` : ""}</button>`; })();
}
const ATAB_MAIN = ["home", "edit", "tier", "todo"];
const ATAB_GROUPS = [["入力", ["home", "edit", "tier", "todo", "news", "tips", "guide"]], ["運営", ["fb", "posts", "test", "ownst", "stats", "log"]], ["設定", ["img", "io", "members"]]];
let ATDLG = null;
function openAtMenu() {
  if (!ATDLG) { ATDLG = document.createElement("dialog"); ATDLG.id = "dlgAtMenu"; document.body.appendChild(ATDLG); ATDLG.addEventListener("click", e => { if (e.target === ATDLG) ATDLG.close(); const b = e.target.closest("[data-atgo]"); if (b) { ATDLG.close(); NAV.querySelector(`[data-atab="${b.dataset.atgo}"]`).click(); } if (e.target.closest("[data-atx]")) ATDLG.close(); }); }
  const nf = S.fbNew || 0, L = Object.fromEntries(TABS);
  ATDLG.innerHTML = `<div class="atmhead"><b>管理画面のメニュー</b><button class="dlgx" data-atx="1" aria-label="閉じる">✕</button></div>${ATAB_GROUPS.map(([g, ks]) => `<p class="atmg">${g}</p><div class="atmgrid">${ks.filter(k => L[k]).map(k => `<button data-atgo="${k}" aria-pressed="${S.tab === k}">${esc(L[k])}${k === "fb" && nf ? `<span class="nbadge">${nf}</span>` : ""}</button>`).join("")}</div>`).join("")}`;
  ATDLG.showModal();
}
NAV.addEventListener("click", e => {
  if (e.target.closest("[data-atmore]")) { openAtMenu(); return; }
  const b = e.target.closest("[data-atab]"); if (!b) return;
  const t = b.dataset.atab;
  if ((S.tab === "edit" || S.tab === "tier") && t !== S.tab) { R.setMain(null); R.setTierEdit(false); }
  S.tab = t; renderAll(); window.scrollTo(0, 0);
});
function renderAll() { if (S.open) document.body.dataset.tab = "admin"; renderNav(); renderAdmin(false); }
let softT = null;
function softRender() { if (!S.open) return; if (document.activeElement && document.activeElement.id === "myname") return; clearTimeout(softT); softT = setTimeout(() => renderAdmin(true), 80); }
// 上の「名前」「データ」の開いた状態（管理画面は描き直しが多いので覚えておく）
const TOPOPEN = { who: false, pub: false, more: false };
document.addEventListener("toggle", e => { const d = e.target; if (!(d instanceof HTMLDetailsElement)) return; if (d.classList.contains("whoami")) TOPOPEN.who = d.open; else if (d.classList.contains("pubbox") || d.classList.contains("ahpubd")) TOPOPEN.pub = d.open; else if (d.classList.contains("edmore")) TOPOPEN.more = d.open; }, true);
document.addEventListener("click", e => { if (TOPOPEN.more && !e.target.closest(".edmore")) { const d = document.querySelector(".edmore[open]"); if (d) d.open = false; } if (TOPOPEN.who && !e.target.closest(".whoami")) { const d = document.querySelector(".whoami[open]"); if (d) d.open = false; } });
// 名前を決める欄（表示名がまだのときと「表示名を変更」のとき）
function nameBox() { return `${S.nameEdit || (S.role && S.nameSet === false) ? `<div class="astatus ${S.nameSet ? "" : "warn"}">${S.nameSet ? "" : "<b>表示名を決めてください。</b>変更履歴やメンバー一覧には、Google のアカウント名ではなくこの名前が表示されます。"}<div class="addcol" style="margin-top:6px"><input id="myname" maxlength="30" placeholder="表示名（例：ねぎ）" value="${esc(S.dname || "")}"><button class="btn primary small" data-a="namesave">保存</button>${S.nameSet ? `<button class="btn small" data-a="nameedit">やめる</button>` : ""}</div></div>` : ""}`; }
// ホーム以外のタブの上：大事な警告だけ（公開の状態・名前・ログアウトはホームに）
function userBar() {
  if (S.tab === "home") return rulesWarn() + nameBox();
  const gh = ghStatusHtml();
  return rulesWarn() + (/ghpub warn/.test(gh) ? `<div class="ghpubwrap">${gh} <button class="aclink2 edlink" data-atgo="home">ホームで確認</button></div>` : "") + nameBox();
}
function rulesWarn() { return S.rulesOld ? `<div class="astatus warn conflict"><b>Firestore のルールが古いままのため、保存ができません。</b>Firebase コンソール → Firestore Database → ルール に、<a href="https://github.com/negiramen1922/RxRDB/blob/main/firestore.rules" target="_blank" rel="noopener">最新の firestore.rules</a> を丸ごと貼り付けて「公開」し、このページを再読み込みしてください。</div>` : ""; }
function statusBarRaw() { const t = S.tab; S.tab = "home"; const h = statusBar(); S.tab = t; return h; }
function statusBar() {
  if (!allReady()) return `<div class="astatus">データを読み込んでいます…</div>`;
  const notSeeded = TABLES.filter(k => !seeded(k));
  if (notSeeded.length) return `<div class="astatus warn">まだ取り込んでいないデータがあります（${notSeeded.map(k => TLABEL[k]).join("・")}）。<button class="btn small primary" data-a="seed" ${SEEDING ? "disabled" : ""}>${SEEDING ? "登録中…" : "今のデータを取り込む"}</button></div>`;
  if (S.tab !== "home") return "";
  const ps = TABLES.map(k => pubState(k)), nmid = ps.filter(p => p.cls !== "ok").length;
  return `<details class="astatus ok pubbox"${TOPOPEN.pub ? " open" : ""}><summary>データ ${nmid ? `<span class="mb mid">反映中 ${nmid}</span>` : `<span class="mb ok">すべて公開中</span>`}<span class="count">表ごとの件数</span></summary><div class="pubrow">${TABLES.map((k, i) => { const p = ps[i]; return `<span>${TLABEL[k]} ${T[k].rows.size}件 <span class="mb ${p.cls}">${p.t}</span></span>`; }).join("")}<span class="count">保存すると管理画面にはすぐ、公開サイトには数分で反映されます</span></div></details>`;
}
function renderAdmin(soft) {
  if (!S.open) return;
  if (!S.authReady) { AM.innerHTML = `<div class="empty"><h2>読み込み中…</h2></div>`; return; }
  if (!S.user) { renderLogin(); return; }
  if (!S.role) { renderDenied(); return; }
  ensureLazy(S.tab);
  if (S.tab === "home") renderHome();
  else if (S.tab === "edit") renderEdit(soft);
  else if (S.tab === "io") { if (!(soft && IO.text)) renderIO(); }
  else if (S.tab === "img") { if (!(soft && IM.files.length)) renderImg(); }
  else if (S.tab === "tier") renderTierTab(soft);
  else if (S.tab === "news") { if (!(soft && NW.edit)) renderNews(); }
  else if (S.tab === "todo") renderTodo();
  else if (S.tab === "guide") { if (!(soft && GD.dirty)) renderGuideTab(); }
  else if (S.tab === "tips") { if (!(soft && TP.d)) renderTipsTab(); }
  else if (S.tab === "log") renderLog();
  else if (S.tab === "fb") renderFb();
  else if (S.tab === "posts") renderPostsTab();
  else if (S.tab === "ownst") { if (!OS.data && !OS.busy && !OS.err) loadOwnStat(); else renderOwnStat(); }
  else if (S.tab === "test") { if (!(soft && TS.dirty)) renderTest(); }
  else if (S.tab === "stats") renderStats(soft);
  else if (S.tab === "members") renderMembers(soft);
}
// 管理画面のホーム：公開の状態（たたむ）・メニュー（カード）・ログイン中の人
const AHI = { edit: "pen", tier: "tier", todo: "check", news: "mail", tips: "info", guide: "hand", fb: "chat", posts: "team", test: "check", ownst: "heart", stats: "eye", log: "refresh", img: "camera", io: "rows", members: "user" };
const AHD = { edit: "キャラ・スクリプト・バベルなどの表を直す", tier: "運営Tier表を並べる", todo: "まだ入っていないデータを見る", news: "公開サイトのお知らせを書く", tips: "Tips の記事を書く・公開する", guide: "使い方ガイドと Q&A を直す", fb: "届いた不具合・ご要望に対応する", posts: "みんなの攻略の通報・非表示", test: "テスターの記録とチェック項目", ownst: "みんなの所持率を集計する", stats: "過去のアクセス数", log: "変更の記録・元に戻す", img: "画像を入れる・切り抜き位置", io: "スプレッドシート・data/*.json", members: "編集できる人を招待する" };
const AHTI = { chars: "user", scripts: "grid", swords: "pen", babel: "tier", seals: "pin", people: "team", styles: "rows", bosses: "warn", events: "cal", options: "filter" };
const AHTD = { chars: "キャラのステータス・スキル・画像", scripts: "スクリプトの効果・ステータス", swords: "魔剣の効果・入手方法", babel: "階層のボス・解析データ・編成例", seals: "封印戦のステージ効果", people: "騎士のプロフィール・立ち絵", styles: "スタイルの名前・略称", bosses: "ボスの名前・説明・絵", events: "イベントの日付・実装キャラ", options: "プルダウンの選択肢・アイコン" };
const AHG = { 入力: "Tier表・お知らせ・記事", 運営: "サイトを見守る", 設定: "画像・バックアップ・メンバー" };
// ホームの「すぐ開く」：名前で探して編集・バベルの最新階層（データ／Tier表）・表ごとの一覧
const AHQ_K = ["chars", "scripts", "babel", "people", "swords", "events", "bosses", "seals", "styles"];
const qn = x => String(x || "").normalize("NFKC").toLowerCase().replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/\s+/g, "");
function quickHtml() {
  const bt = [];
  T.babel.rows.forEach((r, id) => { const c = r.c || {}; const t = c["バベル種類"] || "バベル", n = parseFloat(c["階層"]); if (!isFinite(n)) return; const o = bt.find(x => x.t === t); if (!o) bt.push({ t, n, id, c }); else if (n > o.n) Object.assign(o, { n, id, c }); });
  const order = (R.TYPES || []); bt.sort((a, b) => (order.indexOf(a.t) + 99 * (order.indexOf(a.t) < 0)) - (order.indexOf(b.t) + 99 * (order.indexOf(b.t) < 0)));
  const face = c => { const u = R.BOSS && R.BOSS[bossId(c["ボス"]) || c["ボス"]]; return u ? `<img src="${esc(u)}" alt="">` : `<span class="flnum">${esc(c["階層"] || "")}</span>`; };
  return `<section class="ahgrp ahquick"><h3>探して開く<small>名前で探して、そのまま編集</small></h3>
  <div class="ahsearch"><input id="ahq" type="search" placeholder="キャラ・スクリプト・階層・騎士・イベントなどの名前" autocomplete="off" value="${esc(AHQ.q)}"><div id="ahres">${ahqRes()}</div></div>
</section>`;
}
const AHQ = { q: "" };
function ahqRes() {
  const q = qn(AHQ.q); if (!q) return "";
  const out = [];
  for (const k of AHQ_K) { if (!T[k]) continue; for (const [id, r] of T[k].rows) { const c = r.c || {}; const hay = qn([labelOf(k, c), c["ID"], c["よみ"], c["ひらがな"], c["ふりがな"], k === "babel" ? bossName(c["ボス"]) : ""].join(" ")); if (hay.includes(q)) { out.push([k, id, c]); if (out.length >= 12) break; } } if (out.length >= 12) break; }
  if (!out.length) return `<p class="count">見つかりません</p>`;
  return `<div class="ahrl">${out.map(([k, id, c]) => `<button data-ahrow="${k}|${esc(id)}"><span class="ahrth">${k === "babel" ? `<span class="flnum">${esc(c["階層"] || "")}</span>` : ["chars", "scripts"].includes(k) ? thumbOf(k, c) : k === "people" && R.KN && R.KN[c["ID"] || c["名前"]] ? `<img src="${esc(R.KN[c["ID"] || c["名前"]])}" alt="">` : ""}</span><b>${esc(labelOf(k, c))}${k === "babel" ? ` <small>${esc(bossName(c["ボス"]) || "")}</small>` : ""}</b><span class="ahrk">${esc(TLABEL[k])}</span></button>`).join("")}</div>`;
}
document.addEventListener("input", e => { if (e.target.id !== "ahq") return; AHQ.q = e.target.value; const r = document.getElementById("ahres"); if (r) r.innerHTML = ahqRes(); });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-ahrow],[data-ahtier],[data-ahnew]"); if (!b || !AM.contains(b)) return;
  const ds = b.dataset;
  if (ds.ahrow) { const i = ds.ahrow.indexOf("|"), k = ds.ahrow.slice(0, i), id = ds.ahrow.slice(i + 1); S.tab = "edit"; ED.k = k; ED.listK = k; renderAll(); openEditor(k, id); return; }
  if (ds.ahtier) { R.setTierCtx("babel"); R.setCurFloor(ds.ahtier); S.tab = "tier"; renderAll(); window.scrollTo(0, 0); return; }
  if (ds.ahnew) { S.tab = "edit"; ED.k = ds.ahnew; ED.listK = ds.ahnew; renderAll(); resetEd(); edAction("new"); return; }
});
function renderHome() {
  const nf = S.fbNew || 0, L = Object.fromEntries(TABS);
  const ready = allReady() && !TABLES.some(k => !seeded(k));
  const ps = ready ? TABLES.map(k => [k, pubState(k)]) : [], nmid = ps.filter(([, p]) => p.cls !== "ok").length;
  const card = k => `<button class="ahm" data-atgo="${k}"><span class="ahmi">${window.svgI ? svgI(AHI[k] || "grid") : ""}</span><span class="ahmt"><b>${esc(L[k])}${k === "fb" && nf ? `<span class="nbadge">${nf}</span>` : ""}</b><small>${esc(AHD[k] || "")}</small></span><span class="ahmgo">›</span></button>`;
  const tcard = k => `<button class="ahm" data-ahgo="${k}"><span class="ahmi">${window.svgI ? svgI(AHTI[k] || "grid") : ""}</span><span class="ahmt"><b>${esc(TLABEL[k])}${k !== "options" && T[k] ? `<span class="ahcnt">${T[k].rows.size}件</span>` : ""}</b><small>${esc(AHTD[k] || "")}</small></span><span class="ahmgo">›</span></button>`;
  AM.innerHTML = userBar() + `<div class="toolbar"><h2><small>ADMIN</small>管理画面ホーム</h2></div>
  <details class="ahcard ahpubd"${TOPOPEN.pub ? " open" : ""}><summary><b>公開サイト</b>${ready ? (nmid ? `<span class="mb mid">反映中 ${nmid}</span>` : `<span class="mb ok">すべて公開中</span>`) : ""}<span class="ahgh">${ghStatusHtml() || ""}</span><span class="ahopen">表ごと ▾</span></summary>
  ${ready ? `<div class="ahpub">${ps.map(([k, p]) => `<button data-ahgo="${k}"><b>${esc(TLABEL[k])}</b><span>${T[k].rows.size}件</span><span class="mb ${p.cls}">${p.t}</span></button>`).join("")}</div><p class="count" style="margin:6px 0 0">保存すると管理画面にはすぐ、公開サイトには数分で反映されます。表を押すとその表の編集へ。</p>` : `<div id="adstatus">${statusBarRaw()}</div>`}</details>
  ${ready ? quickHtml() : ""}
  <section class="ahgrp"><h3>データ<small>表ごとに一覧を開く</small></h3><div class="ahms">${EDORDER.map(tcard).join("")}</div></section>
  ${ATAB_GROUPS.map(([g, ks]) => `<section class="ahgrp"><h3>${g}<small>${AHG[g] || ""}</small></h3><div class="ahms">${ks.filter(k => L[k] && k !== "home" && k !== "edit").map(card).join("")}</div></section>`).join("")}
  <section class="ahcard ahme"><div class="ahwho">${S.user.photoURL ? `<img src="${esc(S.user.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="ahmi">${window.svgI ? svgI("user") : ""}</span>`}<span class="ahmt"><b>${esc(meName())} <span class="rolebadge">${S.role === "owner" ? "オーナー" : "編集者"}</span></b><small>${esc(me())}</small></span></div><div class="row2"><button class="btn small" data-a="nameedit">表示名を変更</button><button class="btn small" data-a="logout">ログアウト</button></div></section>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-atgo],[data-ahgo]"); if (!b || !AM.contains(b) && !b.closest(".ghpubwrap")) return;
  if (b.dataset.ahgo) { ED.k = b.dataset.ahgo; NAV.querySelector('[data-atab="edit"]').click(); return; }
  if (b.closest("#dlgAtMenu")) return;
  const t = NAV.querySelector(`[data-atab="${b.dataset.atgo}"]`); if (t) t.click();
});
function renderLogin(err) {
  renderNav();
  AM.innerHTML = `<div class="empty login"><h2>管理者ログイン</h2><p>データの編集は、招待されたメンバーだけができます。<br>招待されたメールアドレスの Google アカウントでログインしてください。</p>
  <div class="row"><button class="btn primary" data-a="login">Google でログイン</button></div>${err ? `<p class="err">${esc(err)}</p>` : ""}</div>`;
}
function renderDenied() {
  renderNav();
  if (S.deny === "rules") {
    AM.innerHTML = `<div class="empty login"><h2>Firestore のルールが古いままです</h2><p><b>${esc(me())}</b> はオーナーですが、Firebase 側のルールがまだこのアドレスを許可していません。<br>Firebase コンソール → Firestore Database → <b>ルール</b> に、<a href="https://github.com/negiramen1922/RxRDB/blob/main/firestore.rules" target="_blank" rel="noopener">最新の firestore.rules</a> を丸ごと貼り付けて「公開」し、このページを再読み込みしてください。</p>
    <div class="row"><button class="btn primary" data-a="reload">再読み込み</button><button class="btn" data-a="logout">ログアウト</button></div></div>`;
    return;
  }
  if (S.deny === "net") {
    AM.innerHTML = `<div class="empty login"><h2>Firestore に接続できません</h2><p>${esc(S.denyMsg || "")}</p><div class="row"><button class="btn primary" data-a="reload">再読み込み</button><button class="btn" data-a="logout">ログアウト</button></div></div>`;
    return;
  }
  AM.innerHTML = `<div class="empty login"><h2>編集の権限がありません</h2><p><b>${esc(me())}</b> はまだメンバーに登録されていません。<br>オーナーにこのメールアドレスを伝えて、「メンバー」に追加してもらってください。追加されたらページを再読み込みすると使えます。</p>
  <div class="row"><button class="btn" data-a="copyme">メールアドレスをコピー</button><button class="btn" data-a="logout">ログアウト</button></div></div>`;
}
async function login() {
  try { await F.signInWithPopup(F.auth, new F.GoogleAuthProvider()); }
  catch (e) {
    const c = e && e.code || "";
    if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return;
    if (c === "auth/unauthorized-domain") renderLogin(`このドメイン（${location.hostname}）がログイン用に登録されていません。Firebase の Authentication → 設定 → 承認済みドメイン に追加してください。`);
    else if (c === "auth/popup-blocked") renderLogin("ポップアップがブロックされました。ブラウザでこのサイトのポップアップを許可してください。");
    else renderLogin("ログインできませんでした：" + (e.message || c));
  }
}

/* ================= data editing ================= */
const ED = { manual: {}, k: "chars", q: "", id: null, isNew: false, draft: null, base: null, baseRev: null, dirty: false, confirmDel: false, newCol: "", remote: null, gone: false, saving: false, conflict: null, leaveOk: false };
function resetEd() { Object.assign(ED, { lock: null, manual: {}, id: null, isNew: false, draft: null, base: null, baseRev: null, dirty: false, confirmDel: false, remote: null, gone: false, conflict: null }); }
function keyOf(k, hd, r) { const g = n => { const i = hd.indexOf(n); return i >= 0 ? String(r[i] || "").trim() : ""; }; return KEYCOLS[k].map(g).join("|"); }
function keyOfCells(k, c) { return KEYCOLS[k].map(n => String(c[n] || "").trim()).join("|"); }
function labelOf(k, c) {
  if (k === "babel") return `${c["バベル種類"] || ""} DEEP ${c["階層"] || ""}`.trim();
  if (k === "chars") return c["キャラ名"] || c["ID"] || "(名前なし)";
  if (k === "styles") return c["スタイル"] || "(名前なし)";
  if (k === "seals") return c["封印戦名"] || "(名前なし)";
  if (k === "teams") return `${c["編成名"] || "(名前なし)"}（${teamPlace(c["バベル種類"], c["階層"])}）`;
  if (k === "events") return c["イベント名"] || "(名前なし)";
  return c["名前"] || "(名前なし)";
}
function thumbOf(k, c) {
  if (k === "chars") { const u = R.IMG[c["ID"]]; return u ? `<img src="${esc(u)}" alt="">` : `<span class="noimg"></span>`; }
  if (k === "scripts") { const u = R.SIMG[idOf("scripts", c)]; return u ? `<img src="${esc(u)}" alt="">` : `<span class="noimg"></span>`; }
  return `<span class="flnum">${esc(c["階層"] || "")}</span>`;
}
function loadRow(k, id) {
  const r = T[k].rows.get(id); if (!r) return;
  ED.id = id; ED.isNew = false;
  ED.base = Object.assign({}, r.c); ED.draft = Object.assign({}, r.c); ED.baseRev = r.rev;
  ED.dirty = false; ED.confirmDel = false; ED.remote = null; ED.gone = false; ED.conflict = null;
}
const EDORDER = ["chars", "scripts", "swords", "babel", "seals", "people", "styles", "bosses", "events", "options"];
const EDEN = { chars: "CHARACTERS", scripts: "SCRIPTS", babel: "FLOOR LIST", seals: "SEAL BATTLE", swords: "DEMON SWORDS", people: "KNIGHTS", styles: "STYLES", bosses: "BOSSES", events: "EVENTS", options: "OPTIONS", teams: "TEAMS" };
const EDGROUP = { babel: "", teams: "", seals: "", chars: "", scripts: "", swords: "", people: "master", styles: "master", bosses: "master", events: "master", options: "master" };
let DLG = null;
function edDialog() {
  if (DLG) return DLG;
  DLG = document.createElement("dialog"); DLG.id = "dlgEdit"; DLG.className = "wide";
  DLG.innerHTML = `<div class="dlg" id="edBody"></div>`;
  document.body.appendChild(DLG);
  DLG.addEventListener("click", onAdminClick);
  DLG.addEventListener("cancel", e => { if (ED.dirty && !ED.leaveOk) { e.preventDefault(); ED.leaveOk = true; toast("保存していない変更があります。もう一度 Esc を押すと破棄して閉じます", 3500); } });
  DLG.addEventListener("close", () => { clearPresence(); const back = ED.listK && ED.k !== ED.listK; if (back) ED.k = ED.listK; resetEd(); ED.leaveOk = false; if (back && S.tab === "edit") renderEdit(false); });
  return DLG;
}
/* ---- GitHub の data/*.json にあって、まだ取り込んでいない行を知らせる ---- */
const GHNEW = {};   // k -> {file, added:[keys], changed:n, at}
async function checkGhNew(k) {
  if (!TABLES.includes(k) || !seeded(k)) return;
  if (GHNEW[k] && now() - GHNEW[k].at < 60e3) return;
  GHNEW[k] = { at: now(), added: [], changed: 0, busy: true };
  try {
    const d = await staticJson(`data/${k}.json`);
    const sig = R.hashId(JSON.stringify(d));
    let hidden = false; try { hidden = localStorage.getItem("rxr-ghnew-hide-" + k) === sig; } catch (e) { }
    const df = diffTables(k, curData(k), d);
    const dk = T[k].delKeys || {}; const added = df.added.filter(x => !dk[x]);
    GHNEW[k] = { at: now(), file: d, sig, added: hidden ? [] : added, deleted: df.added.length - added.length, changed: df.changed.length };
  } catch (e) { GHNEW[k] = { at: now(), added: [], changed: 0 }; }
  const gn = document.getElementById("ghnew"); if (gn && ED.k === k) gn.innerHTML = ghNewHtml(k);
}
function ghNewHtml(k) {
  if (!TABLES.includes(k) || !seeded(k)) return "";
  const g = GHNEW[k]; if (!g) { checkGhNew(k); return ""; }
  if (!g.added || !g.added.length) return "";
  // GitHub のファイルは予備（古いことが多い）。内容が違う行を上書きすると管理画面の編集が消えるので、ここでは「無い行の追加」だけにする
  return `<div class="astatus warn ghnewbar"><b>GitHub の data/${k}.json に、管理画面に無い${TLABEL[k]}が ${g.added.length} 件あります</b><span class="count">${esc(g.added.slice(0, 6).join("、"))}${g.added.length > 6 ? " ほか" : ""}（管理画面で削除・名前変更した行の古いデータのこともあります${g.deleted ? `。管理画面で削除した ${g.deleted} 件は出していません` : ""}）</span>
  <span class="row2"><button class="btn small primary" data-a="ghimportnew" ${g.busy ? "disabled" : ""}>${g.busy ? "追加中…" : `${g.added.length}件を追加する`}</button><button class="btn small" data-a="ghhide" ${g.busy ? "disabled" : ""}>このお知らせを消す</button></span></div>`;
}
async function ghImport(onlyNew) {
  const k = ED.k; const g = GHNEW[k]; if (!g || !g.file) return;
  g.busy = true; document.getElementById("ghnew").innerHTML = ghNewHtml(k);
  try {
    let inc = g.file;
    if (onlyNew) { const add = new Set(g.added); inc = { headers: g.file.headers, rows: g.file.rows.filter(r => add.has(keyOf(k, g.file.headers, r))) }; }
    const r = await applyTable(k, inc, "merge", "import");
    toast(`${TLABEL[k]}を取り込みました（追加${r.added}・更新${r.changed}）`, 6000);
    delete GHNEW[k];
  } catch (e) { g.busy = false; toast(fbErr(e), 8000); }
  const gn = document.getElementById("ghnew"); if (gn) gn.innerHTML = ghNewHtml(k);
}
function presHtml() {
  const list = Object.entries(EDITING).filter(([uid, e]) => S.user && uid !== S.user.uid && now() - (e.at || 0) < STALE && T[e.k] && T[e.k].rows.get(e.id));
  if (!list.length) return "";
  return `<div class="preslist">いま編集中：${list.map(([, e]) => `<span class="pres">✎ ${esc(e.name || "メンバー")}</span> ${esc(TLABEL[e.k])}「${esc(labelOf(e.k, T[e.k].rows.get(e.id).c || {}))}」`).join("　")}</div>`;
}
// 一覧の上の、表ごとの道具（件数が変わるので一覧を描き直すたびに更新する）
function edToolsHtml(k) { if (k !== "chars") return ""; const n = nameOdd().length; return `<details class="edmore"${TOPOPEN.more ? " open" : ""}><summary class="btn">その他の機能${n ? ` <span class="nbadge">${n}</span>` : ""} ▾</summary><div class="edmenu"><button class="btn small" data-a="bulkrar">レアリティ・実装をまとめて入力</button>${n ? `<button class="btn small" data-a="fixnames">キャラ名の表記をそろえる（${n}人）</button>` : ""}</div></details>`; }
function renderEdit(soft) {
  if (!allReady()) { AM.innerHTML = userBar() + statusBar(); return; }
  // 一覧の表（ED.listK）と、編集ダイアログで開いている表（ED.k）は別のことがある（バベルから編成例を開いたときなど）
  let k = DLG && DLG.open && ED.listK ? ED.listK : ED.k;
  if (!EDORDER.includes(k)) k = "babel";   // 編成例はバベル・封印戦の編集画面から開く（一覧のタブは無い）
  ED.listK = k;
  const seg = `<div class="seg edseg">${EDORDER.map((t, i) => `${i && EDGROUP[t] && !EDGROUP[EDORDER[i - 1]] ? '<span class="segsep">マスター</span>' : ""}<button data-edk="${t}" aria-pressed="${k === t}">${TLABEL[t]}</button>`).join("")}</div>`;
  if (k !== "options" && !seeded(k)) {
    R.setMain(null);
    const base3 = ["chars", "scripts", "babel"].every(seeded);
    AM.innerHTML = userBar() + `<div class="toolbar">${seg}</div><div class="empty seedbox">${base3 ? `<h2>${TLABEL[k]}の表を作ります</h2><p>騎士（名前・ふりがな・性別・騎士団・階級など）・スタイル・ボスの表を、今のデータから自動で作ります（イベントは空の表を作ります）。<br>作ったあとは、キャラの騎士団・階級・性別は騎士の設定から自動で入るようになります。</p>` : `<h2>最初に、今のデータを管理画面に取り込みます</h2><p>公開サイトに出ているデータ（バベル ${countStatic("babel")}・キャラ ${countStatic("chars")}・スクリプト ${countStatic("scripts")}）は、まだ GitHub のファイルから表示している状態です。<br>下のボタンを1回押すと、それを編集用のデータベース（Firestore）に登録して、ここで編集できるようになります。</p>`}<div class="row2" style="justify-content:center"><button class="btn primary big" data-a="seed" ${SEEDING ? "disabled" : ""}>${SEEDING ? "登録中…" : base3 ? "マスターの表を作る" : "今のデータを取り込んで編集を始める"}</button></div><p class="hint">公開サイトの表示は変わりません。</p></div>`;
    return;
  }
  const custom = ["teams", "seals", "people", "styles", "bosses", "events", "swords", "options"].includes(k);
  const list = document.getElementById("admlist");
  if (soft && list) {
    const st = document.getElementById("adstatus"); if (st) st.innerHTML = statusBar();
    const pr = document.getElementById("edpres"); if (pr) pr.innerHTML = presHtml();
    const gn = document.getElementById("ghnew"); if (gn) gn.innerHTML = ghNewHtml(k);
    const et = document.getElementById("edtools"); if (et) et.innerHTML = edToolsHtml(k);
    const ae = document.activeElement;
    if (!(ae && ae.closest && ae.closest("#admlist") && /INPUT|TEXTAREA/.test(ae.tagName))) { if (custom) list.innerHTML = customList(k); else R.renderList(k); }
    if (DLG && DLG.open) refreshForm();
    return;
  }
  document.getElementById("main").innerHTML = "";   // 同じ id の検索欄が重ならないように
  AM.innerHTML = userBar() + `<div id="adstatus">${statusBar()}</div><div class="toolbar edtool">${seg}</div><div class="edlhead"><h2><small>${EDEN[k] || ""}</small>${TLABEL[k]}</h2><span style="flex:1"></span><span id="edtools">${edToolsHtml(k)}</span>${k === "options" ? "" : `<button class="btn primary edadd" data-ed="new">＋ 追加</button>`}</div><div id="edpres">${presHtml()}</div><div id="ghnew">${ghNewHtml(k)}</div><div id="admlist" class="admlist">${custom ? customList(k) : ""}</div>`;
  if (custom) { R.setMain(null); bindCustomList(); }
  else { R.setMain(document.getElementById("admlist"), () => { if (S.tab === "edit") R.renderList(ED.k); }); R.renderList(k); }
  if (DLG && DLG.open) refreshForm();
}
const CL = { q: "" };
const bnorm = s => String(s || "").normalize("NFKC").replace(/[\s　：:・【】（）()「」『』＝=]/g, "").toLowerCase();
/* スクリプト・ボス・封印戦・騎士・イベントは列「ID」でつながる（作ったときの名前。名前を直しても変わらない）。
   画像・Tier表・ほかの表からの参照は ID。ID が空の古い行は名前を ID として扱う。参照は ID → 名前の順で探す */
const IDT = { scripts: "名前", swords: "名前", bosses: "名前", seals: "封印戦名", people: "名前", events: "イベント名" };
const idOf = (k, c) => String((c || {})["ID"] || "").trim() || String((c || {})[IDT[k]] || "").trim();
const scId = r => { const x = R.scOf(r); return x ? x.id : r; }, scName = r => { const x = R.scOf(r); return x ? x.name : r; };
const bossId = r => { const x = R.bossOf(r); return x ? x.id : r; }, bossName = r => { const x = R.bossOf(r); return x ? x.name : r; };
const imgKeyOf = (k, c) => IDT[k] ? idOf(k, c) : String((c || {})[IMGOF[k][1]] || "").trim();   // 画像・切り抜き位置のキー
const knId = r => { const x = R.personOf(r); return x ? x.id : r; }, knName = r => { const x = R.personOf(r); return x ? x.name : r; };
function floorsOfBoss(b) { const id = idOf("bosses", b); return rowsOf("babel").filter(c => id && c["ボス"] && bossId(c["ボス"]) === id); }
const splitList = v => String(v || "").split(/[,、，\n]+/).map(x => x.trim()).filter(Boolean);
function eventsOfBoss(b) { const id = idOf("bosses", b); return rowsOf("events").filter(c => id && splitList(c["登場ボス"]).some(x => bossId(x) === id)); }
function eventsOfChar(id) { return rowsOf("events").filter(c => splitList(c["実装キャラID"]).includes(id)); }
const lastDate = c => Math.max(0, ...splitList((c || {})["過去開催日"]).map(d => { const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(d); return m ? +m[1] * 1e4 + +m[2] * 100 + +m[3] : 0; }));
const fmtD = v => { const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(v || ""); return m ? `${m[1]}/${+m[2]}/${+m[3]}` : (v || ""); };
function customList(k) {
  if (k === "options") return `<div class="toolbar"><h2><small>OPTIONS</small>選択肢</h2></div><p class="hint" style="margin:-6px 0 12px">入力フォームのプルダウンに出る候補です。新しい騎士団などが出たらここに追加してください。</p>` + renderOptions();
  const q = CL.q.toLowerCase();
  if (k === "people") {
    const units = {}; T.chars.rows.forEach(r => { const c = r.c || {}; const pid = knId(c["キャラ"]); (units[pid] = units[pid] || []).push(c); });
    const list = [...T.people.rows.values()].sort((a, b) => (a.o - b.o)).filter(r => !q || Object.values(r.c || {}).some(v => String(v).toLowerCase().includes(q)));
    return `<div class="toolbar"><h2><small>KNIGHTS</small>騎士</h2><input class="search" id="clq" placeholder="名前・騎士団などで検索" value="${esc(CL.q)}"><span class="count">${list.length} / ${T.people.rows.size}</span></div>
    <p class="hint" style="margin:-6px 0 12px">スタイルに関係なく、そのキャラ自身の情報です。ここの騎士団・階級・性別が、各スタイルのキャラデータに自動で使われます。</p>
    <div class="pgrid">${list.map(r => { const c = r.c || {}; const pid = idOf("people", c); const us = units[pid] || []; const face = R.IMG[`${pid}_DEFAULT`] || us.filter(u => u["スタイル"] === "DEFAULT").map(u => R.IMG[u["ID"]]).find(Boolean) || us.map(u => R.IMG[u["ID"]]).find(Boolean) || R.KN[pid];
      const who = othersOn("people", r.id);
      return `<button class="pcard" data-adrow="${esc(r.id)}">${face ? `<img src="${esc(face)}" alt="">` : '<span class="noimg"></span>'}<span class="pinfo"><b>${esc(c["名前"] || "")}</b><small>${esc(c["ふりがな"] || "")}</small>
      <span class="ptags">${c["騎士団"] ? `<span>${R.ic(c["騎士団"], "ord")}${esc(c["騎士団"])}</span>` : '<span class="miss">騎士団未設定</span>'}${c["階級"] ? `<span>${R.ic(c["階級"])}${esc(c["階級"])}</span>` : ""}${c["性別"] ? `<span>${esc(c["性別"])}</span>` : ""}${c["誕生日"] ? `<span>${window.svgI ? window.svgI("cake") : ""}${esc(c["誕生日"])}</span>` : ""}</span>
      <small class="count">スタイル ${us.length}：${esc(us.map(u => u["スタイル"]).join("・"))}</small></span>${who.length ? `<span class="pres">✎ ${esc(who[0].name || "メンバー")}</span>` : ""}</button>`; }).join("")}</div>`;
  }
  if (k === "swords") {
    const list = [...T.swords.rows.values()].sort((a, b) => (a.o - b.o)).filter(r => !q || Object.values(r.c || {}).some(v => String(v).toLowerCase().includes(q)));
    return `<div class="toolbar"><h2><small>DEMON SWORDS</small>魔剣</h2><input class="search" id="clq" placeholder="名前・効果で検索" value="${esc(CL.q)}"><span class="count">${list.length} / ${T.swords.rows.size}</span></div>
    <p class="hint" style="margin:-6px 0 12px">画像は2種類（魔剣本体・運命の立ち絵）。編集画面の上で切り替えて追加できます。</p>
    <div class="pgrid">${list.map(r => { const c = r.c || {}; const id = idOf("swords", c); const im = R.SWD[id] || R.FATE[id];
      return `<button class="pcard" data-adrow="${esc(r.id)}">${im ? `<img src="${esc(im)}" alt="">` : '<span class="noimg"></span>'}<span class="pinfo"><b>${esc(c["名前"] || "")}</b>${c["メイン効果"] ? `<small>${esc(String(c["メイン効果"]).slice(0, 40))}</small>` : ""}<span class="ptags">${R.SWD[id] ? "<span>本体</span>" : ""}${R.FATE[id] ? "<span>立ち絵</span>" : ""}${!R.SWD[id] && !R.FATE[id] ? '<span class="count">画像なし</span>' : ""}</span></span></button>`; }).join("") || '<p class="count">まだありません。右上の「＋ 魔剣を追加」から登録してください。</p>'}</div>`;
  }
  if (k === "bosses") {
    const list = [...T.bosses.rows.values()].sort((a, b) => (a.o - b.o)).filter(r => !q || Object.values(r.c || {}).some(v => String(v).toLowerCase().includes(q)));
    return `<div class="toolbar"><h2><small>BOSSES</small>ボス</h2><input class="search" id="clq" placeholder="ボス名で検索" value="${esc(CL.q)}"><span class="count">${list.length} / ${T.bosses.rows.size}</span></div>
    <p class="hint" style="margin:-6px 0 12px">バベルの「ボス」・イベントの「登場ボス」で選ぶと、自動でつながります。名前を直しても ID は変わらないので、つながりや画像は切れません。</p>
    <div class="pgrid">${list.map(r => { const c = r.c || {}; const fl = floorsOfBoss(c); const ev = eventsOfBoss(c); const im = R.BOSS[idOf("bosses", c)];
      return `<button class="pcard" data-adrow="${esc(r.id)}">${im ? `<img src="${esc(im)}" alt="">` : '<span class="noimg"></span>'}<span class="pinfo"><b>${esc(c["名前"] || "")}</b>${c["よみ"] ? `<small>${esc(c["よみ"])}</small>` : ""}
      <span class="ptags">${fl.map(f => `<span>${esc(String(f["バベル種類"] || "").replace("バベル", ""))} DEEP ${esc(f["階層"])}</span>`).join("") || '<span class="count">バベル未登場</span>'}</span>${ev.length ? `<small class="count">イベント：${esc(ev.map(e => e["イベント名"]).join("、"))}</small>` : ""}</span></button>`; }).join("")}</div>`;
  }
  if (k === "teams") {
    const list = [...T.teams.rows.values()].filter(r => !q || Object.values(r.c || {}).some(v => String(v).toLowerCase().includes(q)));
    const groups = new Map(); rowsOf("babel").forEach(b => groups.set(keyOfCells("babel", b), []));
    list.sort((a, b) => a.o - b.o).forEach(r => { const key = keyOfCells("babel", r.c || {}); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r); });
    const used = [...groups.entries()].filter(([, rs]) => rs.length);
    return `<div class="toolbar"><h2><small>TEAMS</small>編成例</h2><input class="search" id="clq" placeholder="編成名・キャラ・コメントで検索" value="${esc(CL.q)}"><span class="count">${list.length}件</span></div>
    <p class="hint" style="margin:-6px 0 12px">バベルの階層ごとの編成例です。公開サイトの各階層のページに表示されます。バベルの編集画面からも追加できます。</p>
    ${used.length ? "" : `<div class="empty"><h2>まだ編成例がありません</h2><p>右上の「＋ 編成例を追加」か、バベルの階層の編集画面から追加できます。</p></div>`}
    ${used.map(([key, rs]) => `<h3 class="fgh">${esc(key.replace("|", " DEEP "))}</h3><div class="pgrid">${rs.map(r => teamCard(r)).join("")}</div>`).join("")}`;
  }
  if (k === "seals") {
    const list = [...T.seals.rows.values()].filter(r => !q || Object.values(r.c || {}).some(v => String(v).toLowerCase().includes(q))).sort((a, b) => lastDate(b.c) - lastDate(a.c));
    return `<div class="toolbar"><h2><small>SEAL BATTLE</small>封印戦</h2><input class="search" id="clq" placeholder="封印戦名・キャラ名で検索" value="${esc(CL.q)}"><span class="count">${list.length}件</span></div>
    ${list.length ? "" : `<div class="empty"><h2>まだ封印戦がありません</h2><p>右上の「＋ 封印戦を追加」から登録できます。Tier表は「Tier表」タブの「封印戦」で作ります。</p></div>`}
    <div class="pgrid">${list.map(r => { const c = r.c || {}; const im = R.SEAL[idOf("seals", c)]; const ds = splitList(c["過去開催日"]); const n = Object.keys(R.OFFICIAL["封印戦|" + idOf("seals", c)] || {}).length;
      return `<button class="pcard" data-adrow="${esc(r.id)}">${im ? `<img src="${esc(im)}" alt="">` : '<span class="noimg"></span>'}<span class="pinfo"><b>${esc(c["封印戦名"] || "")}</b><small>${esc(knName(c["キャラ名"] || ""))}${c["ダメージタイプ"] ? ` ／ ${esc(c["ダメージタイプ"])}` : ""}</small>
      <span class="ptags">${ds.slice(-3).map(d => `<span>${esc(fmtD(d))}</span>`).join("")}${ds.length > 3 ? `<span class="count">ほか${ds.length - 3}回</span>` : ""}</span><small class="count">Tier表 ${n ? n + "体配置" : "未作成"}</small></span></button>`; }).join("")}</div>`;
  }
  if (k === "events") {
    const list = [...T.events.rows.values()].map(r => r).filter(r => !q || Object.values(r.c || {}).some(v => String(v).toLowerCase().includes(q))).sort((a, b) => String((b.c || {})["開始日"] || "").localeCompare(String((a.c || {})["開始日"] || ""), "ja", { numeric: true }));
    return `<div class="toolbar"><h2><small>EVENTS</small>イベント</h2><input class="search" id="clq" placeholder="イベント名で検索" value="${esc(CL.q)}"><span class="count">${list.length}件</span></div>
    ${list.length ? "" : `<div class="empty"><h2>まだイベントがありません</h2><p>右上の「＋ イベントを追加」から、開始日・テーマイラスト・実装キャラ・登場ボスを登録できます。</p></div>`}
    <div class="evgrid">${list.map(r => { const c = r.c || {}; const im = R.EVTF[idOf("events", c)] || R.EVT[idOf("events", c)]; const ids = splitList(c["実装キャラID"]); const bs = splitList(c["登場ボス"]).map(bossName);
      return `<button class="evcard" data-adrow="${esc(r.id)}"><span class="evimg">${im ? `<img src="${esc(im)}" alt="">` : '<span class="noimg evnoimg">テーマイラスト未登録</span>'}</span><span class="evinfo"><small class="count">${esc(fmtD(c["開始日"]))}${c["終了日"] ? ` 〜 ${esc(fmtD(c["終了日"]))}` : " 〜"}</small><b>${esc(c["イベント名"] || "")}</b>
      <span class="evchars">${ids.map(x => R.IMG[x] ? `<img src="${esc(R.IMG[x])}" alt="" title="${esc(R.CHMAP[x] ? R.CHMAP[x].name : x)}">` : `<span class="tag">${esc(R.CHMAP[x] ? R.CHMAP[x].name : x)}</span>`).join("")}</span>${bs.length ? `<small class="count">ボス：${esc(bs.join("、"))}</small>` : ""}</span></button>`; }).join("")}</div>`;
  }
  const cnt = {}; T.chars.rows.forEach(r => { const s = (r.c || {})["スタイル"]; cnt[s] = (cnt[s] || 0) + 1; });
  const list = [...T.styles.rows.values()].sort((a, b) => (a.o - b.o)).filter(r => !q || Object.values(r.c || {}).some(v => String(v).toLowerCase().includes(q)));
  return `<div class="toolbar"><h2><small>STYLES</small>スタイル</h2><input class="search" id="clq" placeholder="検索" value="${esc(CL.q)}"><span class="count">${list.length} / ${T.styles.rows.size}</span></div>
  <div class="stcards">${list.map(r => { const c = r.c || {}; return `<button class="stc" data-adrow="${esc(r.id)}"><b>${esc(c["スタイル"] || "")}</b><span class="stsub">略称 ${esc(c["略称"] || "—")}・${esc(c["よみ"] || "よみ未入力")}</span><span class="stn">${cnt[c["スタイル"]] || 0}人</span>${c["メモ"] ? `<small>${esc(c["メモ"])}</small>` : ""}</button>`; }).join("")}</div>`;
}
/* ---- 効果タグ（自動判定＋「+タグ」「-タグ」の手直し） ---- */
function draftAutoTags() { return R.autoTagsOf(Object.entries(ED.draft).filter(([h]) => /効果|特性開放/.test(h) && h !== "効果タグ").map(([, x]) => x || "").join("\n")); }
function tagField(v) {
  const auto = draftAutoTags(); const eff = R.applyTagEdits(auto, v);
  return `<div class="tagcats">${R.tagCats().map(([c, ts]) => `<div class="tagcat"><b>${esc(c)}</b><div class="tagopts">${ts.map(([t]) => { const a = auto.includes(t), on = eff.includes(t);
    return `<label class="tagopt${on ? " on" : ""}${a !== on ? " edited" : ""}"><input type="checkbox" data-tagck="${esc(t)}" ${on ? "checked" : ""}> ${esc(t)}${a ? '<small>自動</small>' : ""}</label>`; }).join("")}</div></div>`).join("")}</div>`;
}
function tagInput() {
  const auto = draftAutoTags(); const ed = [];
  document.querySelectorAll("#edBody [data-tagck]").forEach(el => { const t = el.dataset.tagck, a = auto.includes(t); if (el.checked && !a) ed.push("+" + t); if (!el.checked && a) ed.push("-" + t); });
  ED.draft["効果タグ"] = ed.join(","); ED.dirty = true; ED.leaveOk = false; const sb = document.getElementById("edsave"); if (sb) sb.disabled = false;
}
/* ---- おすすめセット（1行1人「キャラID|シナジーの説明」） ---- */
function synRows(v) { return String(v || "").split("\n").map(l => { const k = l.indexOf("|"); return k < 0 ? { id: l.trim(), t: "" } : { id: l.slice(0, k).trim(), t: l.slice(k + 1) }; }).filter(x => x.id || x.t); }
const synStr = rows => rows.filter(x => x.id).map(x => x.id + "|" + String(x.t || "").replace(/[\r\n|]+/g, " ").trim()).join("\n");
function synField(name, v) {
  const rows = synRows(v);
  return `<div class="synrows">${rows.map((x, i) => { const c = R.CHMAP[x.id]; return `<div class="synrow"><span class="tmimg">${R.IMG[x.id] ? `<img src="${esc(R.IMG[x.id])}" alt="">` : '<span class="noimg"></span>'}</span>
    <div class="synin"><button class="btn small tmpick" data-pkopen="syn|${i}">${x.id && x.id !== "?" ? esc(c ? c.name : x.id) : "キャラを選ぶ"}</button>${x.id && x.id !== "?" && !c ? '<small class="err">見つからないキャラ</small>' : ""}
    <textarea data-syn="${i}|t" rows="2" placeholder="何がシナジーか（例：鈍化で足止めした敵にスキルが当たりやすい）">${esc(x.t)}</textarea></div>
    <button class="btn small" data-synrm="${i}" aria-label="外す">✕</button></div>`; }).join("") || '<span class="count">まだいません</span>'}</div>
    <div class="addcol"><button class="btn small" data-pkopen="syn|new">＋ キャラを追加</button></div>`;
}
function synInput(el) {
  const [i, f] = el.dataset.syn.split("|"); const rows = synRows(ED.draft["おすすめセット"]); const r = rows[+i]; if (!r) return;
  if (f === "id") { const v = el.value.trim(); const hit = charOptions().find(o => o.label === v || o.id === v); r.id = hit ? hit.id : v; }
  else r.t = el.value;
  ED.draft["おすすめセット"] = rows.map(x => (x.id || "?") + "|" + String(x.t || "").replace(/[\r\n|]+/g, " ")).join("\n");
  ED.dirty = true; ED.leaveOk = false; const sb = document.getElementById("edsave"); if (sb) sb.disabled = false;
}
/* ---- 編成例 ---- */
const TEAM_N = 6;
// メンバー列は1行1人「キャラID|星|スクリプト名|出撃順」（出撃順は 1〜6。空でもよい。古い3項目の行もそのまま読める）
function parseTeam(v) { return String(v || "").split(/\n/).map(l => { const [id, star, sc, ord] = l.split("|"); return { id: (id || "").trim(), star: (star || "").trim(), sc: (sc || "").trim(), ord: (ord || "").trim() }; }).filter(m => m.id || m.sc); }
// 編集用：空の枠も位置を保ったまま6枠にする
function teamSlots(v) { const ls = String(v || "").split("\n"); const o = []; for (let n = 0; n < TEAM_N; n++) { const [id, star, sc, ord] = (ls[n] || "").split("|"); o.push({ id: (id || "").trim(), star: (star || "").trim(), sc: (sc || "").trim(), ord: (ord || "").trim() }); } return o; }
const slotsStr = slots => slots.map(s => s.id || s.sc ? [s.id, s.star, s.sc].concat(s.ord ? [s.ord] : []).join("|") : "").join("\n").replace(/\n+$/, "");
const RARSTAR = { R: 1, SR: 2, SSR: 3 };
function charRow(id) { for (const r of T.chars.rows.values()) if ((r.c || {})["ID"] === id) return r.c; return null; }
function teamCard(r) {
  const c = r.c || {}; const ms = parseTeam(c["メンバー"]);
  return `<button class="pcard teamcard" data-adrow="${esc(r.id)}"><span class="pinfo"><b>${esc(c["編成名"] || "(名前なし)")}</b><span class="tmfaces">${ms.map(m => R.IMG[m.id] ? `<img src="${esc(R.IMG[m.id])}" alt="" title="${esc(R.CHMAP[m.id] ? R.CHMAP[m.id].name : m.id)}">` : `<span class="tag">${esc(R.CHMAP[m.id] ? R.CHMAP[m.id].name : m.id)}</span>`).join("")}</span>${c["コメント"] ? `<small class="count">${esc(String(c["コメント"]).slice(0, 60))}</small>` : ""}</span></button>`;
}
function floorsList() { return rowsOf("babel").map(b => ({ key: keyOfCells("babel", b), label: `${b["バベル種類"] || ""} DEEP ${b["階層"] || ""}${b["ボス"] ? " " + bossName(b["ボス"]) : ""}` })).filter(x => x.key.replace("|", "")).concat(seeded("seals") ? rowsOf("seals").filter(x => String(x["封印戦名"] || "").trim()).map(x => ({ key: "封印戦|" + idOf("seals", x), label: `封印戦 ${x["封印戦名"]}` })) : []); }
// 編成例の「バベル種類|階層」の表示（封印戦は「封印戦 名前」）
const teamPlace = (t, f) => { if (t !== "封印戦") return `${t || ""} DEEP ${f || ""}`; const s = R.sealOf(f); return `封印戦 ${s ? s.floor : f || ""}`; };
function teamField(v) {
  return `<div class="tmslots">${teamSlots(v).map((m, i) => {
    const cr = m.id ? charRow(m.id) : null; const min = cr ? (RARSTAR[cr["レアリティ"]] || 1) : 1;
    const name = m.id ? (R.CHMAP[m.id] ? R.CHMAP[m.id].name : m.id) : "";
    return `<div class="tmslot"><span class="tmno">${i + 1}</span>
      <span class="tmimg">${m.id && R.IMG[m.id] ? `<img src="${esc(R.IMG[m.id])}" alt="">` : '<span class="noimg"></span>'}</span>
      <button class="btn small tmpick" data-pkopen="char|${i}">${name ? esc(name) : "キャラを選ぶ"}</button>
      <select data-tm="${i}|ord" title="出撃順（何番目に出すか）" ${m.id ? "" : "disabled"}><option value="">出撃順</option>${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${String(n) === m.ord ? "selected" : ""}>${n}番目に出撃</option>`).join("")}</select>
      <select data-tm="${i}|star"><option value="">★</option>${[1, 2, 3, 4, 5].filter(n => n >= min || String(n) === m.star).map(n => `<option value="${n}" ${String(n) === m.star ? "selected" : ""}>★${n}</option>`).join("")}</select>
      <span class="tmimg">${m.sc && R.SIMG[scId(m.sc)] ? `<img src="${esc(R.SIMG[scId(m.sc)])}" alt="">` : '<span class="noimg"></span>'}</span>
      <button class="btn small tmpick" data-pkopen="script|${i}" ${m.id ? "" : "disabled title=\"先にキャラを選んでください\""}>${m.sc ? esc(scName(m.sc)) : "スクリプトを選ぶ"}</button>
      ${m.id || m.sc ? `<button class="btn small" data-tmclear="${i}" aria-label="この枠を空にする">✕</button>` : ""}
      ${m.id && !cr ? '<small class="err">見つからないキャラ</small>' : ""}${m.sc && !R.scOf(m.sc) ? '<small class="err">見つからないスクリプト</small>' : ""}${m.sc && m.id && !scRoleOk(m.id, m.sc) ? '<small class="err">キャラとロールが違うスクリプトです</small>' : ""}</div>`;
  }).join("")}</div>`;
}
/* ---- 編成例：キャラ・スクリプトを公開サイトと同じカードから選ぶ ----
   スクリプトは、そのキャラと同じロール（とワイルド）のものだけを出す */
const PK = { kind: "char", slot: 0, q: "", role: null, attr: null, all: false, syn: false, cp: null };
const cpIds = f => String(ED.draft[f] || "").split(/[,、，\s]+/).filter(Boolean);
// 持ちスク・おすすめスクリプト：スクリプト名を1行に1つ（名前に「、」などが入ることがあるので改行区切り）
const scNames = v => String(v || "").split(/\n/).map(x => x.trim()).filter(Boolean);
const scRoleOk = (id, sc) => { const c = R.CHMAP[id], s = R.scOf(sc); return !c || !s || !s.role || !c.role || s.role === c.role || s.role === "ワイルド"; };
let PKDLG = null;
// 一覧を開くたびに絞り込みを空にし、絞り込みダイアログを閉じたときにこの一覧を描き直すよう登録
function pickFilterReset() { R.CFS.pick.sel = {}; Object.assign(R.PKSF, { q: "", rar: null, role: null, limit: null, cattr: null, cond: "", eff: null, own: false }); R.setPickRerender(() => { if (PKDLG && PKDLG.open) { const g = PKDLG.querySelector(".pkgrid"), y = g ? g.scrollTop : 0; pickRender(); const g2 = PKDLG.querySelector(".pkgrid"); if (g2) g2.scrollTop = y; } }); }
function pickDialog() { pickFilterReset(); if (PKDLG) return PKDLG; PKDLG = document.createElement("dialog"); PKDLG.id = "dlgPick"; PKDLG.className = "wide"; PKDLG.innerHTML = `<div class="dlg" id="pkBody"></div>`; document.body.appendChild(PKDLG);
  PKDLG.addEventListener("click", e => { if (e.target === PKDLG) { PKDLG.close(); return; } const b = e.target.closest("[data-pk],[data-pkrole],[data-pkattr],[data-pkall],[data-pkclose]"); if (!b) return; const ds = b.dataset;
    if (ds.pkclose) { PKDLG.close(); return; }
    if (ds.pk !== undefined) { pickApply(ds.pk); return; }
    if (ds.pkrole) PK.role = PK.role === ds.pkrole ? null : ds.pkrole; if (ds.pkattr) PK.attr = PK.attr === ds.pkattr ? null : ds.pkattr; if (ds.pkall) PK.all = !PK.all;
    pickRender(); });
  return PKDLG; }
// kind: char / script（編成例） / syn（おすすめセット。slot が "new" なら行を追加）
// cp: キャラを複数選ぶ欄（イベントの実装キャラなど。slot は列名）。押すたびに追加／外す、ダイアログは開いたまま
// 騎士（キャラ本人）の顔：立ち絵 → そのキャラの DEFAULT のサムネイル → どれかのスタイルのサムネイル
const knFaceOf = n => !n ? "" : (R.KN && R.KN[n]) || R.IMG[n + "_DEFAULT"] || R.CH.filter(c => c.base === n).map(c => R.IMG[c.id]).find(Boolean) || "";
function openPick(kind, slot) { if (kind === "kn1") { PK.kind = "knight"; PK.field = slot; PK.syn = false; PK.cp = null; PK.q = ""; const dl = pickDialog(); pickRender(); if (!dl.open) dl.showModal(); return; }
  if (kind === "boss1" || kind === "bossn") { PK.kind = "boss"; PK.multi = kind === "bossn"; PK.field = slot; PK.syn = false; PK.cp = null; PK.q = ""; const dl = pickDialog(); pickRender(); if (!dl.open) dl.showModal(); return; }
  if (kind === "scm") { PK.kind = "scm"; PK.field = slot; PK.syn = false; PK.cp = null; PK.q = ""; PK.all = false; PK.attr = null; const dl = pickDialog(); pickRender(); if (!dl.open) dl.showModal(); return; }
  if (kind === "bossev") { PK.kind = "event"; PK.syn = false; PK.cp = null; PK.q = ""; PK.busy = false; const dl = pickDialog(); pickRender(); if (!dl.open) dl.showModal(); return; }
  PK.syn = kind === "syn"; PK.cp = kind === "cp" ? slot : null; PK.kind = PK.syn || PK.cp ? "char" : kind; PK.slot = PK.cp ? -1 : slot === "new" ? -1 : +slot; PK.q = ""; PK.role = null; PK.attr = null; PK.all = false; const dl = pickDialog(); pickRender(); if (!dl.open) dl.showModal(); setTimeout(() => { const q = document.getElementById("pkQ"); if (q) q.focus(); }, 30); }
function pickList() {
  const slots = PK.cp ? cpIds(PK.cp).map(id => ({ id })) : PK.syn ? synRows(ED.draft["おすすめセット"]) : teamSlots(ED.draft["メンバー"]); const cur = slots[PK.slot] || {}; const q = PK.q.trim().toLowerCase();
  if (PK.kind === "char") {
    const inTeam = new Set(slots.map(x => x.id).filter(Boolean)); if (PK.syn && ED.draft["ID"]) inTeam.add(ED.draft["ID"]);
    let l = R.CH.filter(c => R.cfMatch(c, R.CFS.pick));
    if (q) { const hi = R.data("chars").headers.indexOf("名前 ひらがな"); l = l.filter(c => (c.name + c.id + (hi >= 0 ? c.row[hi] || "" : "")).toLowerCase().includes(q)); }
    return { items: l, inTeam, cur };
  }
  const c = R.CHMAP[cur.id]; let l = R.SC.slice();
  if (c && c.role && !PK.all) l = l.filter(s => !s.role || s.role === c.role || s.role === "ワイルド");
  { const ok = new Set(R.scFiltered(R.PKSF)); l = l.filter(s => ok.has(s)); }
  if (q) l = l.filter(s => s.row.some(x => String(x || "").toLowerCase().includes(q)));
  l.sort((a, b) => ({ SSR: 3, SR: 2, R: 1 }[b.rar] || 0) - ({ SSR: 3, SR: 2, R: 1 }[a.rar] || 0));
  return { items: l, c, cur };
}
/* ボスの「登場イベント」：イベント一覧から選ぶ。押すたびにそのイベントの「登場ボス」に追加／外して、すぐ保存する */
function evPickRender(body) {
  const boss = idOf("bosses", ED.base), bossNm = ED.base["名前"] || ""; const q = PK.q.trim().toLowerCase();
  const rows = [...T.events.rows.values()].filter(r => r.c).sort((a, b) => String((b.c || {})["開始日"] || "").localeCompare(String((a.c || {})["開始日"] || "")));
  const l = q ? rows.filter(r => String(r.c["イベント名"] || "").toLowerCase().includes(q)) : rows;
  const on = r => splitList(r.c["登場ボス"]).some(b => bossId(b) === boss);
  const cards = l.map(r => { const n = r.c["イベント名"] || "", ei = idOf("events", r.c); const img = R.EVTF[ei] || R.EVT[ei]; const sel = on(r);
    return `<button class="ccard scard2 pkcard${sel ? " pkused" : ""}" data-pk="${esc(r.id)}" ${PK.busy ? "disabled" : ""}>${img ? `<span class="ccimg" style="background-image:url('${R.encU(img)}')"></span>` : '<span class="ccimg none"></span>'}<span class="ccname"><b>${esc(n || "(名前なし)")}</b><small>${esc(fmtD(r.c["開始日"]))}${r.c["終了日"] ? " 〜 " + esc(fmtD(r.c["終了日"])) : ""}</small></span>${sel ? '<span class="ccbadges"><span class="ccown">登場</span></span>' : ""}</button>`; }).join("");
  body.innerHTML = `<div class="pkhead"><h2>登場イベントを選ぶ<small class="count">（${esc(bossNm)}：${rows.filter(on).length}件）</small></h2><input class="search" id="pkQ" placeholder="イベント名で検索" value="${esc(PK.q)}"><span class="count">${l.length}件</span></div>
    <div class="pkgrid"><div class="ccards">${cards || '<p class="count">イベントがありません</p>'}</div></div>
    <div class="formfoot"><span class="count">${PK.busy ? "保存中…" : "カードを押すと、そのイベントの「登場ボス」に追加（もう一度押すと外す）して、すぐ保存します。"}</span><span style="flex:1"></span><button class="btn" data-pkclose="1">閉じる</button></div>`;
  const qi = document.getElementById("pkQ"); R.liveInput(qi, () => { PK.q = qi.value; const p = qi.selectionStart; pickRender(); const n = document.getElementById("pkQ"); n.focus(); n.setSelectionRange(p, p); });
}
async function toggleBossEvent(rowId) {
  const boss = idOf("bosses", ED.base); if (!boss || PK.busy) return;
  const ref = F.doc(F.db, "tables", "events", "rows", rowId);
  PK.busy = true; pickRender();
  try {
    let added = false, name = "";
    await F.runTransaction(F.db, async tx => {
      const s = await tx.get(ref); if (!s.exists()) throw { code: "gone" };
      const cur = s.data(); const c = Object.assign({}, cur.c || {}); name = c["イベント名"] || "";
      const list = splitList(c["登場ボス"]); const i = list.findIndex(b => bossId(b) === boss);
      if (i >= 0) list.splice(i, 1); else { list.push(boss); added = true; }
      const before = String(c["登場ボス"] || ""); c["登場ボス"] = list.join("、");
      tx.set(ref, Object.assign({}, cur, { c, t: now(), by: meId(), rev: rid(), ts: F.serverTimestamp() }));
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "update", k: "events", rowid: rowId, label: name, ch: { "登場ボス": [before, c["登場ボス"]] } }));
    });
    toast(`${name} の登場ボスに${added ? "追加" : "から外"}しました`);
  } catch (e) { toast(e && e.code === "gone" ? "このイベントはほかのメンバーが削除していました" : fbErr(e), 5000); }
  PK.busy = false;
  const g = PKDLG.querySelector(".pkgrid"), y = g ? g.scrollTop : 0; pickRender(); const g2 = PKDLG.querySelector(".pkgrid"); if (g2) g2.scrollTop = y;
  if (DLG && DLG.open) renderForm();
}
/* ボスを一覧から選ぶ（バベルの「ボス」は1体、イベントの「登場ボス」は複数） */
function bossPickRender(body) {
  const q = PK.q.trim().toLowerCase(); const curV = String(ED.draft[PK.field] || "");
  const chosen = (PK.multi ? splitList(curV) : [curV]).map(bossId);
  const all = rowsOf("bosses").filter(b => b["名前"]);
  const l = q ? all.filter(b => (String(b["名前"]) + String(b["よみ"] || "")).toLowerCase().includes(q)) : all;
  const cards = l.map(b => { const n = b["名前"], bi = idOf("bosses", b); const img = R.BOSSF[bi] || R.BOSS[bi]; const sel = chosen.includes(bi);
    return `<button class="ccard scard2 pkcard${sel ? (PK.multi ? " pkused" : " pkcur") : ""}" data-pk="${esc(bi)}">${img ? `<span class="ccimg" style="background-image:url('${R.encU(img)}')"></span>` : '<span class="ccimg none"></span>'}<span class="ccname"><b>${esc(n)}</b>${b["よみ"] ? `<small>${esc(b["よみ"])}</small>` : ""}</span>${sel ? `<span class="ccbadges"><span class="ccown">${PK.multi ? "選択中" : "いまのボス"}</span></span>` : ""}</button>`; }).join("");
  body.innerHTML = `<div class="pkhead"><h2>ボスを選ぶ<small class="count">（${esc(PK.field)}）</small></h2><input class="search" id="pkQ" placeholder="名前・よみで検索" value="${esc(PK.q)}"><span class="count">${l.length}件</span></div>
    <div class="pkgrid"><div class="ccards">${cards || '<p class="count">ボスが登録されていません（「ボス」で追加できます）</p>'}</div></div>
    <div class="formfoot"><span class="count">${PK.multi ? "カードを押すと追加、もう一度押すと外れます。" : "カードを押すと選ばれます。"}</span><span style="flex:1"></span><button class="btn" data-pkclose="1">閉じる</button></div>`;
  const qi = document.getElementById("pkQ"); R.liveInput(qi, () => { PK.q = qi.value; const p = qi.selectionStart; pickRender(); const n = document.getElementById("pkQ"); n.focus(); n.setSelectionRange(p, p); });
}
/* 騎士（キャラ本人）を一覧から1人選ぶ（封印戦のキャラ名） */
function knPickRender(body) {
  const q = PK.q.trim().toLowerCase(); const cur = knId(String(ED.draft[PK.field] || "").trim());
  const all = rowsOf("people").filter(p => p["名前"]);
  const l = q ? all.filter(p => (String(p["名前"]) + String(p["ふりがな"] || "") + String(p["騎士団"] || "")).toLowerCase().includes(q)) : all;
  const cards = l.map(p => { const n = idOf("people", p); const img = (R.KNF && R.KNF[n]) || knFaceOf(n); const sel = n === cur;
    return `<button class="ccard pkcard${sel ? " pkcur" : ""}" data-pk="${esc(n)}">${img ? `<span class="ccimg" style="background-image:url('${R.encU(img)}')"></span>` : '<span class="ccimg none"></span>'}<span class="cctop">${p["騎士団"] ? R.ic(p["騎士団"], "ord") : ""}${p["階級"] ? R.ic(p["階級"]) : ""}</span><span class="ccname"><b>${esc(n)}</b>${p["騎士団"] ? `<small>${esc(p["騎士団"])}</small>` : ""}</span>${sel ? '<span class="ccbadges"><span class="ccown">いまのキャラ</span></span>' : ""}</button>`; }).join("");
  body.innerHTML = `<div class="pkhead"><h2>キャラを選ぶ<small class="count">（${esc(PK.field)}）</small></h2><input class="search" id="pkQ" placeholder="名前・ふりがな・騎士団で検索" value="${esc(PK.q)}"><span class="count">${l.length}人</span></div>
    <div class="pkgrid"><div class="ccards">${cards || '<p class="count">騎士が登録されていません（「騎士」で追加できます）</p>'}</div></div>
    <div class="formfoot"><span class="count">カードを押すと選ばれます。</span><span style="flex:1"></span><button class="btn" data-pkclose="1">閉じる</button></div>`;
  const qi = document.getElementById("pkQ"); R.liveInput(qi, () => { PK.q = qi.value; const p = qi.selectionStart; pickRender(); const n = document.getElementById("pkQ"); n.focus(); n.setSelectionRange(p, p); });
}
function pickRender() {
  const body = document.getElementById("pkBody"); if (!body) return;
  if (PK.kind === "event") { evPickRender(body); return; }
  if (PK.kind === "boss") { bossPickRender(body); return; }
  if (PK.kind === "knight") { knPickRender(body); return; }
  if (PK.kind === "scm") { scmPickRender(body); return; } const L = pickList(); const isC = PK.kind === "char";
  const cards = isC ? L.items.map(c => { const img = R.BANNER[c.id] || R.IMG[c.id]; const used = L.inTeam.has(c.id) && c.id !== L.cur.id;
      return `<button class="ccard pkcard${c.id === L.cur.id ? " pkcur" : ""}${used ? " pkused" : ""}" data-pk="${esc(c.id)}">${img ? `<span class="ccimg" style="background-image:url('${R.encU(img)}')"></span>` : '<span class="ccimg none"></span>'}<span class="cctop">${R.ic(c.role)}${R.ic(c.attr)}</span><span class="ccname"><b>${esc(c.base || c.name)}</b>${c.style ? `<small>[${esc(c.style)}]</small>` : ""}</span>${used ? `<span class="ccbadges"><span class="ccown">${PK.cp ? "選択中" : PK.syn ? (c.id === ED.draft["ID"] ? "このキャラ" : "追加済み") : "編成中"}</span></span>` : ""}</button>`; }).join("")
    : L.items.map(s => { const img = R.SFULL[s.id] || R.SIMG[s.id];
      return `<button class="ccard scard2 pkcard${s.id === scId(L.cur.sc) ? " pkcur" : ""}" data-pk="${esc(s.id)}">${img ? `<span class="ccimg" style="background-image:url('${R.encU(img)}')"></span>` : '<span class="ccimg none"></span>'}<span class="cctop">${s.rar ? `<span class="rar ${esc(s.rar)}">${esc(s.rar)}</span>` : ""}${R.ic(s.role)}</span><span class="ccname"><b>${esc(s.name)}</b>${s.conds.length ? `<small>${esc(s.conds.join(" ／ "))}</small>` : ""}</span></button>`; }).join("");
  const cb = R.cfBar("pick");
  const head = isC ? `<div class="pkrow">${cb.btn}</div>${R.qbarChars("pick")}${cb.chips}`
    : (L.c && L.c.role ? `<span class="count">${esc(L.c.name)} は <b>${R.ic(L.c.role)}${esc(L.c.role)}</b> なので、${esc(L.c.role)}（とワイルド）のスクリプトだけを出しています。</span><button class="chip" data-pkall="1" aria-pressed="${PK.all}">すべてのロールを出す</button>` : "") + `<div class="pkrow">${R.sfBar("pick")}</div>`;
  body.innerHTML = `<div class="pkhead"><h2>${isC ? "キャラを選ぶ" : "スクリプトを選ぶ"}<small class="count">${PK.cp ? `（${esc(PK.cp)}：${cpIds(PK.cp).length}人）` : PK.syn ? "（おすすめセット）" : `（${PK.slot + 1}人目）`}</small></h2><input class="search" id="pkQ" placeholder="${isC ? "名前・ひらがなで検索" : "名前・効果・条件で検索"}" value="${esc(PK.q)}"><span class="count">${L.items.length}件</span></div>
    <div class="pkfil">${head}</div>
    <div class="pkgrid"><div class="ccards">${cards || '<p class="count">該当するものがありません</p>'}</div></div>
    <div class="formfoot"><span class="count">${PK.cp ? "カードを押すと追加、もう一度押すと外れます。" : "カードを押すと選ばれます。"}</span><span style="flex:1"></span><button class="btn" data-pkclose="1">閉じる</button></div>`;
  const q = document.getElementById("pkQ"); R.liveInput(q, () => { PK.q = q.value; const p = q.selectionStart; pickRender(); const n = document.getElementById("pkQ"); n.focus(); n.setSelectionRange(p, p); });
}
/* 持ちスク・おすすめスクリプト：スクリプト一覧から複数選ぶ（最初はこのキャラのロールとワイルドだけ） */
function scmPickRender(body) {
  const role = String(ED.draft["ロール"] || "").trim(); const chosen = scNames(ED.draft[PK.field]).map(scId); const q = PK.q.trim().toLowerCase();
  let l = R.SC.filter(s => s.name);
  if (role && !PK.all) l = l.filter(s => !s.role || s.role === role || s.role === "ワイルド");
  { const ok = new Set(R.scFiltered(R.PKSF)); l = l.filter(s => ok.has(s)); }
  if (q) l = l.filter(s => s.row.some(x => String(x || "").toLowerCase().includes(q)));
  l = l.slice().sort((a, b) => (chosen.includes(b.id) ? 1 : 0) - (chosen.includes(a.id) ? 1 : 0) || ({ SSR: 3, SR: 2, R: 1 }[b.rar] || 0) - ({ SSR: 3, SR: 2, R: 1 }[a.rar] || 0) || b.date - a.date);
  const cards = l.map(s => { const img = R.SFULL[s.id] || R.SIMG[s.id]; const sel = chosen.includes(s.id);
    return `<button class="ccard scard2 pkcard${sel ? " pkused" : ""}" data-pk="${esc(s.id)}">${img ? `<span class="ccimg" style="background-image:url('${R.encU(img)}')"></span>` : '<span class="ccimg none"></span>'}<span class="cctop">${s.rar ? `<span class="rar ${esc(s.rar)}">${esc(s.rar)}</span>` : ""}${R.ic(s.role)}</span><span class="ccname"><b>${esc(s.name)}</b>${s.conds.length ? `<small>${esc(s.conds.join(" ／ "))}</small>` : ""}</span>${sel ? '<span class="ccbadges"><span class="ccown">選択中</span></span>' : ""}</button>`; }).join("");
  body.innerHTML = `<div class="pkhead"><h2>スクリプトを選ぶ<small class="count">（${esc(PK.field)}：${chosen.length}件）</small></h2><input class="search" id="pkQ" placeholder="名前・効果・条件で検索" value="${esc(PK.q)}"><span class="count">${l.length}件</span></div>
    <div class="pkfil">${role ? `<span class="count">このキャラは <b>${R.ic(role)}${esc(role)}</b> なので、${esc(role)}（とワイルド）のスクリプトを出しています。</span><button class="chip" data-pkall="1" aria-pressed="${PK.all}">すべてのロールを出す</button>` : '<span class="count">ロールが未入力なので、すべてのスクリプトを出しています。</span>'}<div class="pkrow">${R.sfBar("pick")}</div></div>
    <div class="pkgrid"><div class="ccards">${cards || '<p class="count">該当するスクリプトがありません</p>'}</div></div>
    <div class="formfoot"><span class="count">カードを押すと追加、もう一度押すと外れます。</span><span style="flex:1"></span><button class="btn" data-pkclose="1">閉じる</button></div>`;
  const qi = document.getElementById("pkQ"); R.liveInput(qi, () => { PK.q = qi.value; const p = qi.selectionStart; pickRender(); const n = document.getElementById("pkQ"); n.focus(); n.setSelectionRange(p, p); });
}
function pickApply(v) {
  if (PK.kind === "scm") {
    const l = scNames(ED.draft[PK.field]).map(scId); const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v);
    ED.draft[PK.field] = l.join("\n"); ED.dirty = true; ED.leaveOk = false; renderForm();
    const g = PKDLG.querySelector(".pkgrid"), y = g ? g.scrollTop : 0; pickRender(); const g2 = PKDLG.querySelector(".pkgrid"); if (g2) g2.scrollTop = y; return;
  }
  if (PK.kind === "event") { toggleBossEvent(v); return; }
  if (PK.kind === "knight") { ED.draft[PK.field] = v; ED.dirty = true; ED.leaveOk = false; PKDLG.close(); renderForm(); return; }
  if (PK.kind === "boss") {
    if (PK.multi) { const l = splitList(ED.draft[PK.field]).map(bossId); const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); ED.draft[PK.field] = l.join("、"); }
    else ED.draft[PK.field] = v;
    ED.dirty = true; ED.leaveOk = false; renderForm();
    if (!PK.multi) { PKDLG.close(); return; }
    const g = PKDLG.querySelector(".pkgrid"), y = g ? g.scrollTop : 0; pickRender(); const g2 = PKDLG.querySelector(".pkgrid"); if (g2) g2.scrollTop = y; return;
  }
  if (PK.cp) {
    const ids = cpIds(PK.cp); const i = ids.indexOf(v); if (i >= 0) ids.splice(i, 1); else ids.push(v);
    ED.draft[PK.cp] = ids.join(","); ED.dirty = true; ED.leaveOk = false; renderForm();
    const g = PKDLG.querySelector(".pkgrid"), y1 = PKDLG.scrollTop, y2 = g ? g.scrollTop : 0; pickRender();
    PKDLG.scrollTop = y1; const g2 = PKDLG.querySelector(".pkgrid"); if (g2) g2.scrollTop = y2; return;
  }
  if (PK.syn) {
    if (v === ED.draft["ID"]) { toast("このキャラ自身は選べません"); return; }
    const rows = synRows(ED.draft["おすすめセット"]);
    if (rows.some((x, i) => x.id === v && i !== PK.slot)) { toast("すでに追加されています"); return; }
    if (PK.slot < 0 || !rows[PK.slot]) rows.push({ id: v, t: "" }); else rows[PK.slot].id = v;
    ED.draft["おすすめセット"] = rows.map(x => (x.id || "?") + "|" + String(x.t || "").replace(/[\r\n|]+/g, " ")).join("\n");
    ED.dirty = true; ED.leaveOk = false; PKDLG.close(); renderForm(); return;
  }
  const slots = teamSlots(ED.draft["メンバー"]); const m = slots[PK.slot];
  if (PK.kind === "char") { m.id = v; const cr = charRow(v); const min = cr ? (RARSTAR[cr["レアリティ"]] || 1) : 1; if (!m.star || +m.star < min) m.star = String(min);
    if (m.sc && !scRoleOk(v, m.sc)) { m.sc = ""; toast("ロールが違うのでスクリプトを外しました"); } }
  else m.sc = v;
  ED.draft["メンバー"] = slotsStr(slots); ED.dirty = true; ED.leaveOk = false; PKDLG.close(); renderForm();
  if (PK.kind === "char" && !m.sc) setTimeout(() => openPick("script", PK.slot), 50);   // 続けてスクリプトも選べるように
}
// 入力欄の値をメンバー列に反映（キャラ名 → キャラID）
function teamInput(el) {
  const [i, f] = el.dataset.tm.split("|"); const slots = teamSlots(ED.draft["メンバー"]);
  const m = slots[+i]; let v = el.value.trim();
  if (f === "id") { const hit = charOptions().find(o => o.label === v || o.id === v); m.id = hit ? hit.id : v; if (hit) { const cr = charRow(hit.id); const min = cr ? (RARSTAR[cr["レアリティ"]] || 1) : 1; if (!m.star || +m.star < min) m.star = String(min); } }
  else if (f === "star") m.star = v;
  else if (f === "ord") { const dup = v && slots.find((x, j) => j !== +i && x.ord === v); if (dup) dup.ord = m.ord; m.ord = v; }   // 同じ番号がほかにあれば入れ替える
  else m.sc = v;
  ED.draft["メンバー"] = slotsStr(slots);
  ED.dirty = true; ED.leaveOk = false;
}
function bindCustomList() {
  AM.querySelectorAll("[data-opticon]").forEach(el => el.addEventListener("change", () => { const f = el.files[0]; if (f) quickUpload("icon", el.dataset.opticon, f).then(() => { const l = document.getElementById("admlist"); if (l && ED.k === "options") { l.innerHTML = customList("options"); bindCustomList(); } }); }));
  AM.querySelectorAll("[data-optin]").forEach(el => el.addEventListener("keydown", e => { if (e.key === "Enter") { const b = AM.querySelector(`[data-optadd="${CSS.escape(el.dataset.optin)}"]`); if (b) b.click(); } }));
  const q = document.getElementById("clq");
  if (q) R.liveInput(q, () => { CL.q = q.value; const p = q.selectionStart; document.getElementById("admlist").innerHTML = customList(ED.k); bindCustomList(); const n = document.getElementById("clq"); n.focus(); n.setSelectionRange(p, p); });
}
function openEditor(k, id) {
  if (!T[k].rows.get(id)) { toast("この行が見つかりません（ほかのメンバーが削除した可能性があります）"); return; }
  ED.k = k; loadRow(k, id);
  // ほかのメンバーが開いている行はロック（閲覧のみ）。相手が閉じると自動で編集できるようになる
  const who = othersOn(k, id);
  if (who.length) { ED.lock = who.map(w => w.name || "メンバー"); clearPresence(); lockTimer(); } else { ED.lock = null; setPresence(); }
  renderForm();
}
// 相手が画面を閉じずにいなくなったとき（5分で期限切れ）も、自動でロックを外す
let LOCKT = null;
function lockTimer() { clearInterval(LOCKT); LOCKT = setInterval(() => { if (!ED.lock || !DLG || !DLG.open) { clearInterval(LOCKT); return; } refreshForm(); }, 30e3); }
function checkLock() {
  if (!ED.lock || !ED.id || ED.isNew) return;
  const who = othersOn(ED.k, ED.id);
  if (who.length) { ED.lock = who.map(w => w.name || "メンバー"); return; }
  ED.lock = null; setPresence(); loadRow(ED.k, ED.id); toast("ロックが外れました。編集できます");
}
// ロック中はフォームを閲覧のみにする（閉じる・ほかの画面へ移るボタンは使える）
const LOCK_OK = '[data-ed="close"],[data-ed="unlock"],[data-teamedit],[data-teamfloor],[data-a="sealtier"],[data-a="babeltier"],[data-close]';
function applyLock(body) {
  if (!ED.lock) return;
  body.querySelectorAll("input,select,textarea").forEach(el => { el.disabled = true; });
  body.querySelectorAll("button,label.btn").forEach(el => { if (!el.matches(LOCK_OK)) { el.disabled = true; el.classList.add("locked"); } });
}
function pickFromList(ds) {
  if (S.tab !== "edit") return false;
  const k = ED.k; if (!seeded(k)) return true;
  let id = null;
  if (ds.detail !== undefined && k === "chars") { for (const r of T.chars.rows.values()) if ((r.c || {})["ID"] === ds.detail) { id = r.id; break; } }
  else if (ds.sdetail !== undefined && k === "scripts") { id = derive("scripts").ids[+ds.sdetail]; }
  else if (ds.floor !== undefined && k === "babel") { for (const r of T.babel.rows.values()) if (keyOfCells("babel", r.c || {}) === ds.floor) { id = r.id; break; } }
  if (id) openEditor(k, id);
  return true;
}
function refreshForm() {
  if (ED.dirty || ED.isNew) { const bn = document.getElementById("edbanner"); if (bn) bn.innerHTML = bannerHtml(); return; }
  renderForm();
}
function renderForm() {
  const dl = edDialog();
  const body = document.getElementById("edBody");
  const sc = dl.open ? dl.scrollTop : 0;
  checkLock();
  body.innerHTML = editForm();
  if (!dl.open) dl.showModal();
  dl.scrollTop = sc;
  body.querySelectorAll("[data-field]").forEach(el => {
    const ev = el.tagName === "SELECT" || el.type === "date" ? "change" : "input";
    el.addEventListener(ev, () => {
      const name = el.dataset.field;
      let v = el.value;
      if (el.type === "date") v = fromDate(v);
      ED.draft[name] = v; ED.dirty = true; ED.leaveOk = false;
      const sb = document.getElementById("edsave"); if (sb) sb.disabled = false;
      const fe = el.closest(".field"); if (fe) fe.classList.toggle("changed", (ED.base[name] || "") !== v);
      if (ED.k === "chars" && (name === "キャラ" || name === "スタイル")) { autofillChar(); renderForm(); }
    });
  });
  const nc = document.getElementById("ednewcol"); if (nc) nc.addEventListener("input", () => { ED.newCol = nc.value; });
  body.querySelectorAll("[data-tagck]").forEach(el => el.addEventListener("change", () => { tagInput(); renderForm(); }));
  body.querySelectorAll("[data-syn]").forEach(el => el.addEventListener(el.tagName === "TEXTAREA" ? "input" : "change", () => { synInput(el); if (el.tagName !== "TEXTAREA") renderForm(); }));
  body.querySelectorAll("[data-txopen]").forEach(el => el.addEventListener("click", () => {
    const k = el.dataset.txopen.split("|"), sub = ED.isNew ? TLABEL[ED.k] : labelOf(ED.k, ED.draft), set = () => { ED.dirty = true; ED.leaveOk = false; renderForm(); };
    if (k[0] === "f") txOpen({ label: k[1], sub, value: ED.draft[k[1]] || "", ph: PH[k[1]], done: v => { if (v !== (ED.draft[k[1]] || "")) { ED.draft[k[1]] = v; set(); } } });
    else if (k[0] === "w") { const i = +k[1], part = k[2], ws = wavesOf(ED.draft["WAVE"]); if (!ws[i]) return;
      txOpen({ label: `WAVE ${i + 1} の${part === "f" ? "特徴" : "立ち回りのコツ"}`, sub, value: ws[i][part] || "", max: 2000, ph: part === "f" ? "出てくる敵・敵の行動・注意点など" : "立ち回りのコツ", done: v => { const w2 = wavesOf(ED.draft["WAVE"]); if (!w2[i] || w2[i][part] === v) return; w2[i][part] = v; ED.draft["WAVE"] = JSON.stringify(w2); set(); } }); }
  }));
  body.querySelectorAll("[data-wvn]").forEach(el => el.addEventListener("change", () => {
    const ws = wavesOf(ED.draft["WAVE"]), n = +el.value;
    if (n < ws.length && ws.slice(n).some(x => x.f.trim() || x.t.trim()) && !confirm(`WAVE ${n + 1} 以降に書いた内容が消えます。よろしいですか？`)) { el.value = String(ws.length); return; }
    while (ws.length < n) ws.push({ f: "", t: "" }); ws.length = n;
    ED.draft["WAVE"] = wavesStr(ws); ED.dirty = true; ED.leaveOk = false; renderForm();
  }));
  body.querySelectorAll("[data-wv]").forEach(el => el.addEventListener("input", () => {
    const ws = wavesOf(ED.draft["WAVE"]); const [i, k] = el.dataset.wv.split("|"); if (!ws[+i]) return;
    ws[+i][k] = el.value; ED.draft["WAVE"] = JSON.stringify(ws); ED.dirty = true; ED.leaveOk = false;
    const sb = document.getElementById("edsave"); if (sb) sb.disabled = false;
  }));
  body.querySelectorAll("[data-tm]").forEach(el => el.addEventListener("change", () => { teamInput(el); renderForm(); }));
  body.querySelectorAll("[data-floorsel]").forEach(el => el.addEventListener("change", () => { const i = el.value.indexOf("|"), t = i < 0 ? el.value : el.value.slice(0, i), f = i < 0 ? "" : el.value.slice(i + 1); ED.draft["バベル種類"] = t || ""; ED.draft["階層"] = f || ""; ED.dirty = true; ED.leaveOk = false; renderForm(); }));
  const ei = document.getElementById("edimg"); if (ei) ei.addEventListener("change", () => { const f = ei.files[0]; if (!f) return; quickUpload(edIk(), imgKeyOf(ED.k, ED.base), f); });
  body.querySelectorAll(".cpin").forEach(cp => cp.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); pickAdd(cp.dataset.cpfield); } }));
  applyLock(body);
}
/* ---- 選択肢（プルダウン） ---- */
const ICONKEYS = ["騎士団", "階級", "ロール", "属性"];
/* ---- キャラのレアリティ・実装済み／未実装をまとめて入力 ----
   レアリティ（R=★1・SR=★2・SSR=★3 の初期の星）は編成例の星の下限やキャラ一覧の★に使う */
const BK = { q: "", ch: {}, busy: false, only: false };
let BKDLG = null;
function bulkDialog() { if (BKDLG) return BKDLG; BKDLG = document.createElement("dialog"); BKDLG.id = "dlgBulk"; BKDLG.className = "wide"; BKDLG.innerHTML = `<div class="dlg" id="bkBody"></div>`; document.body.appendChild(BKDLG);
  BKDLG.addEventListener("cancel", e => { if (Object.keys(BK.ch).length && !confirm("保存していない変更を破棄しますか？")) e.preventDefault(); else BK.ch = {}; });
  BKDLG.addEventListener("change", e => { if (e.target.dataset.bkonly) { BK.only = e.target.checked; bulkRender(); } });
  BKDLG.addEventListener("click", e => { const b = e.target.closest("[data-bk],[data-bkall],[data-bkclose],[data-bksave]"); if (!b) return; const ds = b.dataset;
    if (ds.bkclose) { if (Object.keys(BK.ch).length && !confirm("保存していない変更を破棄しますか？")) return; BK.ch = {}; BKDLG.close(); return; }
    if (ds.bksave) { bulkSave(); return; }
    const set = (id, f, v, force) => { const r = T.chars.rows.get(id); if (!r) return; const cur = String((r.c || {})[f] || ""); const ch = BK.ch[id] || (BK.ch[id] = {}); const now0 = f in ch ? ch[f] : cur; const nv = !force && now0 === v ? "" : v; if (nv === cur) delete ch[f]; else ch[f] = nv; if (!Object.keys(ch).length) delete BK.ch[id]; };
    if (ds.bk) { const [id, f, v] = ds.bk.split("|"); set(id, f, v); bulkRender(); return; }
    if (ds.bkall) { const [f, v] = ds.bkall.split("|"); bulkList().forEach(r => set(r.id, f, v, true)); bulkRender(); return; }
  });
  return BKDLG; }
const bkVal = (r, f) => { const ch = BK.ch[r.id] || {}; return f in ch ? ch[f] : String((r.c || {})[f] || ""); };
function bulkList() { const q = BK.q.toLowerCase(); return [...T.chars.rows.values()].sort((a, b) => (a.o || 0) - (b.o || 0)).filter(r => { const c = r.c || {}; if (q && !(String(c["キャラ名"] || "") + String(c["ID"] || "") + String(c["名前 ひらがな"] || "")).toLowerCase().includes(q)) return false; if (BK.only && String((r.c || {})["レアリティ"] || "")) return false; return true; }); }
function bulkRender() {
  const list = bulkList(); const n = Object.keys(BK.ch).length; const noRar = [...T.chars.rows.values()].filter(r => !bkVal(r, "レアリティ")).length;
  const chip = (id, f, v, cur) => `<button class="chip" data-bk="${esc(id)}|${f}|${v}" aria-pressed="${cur === v}">${v}</button>`;
  const sc = document.querySelector("#dlgBulk .pkgrid"); const top = sc ? sc.scrollTop : 0;
  document.getElementById("bkBody").innerHTML = `<div class="pkhead"><h2>レアリティ・実装をまとめて入力</h2><input class="search" id="bkQ" placeholder="キャラ名で絞り込み" value="${esc(BK.q)}"><button class="btn small" data-bkclose="1">閉じる</button></div>
  <p class="hint" style="margin:6px 0">レアリティは初期の星（R=★1・SR=★2・SSR=★3）として、編成例の星の下限やキャラ一覧の★に使われます。押した所をもう一度押すと空に戻ります。「未実装」にしたキャラは所持率チェッカーで数えません。</p>
  <div class="pkfil"><label class="cfall"><input type="checkbox" data-bkonly="1" ${BK.only ? "checked" : ""}> 保存済みのレアリティが空のキャラだけ（いま空：${noRar}人）</label><span style="flex:1"></span><span class="count">表示中をまとめて：</span>${["SSR", "SR", "R"].map(v => `<button class="btn small" data-bkall="レアリティ|${v}">${v}</button>`).join("")}</div>
  <div class="pkgrid bkgrid">${list.map(r => { const c = r.c || {}; const rar = bkVal(r, "レアリティ"), rel = bkVal(r, "実装"); const im = R.IMG[c["ID"]];
    return `<div class="bkrow${BK.ch[r.id] ? " bkch" : ""}">${im ? `<img src="${esc(im)}" alt="">` : '<span class="noimg"></span>'}<b title="${esc(c["ID"] || "")}">${esc(c["キャラ名"] || c["ID"] || "")}</b><span class="chips">${["SSR", "SR", "R"].map(v => chip(r.id, "レアリティ", v, rar)).join("")}</span><span class="chips">${chip(r.id, "実装", "未実装", rel)}</span></div>`; }).join("") || '<p class="count">該当するキャラがいません</p>'}</div>
  <div class="row2" style="margin-top:10px"><span class="count">${n ? `${n}人を変更中（まだ保存していません）` : "変更はありません"}</span><span style="flex:1"></span><button class="btn primary" data-bksave="1" ${n && !BK.busy ? "" : "disabled"}>${BK.busy ? "保存中…" : "保存して公開"}</button></div>`;
  const sc2 = document.querySelector("#dlgBulk .pkgrid"); if (sc2) sc2.scrollTop = top;
  const qi = document.getElementById("bkQ"); R.liveInput(qi, () => { BK.q = qi.value; const p = qi.selectionStart; bulkRender(); const nq = document.getElementById("bkQ"); nq.focus(); nq.setSelectionRange(p, p); });
}
function openBulk() { if (!seeded("chars")) { toast("キャラの表を準備しています。数秒後にもう一度押してください"); return; } BK.ch = {}; bulkDialog(); bulkRender(); if (!BKDLG.open) BKDLG.showModal(); }
async function bulkSave() {
  const ids = Object.keys(BK.ch); if (!ids.length || BK.busy) return;
  BK.busy = true; bulkRender();
  try {
    const hd = T.chars.headers.slice(); const add = ["レアリティ", "実装"].filter(h => !hd.includes(h) && ids.some(id => h in BK.ch[id]));
    let b = F.writeBatch(F.db), n = 0;
    if (add.length) { b.set(F.doc(F.db, "tables", "chars"), { headers: hd.concat(add), t: now(), by: meId() }, { merge: true }); n++; }
    for (const id of ids) { const r = T.chars.rows.get(id); if (!r) continue; const c = Object.assign({}, r.c || {}, BK.ch[id]);
      b.set(F.doc(F.db, "tables", "chars", "rows", id), { c, o: r.o || 0, t: now(), by: meId(), rev: rid(), ts: F.serverTimestamp() });
      if (++n >= 400) { await b.commit(); b = F.writeBatch(F.db); n = 0; } }
    b.set(F.doc(F.db, "log", rid()), logDoc({ act: "import", k: "chars", label: `キャラのレアリティ・実装をまとめて変更（${ids.length}人）` }));
    await b.commit();
    toast(`${ids.length}人を保存しました。公開サイトには数分で反映されます`); BK.ch = {};
  } catch (e) { toast(fbErr(e), 6000); }
  BK.busy = false; if (BKDLG && BKDLG.open) bulkRender();
}
const OPT_KEYS = ["騎士団", "階級", "ロール", "属性", "ダメージタイプ", "性別", "攻撃速度", "レアリティ", "バベル種類", "効果キーワード"];
const OPT_NOTE = { "効果キーワード": "キャラ・スクリプトの説明文の中でリンクになる言葉です。押すと、同じ言葉を含むキャラ・スクリプトの一覧が出ます（長い言葉が優先）。",  "騎士団": "騎士の所属。公開サイトの絞り込み・アイコンにも使われます", "階級": "KING・QUEEN など", "ロール": "キャラ・スクリプトのロール", "属性": "破壊・衝撃・爆発", "攻撃速度": "A・Aplus など", "バベル種類": "リバースバベル など" };
function colVals(k, col) { if (!T[k] || !seeded(k)) return []; const out = []; T[k].rows.forEach(r => { const v = String((r.c || {})[col] || "").trim(); if (v && !out.includes(v)) out.push(v); }); return out; }
const uniq = (...ls) => { const o = []; ls.forEach(l => (l || []).forEach(v => { if (v && !o.includes(v)) o.push(v); })); return o; };
function optDefaults() {
  return {
    "騎士団": uniq(R.ORDERS, colVals("people", "騎士団")), "階級": uniq(R.RANKS, colVals("people", "階級")),
    "ロール": uniq(R.ROLES, colVals("chars", "ロール"), colVals("scripts", "ロール")), "属性": uniq(R.ATTRS, colVals("chars", "属性")),
    "ダメージタイプ": uniq(["物理", "特殊", "ヒール"], colVals("chars", "ダメージタイプ")), "性別": uniq(["女", "男"], colVals("people", "性別")),
    "攻撃速度": uniq(colVals("chars", "攻撃速度")), "レアリティ": uniq(["SSR", "SR", "R"], colVals("scripts", "レアリティ"), colVals("chars", "レアリティ")), "バベル種類": uniq(R.TYPES, colVals("babel", "バベル種類")), "効果キーワード": R.KEYWORDS.slice(),
  };
}
function opts(key) { return OPTS && Array.isArray(OPTS[key]) && OPTS[key].length ? OPTS[key] : (optDefaults()[key] || []); }
async function saveOpts(mut, label) {
  try {
    await F.runTransaction(F.db, async tx => {
      const ref = F.doc(F.db, "public", "options"); const s = await tx.get(ref);
      let o = {}; try { o = s.exists() && s.data().json ? JSON.parse(s.data().json) : {}; } catch (e) { }
      const base = optDefaults(); OPT_KEYS.forEach(k => { if (!Array.isArray(o[k]) || !o[k].length) o[k] = base[k]; });
      mut(o);
      tx.set(ref, { json: JSON.stringify(o), at: now() });
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "options", label }));
    });
  } catch (e) { toast(fbErr(e), 5000); }
}
function usage(key, v) {
  if (key === "効果キーワード") { let n = 0; ["chars", "scripts"].forEach(k => T[k] && T[k].rows.forEach(r => { if (Object.entries(r.c || {}).some(([h, x]) => /効果|特性開放/.test(h) && h !== "効果タグ" && String(x || "").includes(v))) n++; })); return n; }
  const m = { "騎士団": [["people", "騎士団"]], "階級": [["people", "階級"]], "ロール": [["chars", "ロール"], ["scripts", "ロール"]], "属性": [["chars", "属性"], ["babel", "推奨属性"]], "ダメージタイプ": [["chars", "ダメージタイプ"]], "性別": [["people", "性別"]], "攻撃速度": [["chars", "攻撃速度"]], "レアリティ": [["scripts", "レアリティ"]], "バベル種類": [["babel", "バベル種類"]] }[key] || [];
  let n = 0; m.forEach(([k, c]) => { if (T[k]) T[k].rows.forEach(r => { if (String((r.c || {})[c] || "").trim() === v) n++; }); }); return n;
}
function renderOptions() {
  let h = `<div class="optgrid">${OPT_KEYS.map(k => `<section class="apanel optcard"><h3 class="ph">${esc(k)}</h3><p class="hint" style="margin:0 0 8px">${esc(OPT_NOTE[k] || "")}</p>
    <div class="optchips">${opts(k).map((v, i, a) => `<span class="optchip">${ICONKEYS.includes(k) ? `<label class="opticon" title="${esc(v)} のアイコンを${R.ICON[v] ? "変更" : "追加"}">${R.ICON[v] ? `<img src="${esc(R.ICON[v])}" alt="">` : "＋"}<input type="file" accept="image/*" data-opticon="${esc(v)}" hidden></label>` : ""}${i > 0 ? `<button data-optmv="${esc(k)}|${i}|-1" title="前へ">‹</button>` : ""}<b>${esc(v)}</b><small>${usage(k, v)}</small>${i < a.length - 1 ? `<button data-optmv="${esc(k)}|${i}|1" title="後ろへ">›</button>` : ""}<button data-optrm="${esc(k)}|${esc(v)}" title="外す">✕</button></span>`).join("")}</div>
    <div class="addcol"><input data-optin="${esc(k)}" placeholder="${esc(k)}を追加"><button class="btn small" data-optadd="${esc(k)}">追加</button></div>${k === "攻撃速度" ? `<p class="hint" style="margin:8px 0 0">表記（Aplus・APlus・A+ など）がばらばらなら、まとめてそろえられます。${(n => n ? `<b>いま ${n}人がそろっていません。</b>` : "")(seeded("chars") ? speedOdd().length : 0)} <button class="btn small" data-a="fixspeed">表記をそろえる</button></p>` : ""}</section>`).join("")}</div>
    <p class="hint">数字はその値を使っているデータの件数です。外しても、入力済みのデータはそのまま残ります。騎士団・階級・ロール・属性は、左の四角を押すとアイコン画像を追加・変更できます（GitHub 連携が必要）。</p>`;
  return h;
}
/* ---- 入力フォームの部品 ---- */
function toDate(v) { const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(v || ""); return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : ""; }
function fromDate(v) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? `${m[1]}年${+m[2]}月${+m[3]}日` : v; }
function rowsOf(k) { return seeded(k) ? [...T[k].rows.values()].sort((a, b) => (a.o - b.o) || (a.id < b.id ? -1 : 1)).map(r => r.c || {}) : []; }
const personRow = n => n ? rowsOf("people").find(c => idOf("people", c) === n) || rowsOf("people").find(c => c["名前"] === n) : null;
const styleRow = n => rowsOf("styles").find(c => c["スタイル"] === n);
function maxNo() { let m = 0; T.chars.rows.forEach(r => { const n = parseInt((r.c || {})["No"], 10); if (n > m) m = n; }); return m; }
function autofillChar() {
  const c = ED.draft; const ch = (c["キャラ"] || "").trim(); const st = (c["スタイル"] || "").trim() || "DEFAULT";
  const sty = styleRow(st) || {}; const p = personRow(ch) || {};
  if (ED.isNew) {
    c["ID"] = ch ? `${ch}_${st.replace(/\s/g, "")}` : "";
    if (!c["スタイル"]) c["スタイル"] = "DEFAULT";
    c["キャラ名"] = ch ? `${p["名前"] || ch} ${sty["略称"] || st}` : "";
    c["名前 ひらがな"] = ch ? `${p["ふりがな"] || ""}${sty["よみ"] || ""}` : "";
    if (!c["No"]) c["No"] = String(maxNo() + 1);
  }
  MASTER_COLS.forEach(h => { if (p[h]) c[h] = p[h]; });
}
// list は値の配列か [値, 表示] の配列
function selectHtml(id, name, list, v, ph) {
  const L = list.map(x => Array.isArray(x) ? x : [x, x]), vals = L.map(x => x[0]);
  const items = v && !vals.includes(v) ? L.concat([[v, v]]) : L;
  return `<select id="${id}" data-field="${esc(name)}"><option value="">${esc(ph || "（選択）")}</option>${items.map(([x, l]) => `<option value="${esc(x)}" ${x === v ? "selected" : ""}>${esc(l)}${!vals.includes(x) ? "（一覧にない値）" : ""}</option>`).join("")}</select>`;
}
function charOptions() { return [...T.chars.rows.values()].map(r => r.c || {}).filter(c => c["ID"]).map(c => ({ id: c["ID"], label: c["キャラ名"] || c["ID"] })); }
function pickAdd(field) {
  const inp = document.querySelector(`#edBody .cpin[data-cpfield="${CSS.escape(field)}"]`); if (!inp) return;
  const q = (inp.value || "").trim(); if (!q) return; const isC = inp.dataset.cptype === "charpick";
  let val = q;
  if (isC) { const all = charOptions(); const hit = all.find(o => o.id === q || o.label === q) || all.find(o => o.label.includes(q)); if (!hit) { toast("そのキャラが見つかりません"); return; } val = hit.id; }
  else { const hit = R.bossOf(q); if (hit) val = hit.id; }
  const cur = isC ? String(ED.draft[field] || "").split(/[,、，\s]+/).filter(Boolean) : splitList(ED.draft[field]);
  if (!cur.includes(val)) cur.push(val);
  ED.draft[field] = cur.join(isC ? "," : "、"); ED.dirty = true; renderForm();
  const n = document.querySelector(`#edBody .cpin[data-cpfield="${CSS.escape(field)}"]`); if (n) n.focus();
}
function fieldHtml(name, type, i, both) {
  const v = ED.draft[name] == null ? "" : String(ED.draft[name]);
  const changed = (ED.base[name] || "") !== v; const id = "f_" + i;
  let cls = "field", inner = "", label = esc(name);
  const ph = PH[name] ? ` placeholder="${esc(PH[name])}"` : "";
  if (type === "id") {
    cls += " idf";
    inner = `<input id="${id}" value="${esc(v)}" readonly tabindex="-1">${ED.k === "chars" && !ED.isNew && v ? `<button class="btn small" data-a="reid" data-reid="${esc(ED.id)}" type="button">IDを付け替える</button>` : ""}<small class="count">${IDT[ED.k] ? (v ? "固定" : "自動で付きます") : ED.isNew ? "自動で付きます" : "固定"}</small>`;
  } else if (type === "hide") {
    return "";
  } else if (type === "floor") {
    const cur = keyOfCells("babel", ED.draft); const fs = floorsList();
    label = "バベルの階層・封印戦";
    inner = `<select id="${id}" data-floorsel="1"><option value="">（階層・封印戦を選択）</option>${fs.map(x => `<option value="${esc(x.key)}" ${x.key === cur ? "selected" : ""}>${esc(x.label)}</option>`).join("")}${cur.replace("|", "") && !fs.some(x => x.key === cur) ? `<option value="${esc(cur)}" selected>${esc(teamPlace(...cur.split("|")))}（見つかりません）</option>` : ""}</select>`;
  } else if (type === "tags") {
    cls += " long"; inner = tagField(v);
  } else if (type === "scpick") {
    cls += " long"; const ns = scNames(v);
    inner = `<div class="cpchips">${ns.map(n => { const s = R.scOf(n); return `<span class="cpchip">${s && R.SIMG[s.id] ? `<img src="${esc(R.SIMG[s.id])}" alt="">` : ""}${esc(s ? s.name : n)}${!s ? ' <small class="err">見つからない</small>' : ""}<button class="cprm" data-scrm="${esc(name)}|${esc(n)}" aria-label="外す">✕</button></span>`; }).join("") || '<span class="count">まだありません</span>'}</div>
      <div class="addcol"><button class="btn small" data-pkopen="scm|${esc(name)}">スクリプトを選ぶ</button></div>`;
  } else if (type === "waves") {
    cls += " long"; const ws = wavesOf(v); label = "各 wave の情報";
    inner = `<div class="wvhead"><label>ウェーブ数 <select data-wvn="1">${Array.from({ length: 11 }, (_, n) => `<option value="${n}" ${n === ws.length ? "selected" : ""}>${n ? n + " wave" : "なし"}</option>`).join("")}</select></label></div>
      <div class="wvedit">${ws.length ? `<div class="wvrow wvlab"><span></span><small>特徴（出てくる敵・敵の行動・注意点）</small><small>立ち回りのコツ</small></div>` : ""}${ws.map((x, i) => `<div class="wvrow"><b class="wvno">WAVE ${i + 1}</b>${txFieldHtml(`w|${i}|f`, x.f, "特徴（出てくる敵・敵の行動・注意点など）")}${txFieldHtml(`w|${i}|t`, x.t, "立ち回りのコツ")}</div>`).join("")}</div>`;
  } else if (type === "synergy") {
    cls += " long"; inner = synField(name, v);
  } else if (type === "team") {
    cls += " long"; inner = teamField(v);
  } else if (type === "auto") {
    cls += " idf";
    inner = `<input id="${id}" value="${esc(v)}" readonly tabindex="-1"><small class="count">${ED.isNew ? "自動で付きます" : "自動"}</small>`;
  } else if (type === "people") {
    inner = selectHtml(id, name, rowsOf("people").filter(c => c["名前"]).map(c => [idOf("people", c), c["名前"]]), knId(v), "（キャラクターを選択）");
  } else if (type === "style") {
    inner = selectHtml(id, name, rowsOf("styles").map(c => c["スタイル"]).filter(Boolean), v, "（スタイルを選択）");
  } else if (type.startsWith("opt:")) {
    inner = selectHtml(id, name, opts(type.slice(4)), v);
  } else if (type === "master") {
    cls += " masterf"; const p = personRow(ED.draft["キャラ"]) || {};
    inner = `<div class="mval">${esc(p[name] || v || "—")}</div>`;
  } else if (type === "num") {
    cls += " numf"; inner = `<input id="${id}" data-field="${esc(name)}" value="${esc(v)}" inputmode="decimal"${ph}>`;
  } else if (type === "date") {
    const dv = toDate(v);
    inner = dv || !v ? `<input id="${id}" type="date" data-field="${esc(name)}" value="${esc(dv)}">` : `<input id="${id}" data-field="${esc(name)}" value="${esc(v)}">`;
  } else if (type === "cond") {
    inner = `<input id="${id}" data-field="${esc(name)}" value="${esc(v)}" list="dl_cond" placeholder="属性・騎士団・階級・スタイル・キャラ名・女性/男性">`;
  } else if (type === "swordref") {   // 魔剣（編成ごとに1本。ID を入れる）
    inner = selectHtml(id, name, rowsOf("swords").filter(c => c["名前"]).map(c => [idOf("swords", c), c["名前"]]), v, "なし");
  } else if (type.startsWith("sel:")) {
    inner = selectHtml(id, name, type.slice(4).split("|"), v, name === "実装" ? "実装済み" : "");
  } else if (type === "datelist") {
    cls += " long"; const ds = splitList(v);
    inner = `<div class="cpchips">${ds.map(d => `<span class="cpchip datechip">${esc(fmtD(d))}<button data-dlrm="${esc(name)}|${esc(d)}" aria-label="外す">✕</button></span>`).join("") || '<span class="count">まだありません</span>'}</div>
      <div class="addcol"><input type="date" class="dlin" data-dlfield="${esc(name)}"><button class="btn small" data-dladd="${esc(name)}">日付を追加</button></div>`;
  } else if (type === "knref") {
    const face = knFaceOf(knId(v)); const kp = R.personOf(v);
    inner = `<div class="addcol">${face ? `<img class="linkimg" src="${esc(face)}" alt="">` : ""}${kp ? `<b class="refname">${esc(kp.name)}</b>` : `<input id="${id}" data-field="${esc(name)}" value="${esc(v)}" list="dl_kn" placeholder="キャラ名（一覧から選ぶか入力）">`}<datalist id="dl_kn">${rowsOf("people").map(p => `<option value="${esc(p["名前"] || "")}">`).join("")}</datalist><button class="btn small primary" data-pkopen="kn1|${esc(name)}">一覧から選ぶ</button></div>`;
  } else if (type === "bossref") {
    const bm = R.bossOf(v), bi = bm ? bm.id : v;
    inner = `<div class="addcol">${v && R.BOSS[bi] ? `<img class="linkimg" src="${esc(R.BOSS[bi])}" alt="">` : ""}${bm ? `<b class="refname">${esc(bm.name)}</b><button class="btn small" data-bossclr="${esc(name)}">外す</button>` : `<input id="${id}" data-field="${esc(name)}" value="${esc(v)}" list="dl_boss" placeholder="ボス名（一覧から選ぶか入力）">`}<button class="btn small primary" data-pkopen="boss1|${esc(name)}">一覧から選ぶ</button></div>`;
  } else if (type === "charpick" || type === "bosspick") {
    cls += " long"; const isC = type === "charpick";
    const ids = isC ? v.split(/[,、，\s]+/).filter(Boolean) : splitList(v);
    inner = `<div class="cpchips">${ids.map(x => { const c = isC ? R.CHMAP[x] : null; const bm = isC ? null : R.bossOf(x); const img = isC ? R.IMG[x] : bm && R.BOSS[bm.id]; const ok = isC ? !!c : !!bm; return `<span class="cpchip">${img ? `<img src="${esc(img)}" alt="">` : ""}${esc(c ? c.name : bm ? bm.name : x)}${ok ? "" : ` <small class="err">（${isC ? "見つからないID" : "ボス一覧にない"}）</small>`}<button data-cprm="${esc(name)}|${esc(x)}" aria-label="外す">✕</button></span>`; }).join("") || '<span class="count">まだいません</span>'}</div>
      <div class="addcol"><input class="cpin" data-cpfield="${esc(name)}" data-cptype="${type}" list="${isC ? "dl_chars" : "dl_boss"}" placeholder="${isC ? "キャラ名" : "ボス名"}を入力して追加"><button class="btn small" data-cpadd="${esc(name)}">追加</button><button class="btn small primary" data-pkopen="${isC ? "cp" : "bossn"}|${esc(name)}">一覧から選ぶ</button></div>`;
  } else if ((type === "long" || type === "big") && isRich(ED.k, name)) {
    cls += " long"; inner = txFieldHtml("f|" + name, v, PH[name]);
  } else if (type === "long" || type === "big") {
    cls += " long";
    const rows = type === "big" ? Math.max(8, (v.match(/\n/g) || []).length + 2) : Math.min(10, Math.max(2, Math.ceil(v.length / 48) + (v.match(/\n/g) || []).length));
    inner = `<textarea id="${id}" data-field="${esc(name)}" rows="${rows}"${ph}>${esc(v)}</textarea>`;
  } else {
    const long = v.length > 40 || /\n/.test(v);
    if (long) { cls += " long"; inner = `<textarea id="${id}" data-field="${esc(name)}" rows="${Math.min(8, Math.ceil(v.length / 48) + 1)}">${esc(v)}</textarea>`; }
    else inner = `<input id="${id}" data-field="${esc(name)}" value="${esc(v)}"${ph}>`;
  }
  if (changed && type !== "master" && type !== "id" && type !== "auto") cls += " changed";
  if (both.includes(name)) cls += " clash";
  const key = KEYCOLS[ED.k] && KEYCOLS[ED.k].includes(name) && type !== "id" && type !== "auto";
  return `<div class="${cls}"><label for="${id}">${label}${key ? ' <small class="req">必須</small>' : ""}</label>${inner}</div>`;
}
function linkInfo() {
  if (ED.isNew) return "";
  const box = (t, inner) => `<section class="fgroup linkbox"><h3 class="fgh">${t}</h3>${inner}</section>`;
  if (ED.k === "bosses") {
    const fl = floorsOfBoss(ED.base), ev = eventsOfBoss(ED.base);
    return box("つながっているデータ（自動）", `<p class="hint fgnote">バベルの「ボス」・イベントの「登場ボス」でこのボスを選んでいるものです。</p><div class="linkrow"><b>バベル</b>${fl.map(f => `<span class="tag">${esc(f["バベル種類"])} ${esc(f["階層"])}F</span>`).join("") || '<span class="count">なし</span>'}</div><div class="linkrow"><b>イベント</b>${ev.map(e => `<span class="tag">${esc(e["イベント名"])}（${esc(fmtD(e["開始日"]))}）</span>`).join("") || '<span class="count">なし</span>'}${seeded("events") && ED.base["名前"] ? `<button class="btn small primary" data-pkopen="bossev|0">一覧から選ぶ</button>` : ""}</div>`);
  }
  const tierBox = (fk, what) => { const n = Object.keys(R.OFFICIAL[fk] || {}).length; return box("運営Tier表", `<div class="linkrow"><span>${n ? `${n}体を配置済み` : "まだ配置していません"}</span><button class="btn small primary" data-a="${ED.k === "seals" ? "sealtier" : "babeltier"}">この${what}のTier表を作る・編集する</button></div>`); };
  const teamsBox = (fk, what) => { const ts = seeded("teams") ? [...T.teams.rows.values()].filter(r => keyOfCells("babel", r.c || {}) === fk).sort((a, b) => a.o - b.o) : [];
    return box("編成例", `<div class="pgrid">${ts.map(r => teamCard(r).replace('data-adrow=', 'data-teamedit=')).join("") || '<span class="count">まだありません</span>'}</div><div class="row2"><button class="btn small primary" data-a="teamadd">＋ この${what}の編成例を追加</button></div>`); };
  if (ED.k === "seals") { const fk = "封印戦|" + idOf("seals", ED.base); return teamsBox(fk, "封印戦") + tierBox(fk, "封印戦"); }
  if (ED.k === "chars") { const ev = eventsOfChar(ED.base["ID"]); return ev.length ? box("実装イベント（自動）", `<div class="linkrow">${ev.map(e => `<span class="tag">${esc(e["イベント名"])}（${esc(fmtD(e["開始日"]))}）</span>`).join("")}</div>`) : ""; }
  if (ED.k === "teams") { const fk = keyOfCells("babel", ED.base); const sealT = ED.base["バベル種類"] === "封印戦";
    const b = sealT ? (seeded("seals") ? ([...T.seals.rows.values()].find(r => idOf("seals", r.c) === String(ED.base["階層"] || "").trim()) || [...T.seals.rows.values()].find(r => String((r.c || {})["封印戦名"] || "").trim() === String(ED.base["階層"] || "").trim())) : null) : [...T.babel.rows.values()].find(r => keyOfCells("babel", r.c || {}) === fk);
    return b ? box(sealT ? "封印戦" : "バベルの階層", `<div class="linkrow"><span>${esc(teamPlace(ED.base["バベル種類"], ED.base["階層"]))}</span><button class="btn small" data-teamfloor="${sealT ? "seals" : "babel"}|${esc(b.id)}">この${sealT ? "封印戦" : "階層"}の編集に戻る</button></div>`) : ""; }
  if (ED.k === "babel") { const fk = keyOfCells("babel", ED.base);
    const tb = teamsBox(fk, "階層") + tierBox(fk, "階層");
    const b = R.bossOf(ED.base["ボス"]); return tb + box("ボス（自動）", b ? `<div class="linkrow">${R.BOSS[b.id] ? `<img class="linkimg" src="${esc(R.BOSS[b.id])}" alt="">` : ""}<b>${esc(b.name)}</b><span class="count">ボスの画像・説明は「ボス」で編集できます</span></div>` : `<p class="hint fgnote">「ボス」の一覧にこの名前がありません。ボスに追加すると画像などがつながります。</p>`); }
  return "";
}
function formFields(both) {
  const hd = T[ED.k].headers; const sch = SCHEMA[ED.k] || [];
  const inSchema = new Set(sch.flatMap(g => g.f.map(x => x[0])));
  let i = 0, h = "";
  sch.forEach(g => {
    if (ED.k === "chars" && g.f.every(([n]) => n === "騎士団" || n === "階級" || n === "性別") && !ED.draft["キャラ"]) return;
    const nums = g.f.filter(([, t]) => t === "num").length;
    h += `<section class="fgroup"><h3 class="fgh">${esc(g.g)}</h3>${g.note ? `<p class="hint fgnote">${esc(g.note)}</p>` : ""}<div class="fields2${nums >= 4 ? " numgrid" : ""}">${g.f.map(([n, t]) => fieldHtml(n, t, i++, both)).join("")}</div></section>`;
  });
  const others = hd.filter(n => !inSchema.has(n));
  if (others.length) h += `<section class="fgroup"><h3 class="fgh">その他の列</h3><div class="fields2">${others.map(n => fieldHtml(n, /効果|解析|コツ|ポイント|コメント|プロフィール|メモ/.test(n) ? "long" : "text", i++, both)).join("")}</div></section>`;
  // datalists
  const cond = uniq(R.ATTRS, opts("騎士団"), opts("階級"), rowsOf("styles").map(c => c["スタイル"]), rowsOf("people").map(c => c["名前"]), ["女性", "男性"]);
  h += `<datalist id="dl_cond">${cond.map(x => `<option value="${esc(x)}">`).join("")}</datalist>`;
  if (ED.k === "chars") h += `<datalist id="dl_chars">${charOptions().filter(o => o.id !== ED.draft["ID"]).map(o => `<option value="${esc(o.label)}">`).join("")}</datalist>`;
  if (ED.k === "teams") h += `<datalist id="dl_scripts">${R.SC.map(x => `<option value="${esc(x.name)}">`).join("")}</datalist>`;
  if (ED.k === "babel" || ED.k === "events" || ED.k === "teams") h += `<datalist id="dl_chars">${charOptions().map(o => `<option value="${esc(o.label)}">`).join("")}</datalist>`;
  if (ED.k === "babel" || ED.k === "events") h += `<datalist id="dl_boss">${rowsOf("bosses").map(b => `<option value="${esc(b["名前"])}">`).join("")}</datalist>`;
  return h;
}
function tableSeg(attr, cur) { return `<div class="seg">${TABLES.map(k => `<button data-${attr}="${k}" aria-pressed="${cur === k}">${TLABEL[k]}</button>`).join("")}</div>`; }
function bannerHtml() {
  let h = "";
  if (ED.id && !ED.isNew) {
    const who = othersOn(ED.k, ED.id);
    if (ED.lock) h += `<div class="astatus warn lockbar">🔒 <b>${esc(ED.lock.join("、"))} さんが編集中です。</b>ロックされているので閲覧だけできます。相手が画面を閉じると、自動で編集できるようになります。<button class="btn small" data-ed="unlock">ロックを解除して編集する</button></div>`;
    else if (who.length) h += `<div class="astatus warn">${esc(who.map(w => w.name || "メンバー").join("、"))} さんもこの行を開いています。同時に保存した場合は、あとから保存した人に確認が出ます。</div>`;
  }
  if (ED.gone) h += `<div class="astatus warn">この行はほかのメンバーによって削除されました。保存すると新しい行として作り直します。</div>`;
  if (ED.remote && !ED.conflict) h += `<div class="astatus warn">${esc(shortName(ED.remote.by))} さんがこの行を更新しました（${esc(ago(ED.remote.t))}）。<button class="btn small" data-ed="merge">相手の変更を取り込む</button></div>`;
  if (ED.conflict) {
    const c = ED.conflict;
    h += `<div class="astatus warn conflict"><b>保存の前に確認してください。</b>あなたが開いたあとに ${esc(shortName(c.other.by))} さんがこの行を更新しています（${esc(ago(c.other.t))}）。
    ${c.both.length ? `<br>両方が変えた項目：<b>${esc(c.both.join("、"))}</b>（下の欄はあなたの内容のままです）` : "<br>同じ項目は変えていないので、相手の変更を取り込んで保存できます。"}
    <div class="row2"><button class="btn small primary" data-ed="mergesave">相手の変更を取り込んで保存</button><button class="btn small" data-ed="force">自分の内容で上書き</button><button class="btn small" data-ed="discard">自分の変更を捨てる</button></div></div>`;
  }
  return h;
}
function editForm() {
  if (!ED.id || !ED.draft) return "";
  const hd = T[ED.k].headers;
  const r = T[ED.k].rows.get(ED.id);
  const both = ED.conflict ? ED.conflict.both : [];
  const io = IMGOF[ED.k]; const ik = io ? edIk() : null;
  const ikey = io && !ED.isNew ? imgKeyOf(ED.k, ED.base) : "";
  const th = ik === "char" ? R.IMG[ikey] : ik === "script" ? R.SIMG[ikey] : ik === "boss" ? R.BOSS[ikey] : ik === "event" ? R.EVT[ikey] : ik === "knight" ? R.KN[ikey] : ik === "seal" ? R.SEAL[ikey] : ik === "sword" ? R.SWD[ikey] : ik === "fate" ? R.FATE[ikey] : null;
  const full = ik && ikey ? R.cropSrc(ik, ikey) : null;
  const adj = ik && ikey && R.CROPS["c_" + ik + "_" + R.hashId(ikey)];
  let h = `<div class="edhead"><span class="edkind">${TLABEL[ED.k]}</span><h2>${ED.isNew ? `${TLABEL[ED.k]}を追加` : esc(labelOf(ED.k, ED.draft))}</h2>${ED.k === "babel" && ED.draft["ボス"] ? `<span class="edsub">${esc(bossName(ED.draft["ボス"]))}</span>` : ""}${r && !ED.isNew && fmtTime(r.t) ? `<small class="edupd">最終更新：${esc(shortName(r.by))}（${esc(fmtTime(r.t))}）</small>` : ""}</div><div id="edbanner">${bannerHtml()}</div>`;
  if (ik) {
    if (IMGSLOTS[ED.k] && !ED.isNew && ikey) h += `<div class="seg edimgslot">${IMGSLOTS[ED.k].map(([k2, l], i) => `<button data-imslot="${i}" aria-pressed="${ik === k2}">${l}</button>`).join("")}</div>`;
    h += `<section class="edimgs">${ED.isNew || !ikey ? `<p class="hint" style="margin:0">画像は、保存したあとにここから追加できます。</p>` : `
      <div class="edth">${th ? `<img src="${esc(th)}" alt="">` : `<span class="noimg"></span>`}<small>サムネイル${adj ? "（調整済み）" : ""}</small></div>
      ${full ? `<div class="edfull"><img src="${esc(full)}" alt=""><small>元の画像</small></div>` : ""}
      ${QUP && QUP.id === ik + "|" + ikey ? `<div class="edimgbtns">${progHtml()}</div>` : `<div class="edimgbtns">${ik === "event" ? '<b class="count">テーマイラスト</b>' : ""}${full ? `<button class="btn small" data-a="edcrop">サムネイルの切り抜きを調整</button>` : ""}<label class="btn small filebtn">${full ? "画像を差し替え" : "画像を追加"}<input type="file" accept="image/*" id="edimg" hidden></label>${GH && (th || full) ? (IMGDEL === ik + "|" + ikey ? `<span class="danger-q">この画像を削除しますか？公開サイトからも消えます</span><button class="btn small danger" data-a="edimgdelyes" ${IMGDEL_BUSY ? "disabled" : ""}>${IMGDEL_BUSY ? "削除中…" : "削除する"}</button><button class="btn small" data-a="edimgdelno" ${IMGDEL_BUSY ? "disabled" : ""}>やめる</button>` : `<button class="btn small" data-a="edimgdel">画像を削除</button>`) : ""}
      <p class="hint" style="margin:4px 0 0">${GH ? "画像はサイズを整えて GitHub に保存され、公開サイトには1〜2分で反映されます。" : "画像のアップロードには、オーナーが「画像」タブで GitHub 連携を設定する必要があります。"}</p></div>`}`}</section>`;
  }
  h += formFields(both) + linkInfo();
  h += `<details class="addcolbox"><summary>列を追加する</summary><div class="addcol"><input id="ednewcol" placeholder="新しい列の名前" value="${esc(ED.newCol)}"><button class="btn small" data-ed="addcol">列を追加</button></div></details>`;
  h += `<div class="formfoot">${ED.confirmDel ? `<span class="danger-q">この行を削除しますか？</span><button class="btn small danger" data-ed="delyes">削除する</button><button class="btn small" data-ed="delno">やめる</button>` : (!ED.isNew ? `<button class="edlink danger" data-ed="del">この行を削除</button>` : "")}<span style="flex:1"></span>${ED.dirty && !ED.isNew ? `<button class="btn" data-ed="cancel">変更を取り消す</button>` : ""}<button class="btn primary" id="edsave" data-ed="save" ${ED.dirty || ED.gone ? "" : "disabled"}>${ED.isNew ? "追加して公開" : "保存して公開"}</button></div>`;
  return h;
}
function diffCells(a, b, headers) { return headers.filter(h => String(a[h] || "") !== String(b[h] || "")); }
function mergeRemote(other) {
  // take the other person's value for fields I didn't touch
  const hd = T[ED.k].headers; const both = [];
  hd.forEach(h => {
    const mine = String(ED.draft[h] || ""), base = String(ED.base[h] || ""), theirs = String((other.c || {})[h] || "");
    if (mine === base) ED.draft[h] = theirs;
    else if (theirs !== base && theirs !== mine) both.push(h);
  });
  ED.base = Object.assign({}, other.c); ED.baseRev = other.rev; ED.remote = null;
  ED.dirty = diffCells(ED.draft, ED.base, hd).length > 0;
  return both;
}
function dupKey(k, cells, selfId) {
  const key = keyOfCells(k, cells);
  if (!key.replace(/\|/g, "")) return "empty";
  for (const r of T[k].rows.values()) if (r.id !== selfId && keyOfCells(k, r.c || {}) === key) return labelOf(k, r.c || {});
  return null;
}
function logDoc(o) { return Object.assign({ at: now(), by: meId(), name: meName() }, o); }
/* WAVE情報：[{f:特徴,t:立ち回りのコツ}…] の JSON（配列の長さ＝ウェーブ数） */
function wavesOf(v) { try { const a = JSON.parse(v || "[]"); return Array.isArray(a) ? a.map(x => ({ f: String((x && x.f) || ""), t: String((x && x.t) || "") })) : []; } catch (e) { return []; } }
const wavesStr = ws => ws.length ? JSON.stringify(ws.map(x => ({ f: x.f.trim(), t: x.t.trim() }))) : "";
/* ほかの表を指す欄は ID で保存する（名前で入っていても、見つかれば ID に直す） */
function normRefs(k, D) {
  const has = f => String(D[f] || "").trim() !== "";
  if (k === "chars") { ["持ちスク", "おすすめスクリプト"].forEach(f => { if (has(f)) D[f] = scNames(D[f]).map(scId).join("\n"); }); if (has("キャラ")) D["キャラ"] = knId(String(D["キャラ"]).trim()); }
  if (k === "babel" && has("ボス")) D["ボス"] = bossId(String(D["ボス"]).trim());
  if (k === "events" && has("登場ボス")) D["登場ボス"] = splitList(D["登場ボス"]).map(bossId).join("、");
  if (k === "seals" && has("キャラ名")) D["キャラ名"] = knId(String(D["キャラ名"]).trim());
  if (k === "teams" && has("メンバー")) D["メンバー"] = String(D["メンバー"]).split("\n").map(l => { const a = l.split("|"); if (a[2] && a[2].trim()) a[2] = scId(a[2].trim()); return a.join("|"); }).join("\n");
}
async function saveRow(force) {
  const k = ED.k;
  if (k === "chars") { autofillChar(); if ("おすすめセット" in ED.draft) ED.draft["おすすめセット"] = synStr(synRows(ED.draft["おすすめセット"]).filter(x => x.id && x.id !== "?")); }
  // 自動で付く項目（ID・キャラ名・ひらがな・No など）は、既存の行では元の値のまま保存する
  if (!ED.isNew && !ED.gone) (SCHEMA[k] || []).forEach(g => g.f.forEach(([n, t]) => { if (t === "id" || t === "auto") ED.draft[n] = ED.base[n] == null ? "" : ED.base[n]; }));
  normRefs(k, ED.draft);
  if ("WAVE" in ED.draft) ED.draft["WAVE"] = wavesStr(wavesOf(ED.draft["WAVE"]));
  if (k === "chars" && ED.draft["攻撃速度"]) ED.draft["攻撃速度"] = speedStd(ED.draft["攻撃速度"]);
  if (IDT[k]) {   // ID：空なら（新しい行は今の名前、古い行は前の名前）で付ける。新しい行はほかと重ならないように
    const D = ED.draft; let v = String(D["ID"] || "").trim() || (!ED.isNew && !ED.gone ? String(ED.base[IDT[k]] || "").trim() : "") || String(D[IDT[k]] || "").trim();
    if (v && (ED.isNew || ED.gone || !String(ED.base["ID"] || "").trim())) { const taken = new Set([...T[k].rows.values()].filter(r => r.id !== ED.id).map(r => idOf(k, r.c))); let n = 2; const b0 = v; while (taken.has(v)) v = b0 + "_" + n++; }
    D["ID"] = v;
  }
  const rn = RENAMES[k] || {};   // 編集中に列名が付け替わったときは、新しい列名で保存する
  Object.keys(rn).forEach(o => { if (o in ED.draft && !T[k].headers.includes(o)) { if (!String(ED.draft[rn[o]] || "")) ED.draft[rn[o]] = ED.draft[o]; delete ED.draft[o]; } });
  const extra = Object.keys(ED.draft).filter(h => !T[k].headers.includes(h) && String(ED.draft[h] || "") !== "");
  const hd = T[k].headers.concat(extra);
  const cells = {}; hd.forEach(h => { cells[h] = String(ED.draft[h] == null ? "" : ED.draft[h]); });
  const dup = dupKey(k, cells, ED.id);
  if (k === "teams" && (!keyOfCells("babel", cells).split("|").every(Boolean) || !cells["編成名"].trim())) { toast("バベルの階層（または封印戦）と編成名を入れてください", 4000); return; }
  if (dup === "empty") { toast(k === "chars" ? "キャラとスタイルを選んでください" : `「${KEYCOLS[k].join("」「")}」を入力してください`, 4000); return; }
  if (dup) { toast(k === "chars" ? `このキャラとスタイルの組み合わせ（${cells["ID"]}）はすでに「${dup}」としてあります` : `「${KEYCOLS[k].join("・")}」が「${dup}」と同じです。別の値にしてください`, 6000); return; }
  const creating = ED.isNew || ED.gone;
  const id = creating ? (ED.id && ED.gone ? ED.id : "r" + rid()) : ED.id;
  const ref = F.doc(F.db, "tables", k, "rows", id);
  const rev = rid();
  const btn = document.getElementById("edsave"); if (btn) { btn.disabled = true; btn.textContent = "保存中…"; }
  ED.saving = true;
  try {
    await F.runTransaction(F.db, async tx => {
      const hdrRef = F.doc(F.db, "tables", k);
      const hs = extra.length ? await tx.get(hdrRef) : null;
      const s = await tx.get(ref);
      // 識別子（名前など）を変えたときは、古い識別子を削除済みとして記録する（GitHub の古い data/*.json から「無い行」として出てこないように）
      const pv = s.exists() ? s.data() : null; const oldKey = pv ? keyOfCells(k, pv.c || {}) : ""; const renDk = pv && oldKey !== keyOfCells(k, cells) && oldKey.replace(/\|/g, "") ? { delKeys: { [oldKey]: now() } } : null;
      if (hs) { const cur = hs.exists() ? (hs.data().headers || []) : []; tx.set(hdrRef, Object.assign({ headers: cur.concat(extra.filter(x => !cur.includes(x))), t: now(), by: meId() }, renDk || {}), { merge: true }); }
      else if (renDk) tx.set(hdrRef, renDk, { merge: true });
      if (!creating && !force) {
        if (!s.exists()) throw { code: "gone" };
        const cur = s.data();
        if (cur.rev !== ED.baseRev) throw { code: "conflict", other: Object.assign({ id }, cur) };
      }
      const prev = s.exists() ? s.data() : null;
      const o = prev ? prev.o : Math.max(0, ...[...T[k].rows.values()].map(r => r.o || 0)) + 1;
      tx.set(ref, { c: cells, o, t: now(), by: meId(), rev, ts: F.serverTimestamp() });
      const ch = {};
      if (prev) diffCells(prev.c || {}, cells, hd).forEach(h => { ch[h] = [String((prev.c || {})[h] || ""), cells[h]]; });
      tx.set(F.doc(F.db, "log", rid()), logDoc(prev ? { act: "update", k, rowid: id, label: labelOf(k, cells), ch } : { act: "create", k, rowid: id, label: labelOf(k, cells), row: cells }));
    });
    ED.saving = false;
    ED.id = id; ED.isNew = false; ED.gone = false; ED.base = Object.assign({}, cells); ED.baseRev = rev; ED.dirty = false; ED.conflict = null; ED.remote = null;
    setPresence();
    toast(creating ? "追加しました。公開サイトには数分で反映されます" : "保存しました。公開サイトには数分で反映されます");
    renderForm();
  } catch (e) {
    ED.saving = false;
    if (e && e.code === "conflict") {
      const both = []; const hdr = hd;
      hdr.forEach(h => { const mine = String(ED.draft[h] || ""), base = String(ED.base[h] || ""), th = String((e.other.c || {})[h] || ""); if (mine !== base && th !== base && th !== mine) both.push(h); });
      ED.conflict = { other: e.other, both }; renderForm(); toast("ほかのメンバーの更新と重なりました。内容を確認してください", 5000); return;
    }
    if (e && e.code === "gone") { ED.gone = true; renderForm(); toast("この行はほかのメンバーが削除していました", 5000); return; }
    toast(fbErr(e), 6000);
    if (btn) { btn.disabled = false; btn.textContent = "保存して公開"; }
  }
}
async function deleteRow() {
  const k = ED.k, id = ED.id; const ref = F.doc(F.db, "tables", k, "rows", id);
  try {
    await F.runTransaction(F.db, async tx => {
      const s = await tx.get(ref); if (!s.exists()) return;
      const cur = s.data();
      if (cur.rev !== ED.baseRev) throw { code: "conflict", other: cur };
      tx.delete(ref); tx.set(F.doc(F.db, "tables", k), delMark(k, id, cur.c), { merge: true });
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "delete", k, rowid: id, label: labelOf(k, cur.c || {}), row: cur.c || {}, o: cur.o }));
    });
    toast("削除しました"); ED.dirty = false; if (DLG) DLG.close();
  } catch (e) {
    if (e && e.code === "conflict") { toast("削除する前にほかのメンバーが更新しました。内容を確認してからもう一度削除してください", 6000); loadRow(k, id); renderForm(); return; }
    toast(fbErr(e), 5000);
  }
}
async function addColumn() {
  const k = ED.k; const n = (ED.newCol || "").trim();
  if (!n) return toast("列名を入力してください");
  if (/^__.*__$/.test(n)) return toast("その列名は使えません");
  if (T[k].headers.includes(n)) return toast("同じ名前の列があります");
  try {
    await F.runTransaction(F.db, async tx => {
      const ref = F.doc(F.db, "tables", k); const s = await tx.get(ref);
      const hd = s.exists() ? (s.data().headers || []) : [];
      if (hd.includes(n)) return;
      tx.set(ref, { headers: hd.concat([n]), t: now(), by: meId() }, { merge: true });
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "columns", k, label: `列「${n}」を追加` }));
    });
    ED.newCol = ""; toast(`列「${n}」を追加しました`);
  } catch (e) { toast(fbErr(e), 5000); }
}
async function edAction(a) {
  const k = ED.k;
  if (a === "new") { ED.manual = {}; ED.id = "new"; ED.isNew = true; ED.draft = {}; ED.base = {}; if (k === "babel") ED.draft["バベル種類"] = R.TYPES[0] || ""; if (k === "chars") ED.draft["スタイル"] = "DEFAULT"; ED.baseRev = null; ED.dirty = true; ED.confirmDel = false; ED.conflict = null; ED.remote = null; ED.gone = false; ED.newCol = ""; renderForm(); return; }
  if (a === "close") { if (ED.dirty && !ED.leaveOk) { ED.leaveOk = true; toast("保存していない変更があります。もう一度押すと破棄して閉じます", 3500); return; } if (DLG) DLG.close(); return; }
  if (a === "cancel") { loadRow(k, ED.id); renderForm(); return; }
  if (a === "unlock") { if (!confirm(`${(ED.lock || []).join("、")} さんが編集中です。ロックを解除して編集しますか？\n（同時に保存した場合は、あとから保存した人に確認が出ます）`)) return; ED.lock = null; setPresence(); renderForm(); return; }
  if (a === "del") { ED.confirmDel = true; renderForm(); return; }
  if (a === "delno") { ED.confirmDel = false; renderForm(); return; }
  if (a === "delyes") { deleteRow(); return; }
  if (a === "addcol") { addColumn(); return; }
  if (a === "save") { saveRow(false); return; }
  if (a === "merge") { if (ED.remote) { const both = mergeRemote(ED.remote); if (both.length) toast(`両方が変えた項目はあなたの内容のままです：${both.join("、")}`, 6000); } renderForm(); return; }
  if (a === "mergesave") { const both = mergeRemote(Object.assign({}, ED.conflict.other)); ED.conflict = null; if (both.length) { toast("両方が変えた項目はあなたの内容で保存します", 3000); } saveRow(false); return; }
  if (a === "force") { ED.conflict = null; saveRow(true); return; }
  if (a === "discard") { loadRow(k, ED.id); renderForm(); return; }
}

/* ---- 初期データの取り込み（data/*.json → Firestore） ---- */
let SEEDING = false;
function countStatic(k) { const d = R.LIVE[k]; return d && d.rows ? d.rows.length + "件" : "—"; }
async function seedAll() {
  if (SEEDING) return; SEEDING = true; renderAll();
  try {
    for (const t of TABLES) { if (seeded(t)) continue; const d = await staticJson(`data/${t}.json`); await applyTable(t, d, "replace", "seed"); }
    toast("取り込みが終わりました。ここから編集できます", 5000);
  } catch (e) { toast(fbErr(e), 7000); }
  SEEDING = false; renderAll();
}

/* ================= import / export ================= */
const IO = { k: "chars", text: "", hr: -1, confirm: null, busy: false };
function diffTables(k, cur, inc) {
  inc = renameHeaders(k, inc);
  const map = d => { const m = new Map(); d.rows.forEach(r => { const key = keyOf(k, d.headers, r); if (key.replace(/\|/g, "")) m.set(key, r); }); return m; };
  const A = map(cur), B = map(inc); const added = [], changed = [], removed = [];
  const val = (d, r, h) => { const i = d.headers.indexOf(h); return i >= 0 ? String(r[i] || "").trim() : ""; };
  B.forEach((r, key) => { if (!A.has(key)) added.push(key); else { const a = A.get(key); const diffs = inc.headers.filter(h => val(cur, a, h) !== val(inc, r, h)); if (diffs.length) changed.push([key, diffs]); } });
  A.forEach((r, key) => { if (!B.has(key)) removed.push(key); });
  return { added, changed, removed };
}
function ioParsed() {
  if (!IO.text.trim()) return null; const rows = R.parseDelimited(IO.text); if (!rows.length) return null;
  if (IO.hr < 0 || IO.hr >= rows.length) { let best = 0, bc = -1; rows.slice(0, 6).forEach((r, i) => { const c = r.filter(x => x.trim()).length; if (c > bc) { bc = c; best = i; } }); IO.hr = best; const el = document.getElementById("iohr"); if (el) el.value = best + 1; }
  const hd = rows[IO.hr].map((h, i) => h.trim() || "列" + (i + 1)); const w = Math.max(...rows.map(r => r.length)); while (hd.length < w) hd.push("列" + (hd.length + 1));
  return { headers: hd, rows: rows.slice(IO.hr + 1).map(r => hd.map((_, i) => r[i] || "")) };
}
function curData(k) { return seeded(k) ? derive(k) : { headers: [], rows: [], ids: [] }; }
// write a full table to Firestore rows (merge: keep rows not in inc / replace: delete them)
async function applyTable(k, inc, mode, act) {
  inc = renameHeaders(k, inc);
  const cur = curData(k);
  const hd = mode === "replace" ? inc.headers.slice() : cur.headers.concat(inc.headers.filter(h => !cur.headers.includes(h)));
  if (IDT[k] && !hd.includes("ID")) hd.push("ID");
  const curByKey = new Map(); cur.rows.forEach((r, i) => { const key = keyOf(k, cur.headers, r); if (key.replace(/\|/g, "") && !curByKey.has(key)) curByKey.set(key, { id: cur.ids[i], row: r }); });
  const ops = []; let maxO = Math.max(0, ...[...T[k].rows.values()].map(r => r.o || 0));
  const used = new Set(); let added = 0, changed = 0, removed = 0;
  const cellsFrom = (headers, r, baseCells) => { const c = Object.assign({}, baseCells || {}); headers.forEach((h, i) => { c[h] = String(r[i] == null ? "" : r[i]); }); return c; };
  inc.rows.forEach((r, i) => {
    const key = keyOf(k, inc.headers, r); if (!key.replace(/\|/g, "")) return;
    const hit = curByKey.get(key);
    if (hit && !used.has(hit.id)) {
      used.add(hit.id);
      const old = T[k].rows.get(hit.id);
      const base = mode === "replace" ? {} : (old.c || {});
      const c = cellsFrom(inc.headers, r, base);
      if (IDT[k] && !String(c["ID"] || "").trim() && String((old.c || {})["ID"] || "").trim()) c["ID"] = old.c["ID"];   // 読み込むデータに ID が無くても、今の ID は残す
      if (diffCells(old.c || {}, c, hd).length) { ops.push(["set", hit.id, { c, o: mode === "replace" ? i + 1 : old.o, t: now(), by: meId(), rev: rid() }]); changed++; }
      else if (mode === "replace" && old.o !== i + 1) ops.push(["set", hit.id, Object.assign({}, old, { o: i + 1, id: undefined })]);
    } else {
      ops.push(["set", "r" + rid(), { c: cellsFrom(inc.headers, r), o: mode === "replace" ? i + 1 : ++maxO, t: now(), by: meId(), rev: rid() }]); added++;
    }
  });
  if (mode === "replace") cur.ids.forEach(id => { if (!used.has(id)) { ops.push(["del", id]); removed++; } });
  // commit in chunks
  const hdrRef = F.doc(F.db, "tables", k);
  let b = F.writeBatch(F.db); let n = 0;
  const dels = {}, delKeys = {}; ops.forEach(op => { if (op[0] === "del") { dels[op[1]] = now(); const r = T[k].rows.get(op[1]); const key = r ? keyOfCells(k, r.c || {}) : ""; if (key.replace(/\|/g, "")) delKeys[key] = now(); } });
  b.set(hdrRef, Object.assign({ headers: hd, t: now(), by: meId() }, Object.keys(dels).length ? { dels, delKeys } : {}), { merge: true }); n++;
  for (const op of ops) {
    const ref = F.doc(F.db, "tables", k, "rows", op[1]);
    if (op[0] === "del") b.delete(ref); else { const d = Object.assign({}, op[2]); delete d.id; d.ts = F.serverTimestamp(); b.set(ref, d); }
    if (++n >= 400) { await b.commit(); b = F.writeBatch(F.db); n = 0; }
  }
  b.set(F.doc(F.db, "log", rid()), logDoc({ act: act || "import", k, label: `${TLABEL[k]}：追加${added}・変更${changed}${mode === "replace" ? `・削除${removed}` : ""}` }));
  await b.commit();
  return { added, changed, removed };
}
function renderIO() {
  const k = IO.k; const d = curData(k);
  const ns = TABLES.filter(t => !seeded(t));
  let h = userBar() + statusBar() + `<div class="toolbar"><h2><small>IMPORT / EXPORT</small>読み込み・書き出し</h2>${tableSeg("iok", k)}</div>`;
  if (ns.length) h += `<section class="apanel seed"><h3 class="ph">初期データを登録</h3><p class="hint" style="margin-top:0">GitHub の data/*.json（今の公開データ）を Firestore に取り込みます。最初に1回だけ必要です。未登録：${ns.map(t => TLABEL[t]).join("・")}</p><div class="row2"><button class="btn primary" data-io="seed" ${IO.busy ? "disabled" : ""}>初期データを登録</button></div></section>`;
  h += `<div class="iogrid"><section class="apanel"><h3 class="ph">スプレッドシートから読み込む</h3>
  <p class="hint" style="margin-top:0">シートを見出し行ごと範囲選択してコピーし、ここに貼り付けてください。CSV・TSVファイルも使えます。${k === "chars" ? "キャラは「ID」列で同じキャラを判定します。" : k === "babel" ? "「バベル種類」と「階層」で同じ階層を判定します。" : "「名前」列で同じスクリプトを判定します。"}</p>
  <textarea id="iotext" class="bigta" placeholder="ここに貼り付け">${esc(IO.text)}</textarea>
  <div class="row2"><input type="file" id="iofile" accept=".csv,.tsv,.txt"><label class="inl">見出しの行 <input type="number" id="iohr" min="1" value="${IO.hr >= 0 ? IO.hr + 1 : 1}" style="width:4.5em"></label></div>
  <div id="iopv">${ioPreview()}</div></section>
  <section class="apanel"><h3 class="ph">書き出す</h3>
  <p class="hint" style="margin-top:0">今の${TLABEL[k]}データ（${d.rows.length}件）をタブ区切りでコピーできます。スプレッドシートにそのまま貼り付けられます。</p>
  <div class="row2"><button class="btn primary" data-io="copy">タブ区切りでコピー</button><button class="btn" data-io="csv">CSVで保存</button></div>
  <h3 class="ph" style="margin-top:22px">GitHub 用バックアップ</h3>
  <p class="hint" style="margin-top:0">data/chars.json・scripts.json・babel.json の3ファイルを ZIP で保存します。GitHub の data フォルダに上書きして push しておくと、Firebase が使えないときの予備になります（月1回くらいがおすすめ）。</p>
  <div class="row2"><button class="btn" data-io="ghdata">data/*.json を書き出す</button></div>
  <h3 class="ph" style="margin-top:22px">公開データ</h3>
  <p class="hint" style="margin-top:0">保存すると自動で公開サイトに反映されます。反映されていないときだけ押してください。</p>
  <div class="row2"><button class="btn" data-io="resync">管理画面のデータを全件読み直す</button><span class="count">管理画面はデータをこのブラウザに保存し、開くたびに変わった分だけを読みます（${RESYNC_DAYS}日ごとに全件読み直し）。表示がおかしいときに押してください。</span></div>
  <div class="row2"><button class="btn" data-io="publish">今すぐ公開データを更新</button>${TABLES.map(t => PUB[t] ? `<span class="count">${TLABEL[t]}：${esc(fmtTime(PUB[t].at))}</span>` : "").join("")}</div>
  ${seeded(k) ? `<h3 class="ph" style="margin-top:22px">GitHub のデータを取り込む</h3><p class="hint" style="margin-top:0">GitHub の data/${k}.json を左の読み込み欄に入れて、今のデータとの差分（追加・変更）を表示します。確認してから反映できます。</p>
  <div class="row2"><button class="btn" data-io="loadgh">data/${k}.json を読み込んで差分を見る</button></div>` : ""}</section></div>`;
  AM.innerHTML = h;
  const ta = document.getElementById("iotext"); ta.addEventListener("input", () => { IO.text = ta.value; IO.hr = -1; document.getElementById("iopv").innerHTML = ioPreview(); });
  document.getElementById("iohr").addEventListener("change", e => { IO.hr = Math.max(0, (+e.target.value || 1) - 1); document.getElementById("iopv").innerHTML = ioPreview(); });
  document.getElementById("iofile").addEventListener("change", e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { IO.text = r.result; IO.hr = -1; renderIO(); }; r.readAsText(f); });
}
function ioPreview() {
  const inc = ioParsed(); if (!inc) return "";
  if (!seeded(IO.k)) return `<p class="err">先に「初期データを登録」をしてください。</p>`;
  const need = KEYCOLS[IO.k].filter(n => !inc.headers.includes(n));
  if (need.length) return `<p class="err">「${need.join("」「")}」列が見つかりません。見出しの行が合っているか確認してください。</p>`;
  const cur = curData(IO.k); const df = diffTables(IO.k, cur, inc);
  const li = (arr, f) => arr.slice(0, 12).map(f).join("") + (arr.length > 12 ? `<li class="count">ほか${arr.length - 12}件</li>` : "");
  const newCols = inc.headers.filter(h => !cur.headers.includes(h));
  return `<div class="diff"><div><b class="pos">追加 ${df.added.length}</b><ul>${li(df.added, k => `<li>${esc(k)}</li>`)}</ul></div>
  <div><b class="chg">変更 ${df.changed.length}</b><ul>${li(df.changed, ([k, c]) => `<li>${esc(k)} <span class="count">${esc(c.slice(0, 3).join("・"))}${c.length > 3 ? " ほか" : ""}</span></li>`)}</ul></div>
  <div><b class="neg">今のデータにだけある ${df.removed.length}</b><ul>${li(df.removed, k => `<li>${esc(k)}</li>`)}</ul></div></div>
  ${newCols.length ? `<p class="hint">新しい列：${esc(newCols.join("、"))}</p>` : ""}
  <div class="row2"><button class="btn primary" data-io="merge" ${IO.busy ? "disabled" : ""}>追加・変更を反映（${df.added.length + df.changed.length}件）</button>${IO.confirm === "replace" ? `<span class="danger-q">${df.removed.length}件が消えます。よろしいですか？</span><button class="btn small danger" data-io="replaceyes">丸ごと置き換える</button><button class="btn small" data-io="no">やめる</button>` : `<button class="btn" data-io="replace">貼り付けた内容で丸ごと置き換え（${inc.rows.length}件）</button>`}</div>
  <p class="hint">「追加・変更を反映」は今のデータにだけある行を残します。丸ごと置き換えると、それらの行は消えます。</p>`;
}
function toTSV(d) { const q = v => /[\t\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; return [d.headers, ...d.rows].map(r => r.map(x => q(String(x || ""))).join("\t")).join("\n"); }
function toCSV(d) { const q = v => /[,\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; return "﻿" + [d.headers, ...d.rows].map(r => r.map(x => q(String(x || ""))).join(",")).join("\r\n"); }
function download(name, blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
let JSZIP = null;
function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  if (JSZIP) return JSZIP;
  JSZIP = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"; s.onload = () => res(window.JSZip); s.onerror = () => { JSZIP = null; rej(new Error("jszip")); }; document.head.appendChild(s); });
  return JSZIP;
}
const staticJson = p => fetch(p, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
async function ioAction(a, btn) {
  const k = IO.k;
  if (a === "copy") { const s = toTSV(curData(k)); try { await navigator.clipboard.writeText(s); toast(`${curData(k).rows.length}件をコピーしました`); } catch (e) { IO.text = s; renderIO(); toast("コピーできなかったので、読み込み欄に表示しました", 5000); } return; }
  if (a === "csv") { download(`rxrdb-${k}.csv`, new Blob([toCSV(curData(k))], { type: "text/csv" })); return; }
  if (a === "ghdata") {
    try { const Z = await loadJSZip(); const z = new Z(); TABLES.forEach(t => { const d = curData(t); if (d.headers.length) z.file(`data/${t}.json`, JSON.stringify({ headers: d.headers, rows: d.rows }, null, 1)); });
      z.file("data/news.json", JSON.stringify(NEWSLIST, null, 1));
      if (GUIDEDOC) z.file("data/guide.json", JSON.stringify(GUIDEDOC, null, 1));
      if (TESTLIST) z.file("data/testlist.json", JSON.stringify(TESTLIST, null, 1));
      z.file("data/tiers.json", JSON.stringify({ tiers: TIERPUB, orders: TIERORD, notes: TIERNOTES, crit: TIERCRIT, at: now() }, null, 1));
      download(`rxrdb-data-${R.jstDay()}.zip`, await z.generateAsync({ type: "blob" })); toast("data/*.json を書き出しました"); }
    catch (e) { toast("ZIP を作れませんでした。通信状態を確認してください", 5000); } return;
  }
  if (a === "resync") { clearRowCache(); location.reload(); return; }
  if (a === "publish") { try { for (const t of TABLES) await publish(t, true); toast("公開データを更新しました"); } catch (e) { toast(fbErr(e), 5000); } return; }
  if (a === "no") { IO.confirm = null; renderIO(); return; }
  if (a === "loadgh") { try { const d = await staticJson(`data/${k}.json`); IO.text = toTSV(d); IO.hr = 0; IO.confirm = null; renderIO(); window.scrollTo(0, 0); toast(`data/${k}.json（${d.rows.length}件）を読み込みました。差分を確認してください`, 5000); } catch (e) { toast("data/" + k + ".json を読み込めませんでした"); } return; }
  if (a === "restore" || a === "replace") { IO.confirm = a; if (a === "replace") document.getElementById("iopv").innerHTML = ioPreview(); else renderIO(); return; }
  IO.busy = true; if (btn) { btn.disabled = true; btn.textContent = "保存中…"; }
  try {
    if (a === "seed") {
      for (const t of TABLES) { if (seeded(t)) continue; const d = await staticJson(`data/${t}.json`); await applyTable(t, d, "replace", "seed"); }
      toast("初期データを登録しました。数秒で公開データも作られます", 5000);
    } else if (a === "restoreyes") {
      const d = await staticJson(`data/${k}.json`); const r = await applyTable(k, d, "replace", "restore");
      toast(`置き換えました（追加${r.added}・変更${r.changed}・削除${r.removed}）`, 5000);
    } else if (a === "merge" || a === "replaceyes") {
      const inc = ioParsed(); if (!inc) throw new Error("no data");
      const r = await applyTable(k, inc, a === "merge" ? "merge" : "replace");
      IO.text = ""; IO.hr = -1;
      toast(`${TLABEL[k]}データを保存しました（追加${r.added}・変更${r.changed}${a === "merge" ? "" : `・削除${r.removed}`}）`, 5000);
    }
  } catch (e) { toast(fbErr(e), 6000); }
  IO.busy = false; IO.confirm = null; renderIO();
}

/* ================= images ================= */
const IM = { k: "char", files: [], busy: false, cq: "" };
const IKIND = { char: "キャラ", script: "スクリプト", knight: "騎士（立ち絵）", seal: "封印戦", boss: "ボス", event: "イベント", sword: "魔剣（本体）", fate: "魔剣（運命の立ち絵）", icon: "アイコン", hero: "ヘッダー背景" };
const ICON_ALIAS = { "アタッカー": ["attacker", "attaker", "atk"], "シューター": ["shooter"], "ブレイカー": ["breaker"], "ヒーラー": ["healer"], "トリックスター": ["trickster", "trickstar"], "サポーター": ["supporter", "support"], "ブレイドライン": ["bladeline"], "千紫": ["colors", "senshi"], "Mazlab": ["maze", "mazlab", "mazelab"], "第六起源魔術教会": ["sixth"], "リンドブルム": ["lindwurm", "lindblum"], "オッター貿易": ["otter"], "アクシオンゲート": ["axiongate", "axion"], "ORANGE": ["orange"] };
function targets(k) {
  if (k === "char") return R.CH.map(c => ({ key: c.id, label: c.name, alts: [c.id, c.name, (c.bname || c.base) + (c.style || "")] }));
  // 画像のキーは ID（名前を直しても変わらない）。ファイル名は今の名前とも ID とも照らし合わせる
  const L = (rows, k2, alts) => { const seen = new Set(); return rows.filter(c => idOf(k2, c) && !seen.has(idOf(k2, c)) && seen.add(idOf(k2, c))).map(c => ({ key: idOf(k2, c), label: c[IDT[k2]] || idOf(k2, c), alts: [c[IDT[k2]], idOf(k2, c)].concat(alts(c)).filter(Boolean) })); };
  if (k === "script") return L(rowsOf("scripts"), "scripts", () => []);
  if (k === "knight") return L(rowsOf("people"), "people", c => [c["ふりがな"]]);
  if (k === "seal") return L(rowsOf("seals"), "seals", c => [knName(c["キャラ名"] || "")]);
  if (k === "boss") return L(rowsOf("bosses"), "bosses", c => [c["よみ"]]);
  if (k === "event") return L(rowsOf("events"), "events", () => []);
  if (k === "sword" || k === "fate") return L(rowsOf("swords"), "swords", c => [c["よみ"]]);
  if (k === "icon") return uniq(opts("属性"), opts("ロール"), opts("階級"), opts("騎士団")).map(x => ({ key: x, label: x, alts: [x, ...(ICON_ALIAS[x] || [])] }));
  return [{ key: "main", label: "ヘッダー背景", alts: ["main", "header", "hero"] }];
}
const READ = [["一番", "いちばん"], ["可愛", "かわい"], ["全て", "すべて"], ["出来", "でき"], ["下さい", "ください"], ["貴方", "あなた"], ["僕", "ぼく"], ["私", "わたし"], ["御用心", "ごようじん"], ["ご用心", "ごようじん"], ["綺譚", "奇譚"], ["見て", "みて"]];
const ROMAN = { "iii": "3", "ii": "2", "iv": "4", "vi": "6", "v": "5", "i": "1" };
function norm(s) {
  s = String(s || "").normalize("NFKC").toLowerCase().replace(/\.(png|jpe?g|webp|gif|bmp|avif)$/, "").replace(/defalut|defualt/g, "default");
  for (const [k, v] of READ) s = s.split(k).join(v);
  s = s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  s = s.replace(/(^|[^a-z])(iii|ii|iv|vi|v|i)$/, (m, a, b) => a + ROMAN[b]);
  s = s.replace(/[ーｰ―‐\-–—]/g, "").replace(/[^\p{L}\p{N}]/gu, "");
  return s;
}
function bigrams(s) { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const b = s.slice(i, i + 2); m.set(b, (m.get(b) || 0) + 1); } return m; }
function sim(a, b) {
  if (!a || !b) return 0; if (a === b) return 1;
  const na = (a.match(/\d+$/) || [""])[0], nb = (b.match(/\d+$/) || [""])[0];
  let s; const sa = a.length < b.length ? a : b, lb = a.length < b.length ? b : a;
  if (sa.length >= 4 && lb.includes(sa)) s = 0.75 + 0.2 * sa.length / lb.length;
  else { const A = bigrams(a), B = bigrams(b); let inter = 0; A.forEach((v, k) => { if (B.has(k)) inter += Math.min(v, B.get(k)); }); s = (2 * inter) / Math.max(1, (a.length - 1) + (b.length - 1)); }
  if (na !== nb) s *= (na && nb) ? 0.35 : 0.8;
  return Math.min(s, 0.99);
}
function scoreFile(name, tg) { const n = norm(name); let best = 0; tg.alts.forEach(a => { best = Math.max(best, sim(n, norm(a))); }); return best; }
function hasImage(k, key) { return k === "sword" ? !!R.BASE.SWD[key] : k === "fate" ? !!R.BASE.FATE[key] : k === "char" ? !!R.BASE.IMG[key] : k === "script" ? !!R.BASE.SIMG[key] : k === "boss" ? !!R.BASE.BOSS[key] : k === "seal" ? !!R.BASE.SEAL[key] : k === "knight" ? !!R.BASE.KN[key] : k === "event" ? !!R.BASE.EVT[key] : k === "icon" ? !!R.BASE.ICON[key] : !!R.BASE.HERO; }
function matchAll() {
  const tg = targets(IM.k);
  IM.files.forEach(f => { f.cands = tg.map(t => ({ key: t.key, label: t.label, s: scoreFile(f.name, t) })).sort((a, b) => b.s - a.s).slice(0, 8); });
  const pairs = []; IM.files.forEach((f, fi) => f.cands.forEach(c => pairs.push([c.s, fi, c.key])));
  pairs.sort((a, b) => b[0] - a[0]); const usedT = new Set(), usedF = new Set();
  IM.files.forEach(f => { if (!f.manual) f.key = ""; });
  pairs.forEach(([s, fi, key]) => { const f = IM.files[fi]; if (f.manual || usedF.has(fi) || usedT.has(key) || s < 0.45) return; f.key = key; f.score = s; usedF.add(fi); usedT.add(key); });
  IM.files.forEach(f => { f.on = f.on == null ? !!f.key && f.score >= 0.6 : f.on && !!f.key; });
}
function renderImg() {
  // 画像あり／なしの数には、未実装のキャラ・スクリプトを入れない（画像の割り当て先には出す）
  const unrel = new Set(IM.k === "char" ? rowsOf("chars").filter(c => c["実装"] === "未実装").map(c => c["ID"]) : IM.k === "script" ? rowsOf("scripts").filter(c => c["実装"] === "未実装").map(c => idOf("scripts", c)) : IM.k === "knight" ? rowsOf("people").filter(c => c["立ち絵"] === "なし").map(c => idOf("people", c)) : []);
  const tg = targets(IM.k); const tgc = tg.filter(t => !unrel.has(t.key)); const has = tgc.filter(t => hasImage(IM.k, t.key)); const miss = tgc.filter(t => !hasImage(IM.k, t.key));
  const IKS = { char: "キャラ", script: "スクリプト", knight: "騎士", seal: "封印戦", boss: "ボス", event: "イベント", sword: "魔剣", fate: "運命", icon: "アイコン", hero: "ヘッダー" };
  // 画像（UI 見直し 2026-12）：まとめて入れる（ファイル名から自動で割り当て）と設定だけ。画像のないものは入力状況で見る
  let h = userBar() + `<div class="edlhead"><h2><small>IMAGES</small>画像をまとめて入れる</h2></div><div class="seg imseg">${Object.keys(IKIND).map(k => `<button data-imk="${k}" aria-pressed="${IM.k === k}" title="${esc(IKIND[k])}">${IKS[k]}</button>`).join("")}</div>
  ${tg.length > 1 ? `<div class="imstat"><b>${esc(IKIND[IM.k])}</b><span>画像あり <b>${has.length}</b> / ${tgc.length}</span>${miss.length ? `<button class="edlink2" data-atgo="todo">ないもの ${miss.length}件は入力状況で ›</button>` : `<span class="imok">すべてあり</span>`}</div>` : ""}`;
  let tail = "";
  h += ghPanel() + `<section class="apanel imup">
  <label class="drop imdrop${IM.files.length ? " small" : ""}" id="drop"><input type="file" id="imfiles" accept="image/*" ${IM.k === "hero" ? "" : "multiple"}><span class="imdi">${window.svgI ? svgI("camera") : ""}</span><b>画像を選ぶ${IM.k === "hero" ? "" : "（何枚でも）"}</b><small>${IM.k === "char" ? "ファイル名（キャラID・キャラ名）" : IM.k === "icon" ? "ファイル名（属性・ロール・階級・騎士団。英語も可）" : "ファイル名"}から割り当て先を自動で選びます${GH ? "" : "。GitHub 連携が無いときは ZIP で書き出します"}</small></label>`;
  if (IM.files.length) {
    const cnt = {}; IM.files.forEach(f => { if (f.key) cnt[f.key] = (cnt[f.key] || 0) + 1; });
    const on = IM.files.filter(f => f.on && f.key && f.status !== "done").length;
    h += `<div class="imlist">${IM.files.map((f, i) => {
      const st = f.status === "done" ? `<span class="mb ok">アップロード済み</span>` : !f.key ? `<span class="mb bad">未割り当て</span>` : f.manual ? `<span class="mb ok">手動</span>` : f.score >= 0.97 ? `<span class="mb ok">一致</span>` : f.score >= 0.6 ? `<span class="mb mid">近い ${Math.round(f.score * 100)}%</span>` : `<span class="mb bad">要確認 ${Math.round(f.score * 100)}%</span>`;
      const warn = f.key && cnt[f.key] > 1 ? `<small class="err">同じ割り当て先が複数あります</small>` : f.key && hasImage(IM.k, f.key) ? `<small class="count">今の画像を置き換えます</small>` : "";
      return `<div class="imcard${f.on ? " on" : ""}"><label class="imck"><input type="checkbox" data-imon="${i}" ${f.on ? "checked" : ""} ${!f.key ? "disabled" : ""}><img src="${f.url}" alt=""></label><div class="imb"><div class="imr1"><span class="fname">${esc(f.name)}</span>${st}</div>
      <select data-imkey="${i}"><option value="">（割り当てない）</option><optgroup label="候補">${f.cands.map(c => `<option value="${esc(c.key)}" ${c.key === f.key ? "selected" : ""}>${esc(c.label)}（${Math.round(c.s * 100)}%）</option>`).join("")}</optgroup><optgroup label="すべて">${tg.map(t => `<option value="${esc(t.key)}" ${!f.cands.some(c => c.key === f.key) && t.key === f.key ? "selected" : ""}>${esc(t.label)}${hasImage(IM.k, t.key) ? "" : "　※画像なし"}</option>`).join("")}</optgroup></select>${warn}</div></div>`;
    }).join("")}</div>
    <p class="count imnote">「近い」「要確認」は割り当て先を確かめてからチェックを入れてください。</p>
    <div class="tpnbar imbar"><button class="edlink2 red" data-im="clear">一覧をクリア</button><span style="flex:1"></span>${GH ? `<button class="btn" data-im="zip" ${on && !IM.busy ? "" : "disabled"}>ZIP</button><button class="btn primary" data-im="upload" ${on && !IM.busy ? "" : "disabled"}>${on} 件をアップロード</button>` : `<button class="btn primary" data-im="zip" ${on && !IM.busy ? "" : "disabled"}>${on} 件を ZIP にまとめる</button>`}</div>`;
  }
  h += `</section>`;
  h += tail;
  AM.innerHTML = h;
  const inp = document.getElementById("imfiles"); inp.addEventListener("change", () => addFiles(inp.files));
  const cq = document.getElementById("cropq"); if (cq) R.liveInput(cq, () => { IM.cq = cq.value; const p = cq.selectionStart; renderImg(); const n = document.getElementById("cropq"); n.focus(); n.setSelectionRange(p, p); });
  const dr = document.getElementById("drop");
  dr.addEventListener("dragover", e => { e.preventDefault(); dr.classList.add("over"); }); dr.addEventListener("dragleave", () => dr.classList.remove("over"));
  dr.addEventListener("drop", e => { e.preventDefault(); dr.classList.remove("over"); addFiles(e.dataTransfer.files); });
  AM.querySelectorAll("[data-imkey]").forEach(s => s.addEventListener("change", () => { const f = IM.files[+s.dataset.imkey]; f.key = s.value; f.manual = !!s.value; f.score = 1; f.on = !!s.value; renderImg(); }));
  AM.querySelectorAll("[data-imon]").forEach(c => c.addEventListener("change", () => { IM.files[+c.dataset.imon].on = c.checked; renderImg(); }));
}
function addFiles(list) {
  [...list].filter(f => /^image\//.test(f.type)).forEach(f => IM.files.push({ file: f, name: f.name, url: URL.createObjectURL(f), key: "", score: 0, on: null, manual: false }));
  if (IM.k === "hero" && IM.files.length > 1) IM.files = IM.files.slice(-1);
  matchAll(); renderImg();
}
function loadImg(file) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); }); }
const safeName = s => String(s).replace(/[\\/:*?"<>|#%\s]/g, "_");
// 画像を Web 用に変換 → [{path, blob}] と images.json への書き込み内容を返す
async function processImage(kind, key, file) {
  const im = await loadImg(file); const W = im.naturalWidth, H = im.naturalHeight; const fit = mw => { const s = Math.min(1, mw / W); return [W * s, H * s]; };
  const nm = safeName(key); const files = []; const set = {}; const local = {};
  if (kind === "icon") { const s = Math.min(1, 96 / Math.max(W, H)); const p = `images/icons/${nm}.png`; const b = await R.canvasBlob(im, 0, 0, W, H, W * s, H * s, "image/png"); files.push({ path: p, blob: b }); set.icons = p; local.icons = b; }
  else if (kind === "hero") { const [dw, dh] = fit(1800); const b = await R.canvasBlob(im, 0, 0, W, H, dw, dh, "image/webp", .82); files.push({ path: "images/hero.webp", blob: b }); set.hero = "images/hero.webp"; local.hero = b; }
  else {
    const dir = { char: "images/chars", script: "images/scripts", boss: "images/bosses", event: "images/events", seal: "images/seals", knight: "images/knights", sword: "images/swords", fate: "images/fates" }[kind]; const [dw, dh] = fit({ char: 1200, script: 720, boss: 900, event: 1400, seal: 900, knight: 900, sword: 720, fate: 900 }[kind]);
    const full = await R.canvasBlob(im, 0, 0, W, H, dw, dh, "image/webp", .82);
    let side, sx, sy;
    const cr = R.CROPS["c_" + kind + "_" + R.hashId(key)];   // 切り抜き位置が調整済みなら、それでサムネイルを作る
    if (cr) { side = cr.cs * H; sx = cr.cx * W; sy = cr.cy * H; }
    else if (W > H * 1.2) { side = H * 0.46; sx = W / 2 - side / 2; sy = H * 0.08; } else { side = Math.min(W, H) * 0.9; sx = (W - side) / 2; sy = Math.min(H - side, H * 0.04); }
    const thumb = await R.canvasBlob(im, sx, sy, side, side, 176, 176, "image/webp", .85);
    files.push({ path: `${dir}/${nm}.webp`, blob: full }, { path: `${dir}/thumb/${nm}.webp`, blob: thumb });
    const SEC = IMG_SECS[kind];
    set[SEC[0]] = `${dir}/${nm}.webp`; set[SEC[1]] = `${dir}/thumb/${nm}.webp`; local[SEC[0]] = full; local[SEC[1]] = thumb;
  }
  return { kind, key, name: file.name, files, set, local };
}
// すでに images.json に登録がある画像は、同じファイル名に上書きする（古いファイルを残さない）
function reusePaths(json, items) {
  items.forEach(it => Object.entries(it.set).forEach(([sec, p]) => {
    const old = sec === "hero" ? json.hero : (json[sec] || {})[it.key];
    if (!old || old === p || old.split(".").pop() !== p.split(".").pop() || !/^images\//.test(old)) return;
    it.files.forEach(f => { if (f.path === p) f.path = old; }); it.set[sec] = old;
  }));
}
function applyImagesJson(json, items) {
  items.forEach(it => Object.entries(it.set).forEach(([sec, p]) => { if (sec === "hero") json.hero = p; else { json[sec] = json[sec] || {}; json[sec][it.key] = p; } }));
  return json;
}
// アップロード直後は GitHub Pages の反映（1分ほど）を待たずに、手元の画像で表示する
const MEDIA_MAP = { thumbs: "IMG", banners: "BANNER", icons: "ICON", sthumbs: "SIMG", sfull: "SFULL", bosses: "BOSS", bossfull: "BOSSF", events: "EVT", eventfull: "EVTF", seals: "SEAL", sealfull: "SEALF", knights: "KN", knightfull: "KNF", swords: "SWD", swordfull: "SWDF", fates: "FATE", fatefull: "FATEF" };
function showLocal(items) {
  const MAP = MEDIA_MAP;
  items.forEach(it => Object.entries(it.local).forEach(([sec, b]) => { const u = URL.createObjectURL(b); if (sec === "hero") R.BASE.HERO = u; else R.BASE[MAP[sec]][it.key] = u; }));
  R.applyMedia(); R.rebuild();
}
/* ---- GitHub への直接アップロード（オーナーが secrets/github にトークンを登録） ---- */
// ほかの人（自動の公開データ更新や画像のアップロード）と同時に GitHub を更新したときは、少し待ってから最新の上に作り直す
const GH_TRY = 6, ghWait = a => new Promise(r => setTimeout(r, 800 * (a + 1) + Math.random() * 1500));
async function gh(path, opt) {
  opt = opt || {};
  // 返事が来ないまま止まらないよう、90秒で打ち切る
  // ブラウザが GitHub の返事を最大60秒ためるため、ためずに毎回聞く（古い最新コミットのまま更新して「not a fast forward」で失敗するのを防ぐ）
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 90000); opt = Object.assign({ signal: ac.signal, cache: "no-store" }, opt);
  const r = await fetch("https://api.github.com/repos/" + GH.repo + path, Object.assign({}, opt, { headers: Object.assign({ Authorization: "Bearer " + GH.token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, opt.body ? { "Content-Type": "application/json" } : {}) }));
  clearTimeout(to);
  if (!r.ok) { const e = new Error("GitHub " + r.status); e.status = r.status; try { e.detail = (await r.json()).message; } catch (_) { } throw e; }
  return r.status === 204 ? null : r.json();
}
async function b64(blob) { const u = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0)));
function ghErr(e) {
  if (e && e.status === 401) return "GitHub のトークンが無効か期限切れです。オーナーが「画像」タブで登録し直してください";
  if (e && (e.status === 403 || e.status === 404)) return "GitHub に書き込む権限がありません。トークンの設定で Repository access に RxRDB が入っているか、Permissions の Contents が「Read and write」（Read-only ではなく）になっているか確認してください" + (e.detail ? `（${e.detail}）` : "");
  return "GitHub へのアップロードに失敗しました：" + (e && (e.detail || e.message) || "");
}
async function ghCommit(items, progress) {
  const br = GH.branch || "main";
  let n = 0; const total = items.reduce((a, it) => a + it.files.length, 0);
  for (const it of items) for (const f of it.files) {
    const b = await gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: await b64(f.blob), encoding: "base64" }) });
    f.sha = b.sha; progress && progress(++n, total);
  }
  const msg = `画像を${items.length === 1 ? "更新" : items.length + "件追加・更新"}：${items.slice(0, 5).map(i => i.key).join("、")}${items.length > 5 ? " ほか" : ""}\n\n管理画面から ${meName()}`;
  for (let attempt = 0; attempt < GH_TRY; attempt++) {
    const ref = await gh(`/git/ref/heads/${br}`); const base = ref.object.sha;
    const commit = await gh(`/git/commits/${base}`);
    let json = {}; try { json = JSON.parse(unb64((await gh(`/contents/data/images.json?ref=${base}`)).content)); } catch (e) { if (e.status !== 404) throw e; }
    reusePaths(json, items); applyImagesJson(json, items);
    const tree = []; items.forEach(it => it.files.forEach(f => tree.push({ path: f.path, mode: "100644", type: "blob", sha: f.sha })));
    const t = await gh("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: commit.tree.sha, tree: tree.concat([{ path: "data/images.json", mode: "100644", type: "blob", content: JSON.stringify(json, null, 1) + "\n" }]) }) });
    const c = await gh("/git/commits", { method: "POST", body: JSON.stringify({ message: msg, tree: t.sha, parents: [base] }) });
    try { await gh(`/git/refs/heads/${br}`, { method: "PATCH", body: JSON.stringify({ sha: c.sha, force: false }) }); return c; }
    catch (e) { if (e.status === 422 && attempt < GH_TRY - 1) { await ghWait(attempt); continue; } throw e; }
  }
}
/* ---- 編集画面に出す、アップロード・削除の進み具合 ---- */
let QUP = null; // {id:"kind|key", text, pct}
function progHtml() { return `<div class="edprog" id="edprog"><span class="spin"></span><b id="edprogt">${esc(QUP.text)}</b><span class="bar"><i id="edprogb" style="width:${QUP.pct}%"></i></span><small>数秒〜十数秒かかります（画面を閉じても処理は続きます）</small></div>`; }
function setProg(text, pct) {
  if (!QUP) return; QUP.text = text; QUP.pct = pct;
  const t = document.getElementById("edprogt"), b = document.getElementById("edprogb");
  if (t && b) { t.textContent = text; b.style.width = pct + "%"; } else if (DLG && DLG.open) renderForm();
}
function startProg(kind, key, text, pct) { QUP = { id: kind + "|" + key, text, pct }; if (DLG && DLG.open) renderForm(); }
function endProg() { QUP = null; if (DLG && DLG.open) renderForm(); }
/* ---- 画像の削除: images.json から外し、ほかから使われていないファイルも消す（1コミット） ---- */
const IMG_SECS = { char: ["banners", "thumbs"], script: ["sfull", "sthumbs"], boss: ["bossfull", "bosses"], event: ["eventfull", "events"], seal: ["sealfull", "seals"], knight: ["knightfull", "knights"], sword: ["swordfull", "swords"], fate: ["fatefull", "fates"] };
let IMGDEL = null, IMGDEL_BUSY = false;
async function ghRemove(kind, key) {
  const br = GH.branch || "main"; const secs = IMG_SECS[kind];
  for (let attempt = 0; attempt < GH_TRY; attempt++) {
    const ref = await gh(`/git/ref/heads/${br}`); const base = ref.object.sha;
    const commit = await gh(`/git/commits/${base}`);
    const json = JSON.parse(unb64((await gh(`/contents/data/images.json?ref=${base}`)).content));
    const paths = [];
    secs.forEach(sec => { const m = json[sec]; if (m && m[key] != null) { paths.push(m[key]); delete m[key]; } });
    if (!paths.length) return null;
    const used = new Set(); Object.values(json).forEach(m => { if (typeof m === "string") used.add(m); else if (m && typeof m === "object") Object.values(m).forEach(v => used.add(v)); });
    const tree = [];
    for (const p of new Set(paths)) {
      if (!/^images\//.test(p) || used.has(p)) continue;
      try { await gh(`/contents/${p.split("/").map(encodeURIComponent).join("/")}?ref=${base}`); tree.push({ path: p, mode: "100644", type: "blob", sha: null }); } catch (e) { if (e.status !== 404) throw e; }
    }
    tree.push({ path: "data/images.json", mode: "100644", type: "blob", content: JSON.stringify(json, null, 1) + "\n" });
    const t = await gh("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: commit.tree.sha, tree }) });
    const c = await gh("/git/commits", { method: "POST", body: JSON.stringify({ message: `画像を削除：${key}\n\n管理画面から ${meName()}`, tree: t.sha, parents: [base] }) });
    try { await gh(`/git/refs/heads/${br}`, { method: "PATCH", body: JSON.stringify({ sha: c.sha, force: false }) }); return c; }
    catch (e) { if (e.status === 422 && attempt < GH_TRY - 1) { await ghWait(attempt); continue; } throw e; }
  }
}
async function removeImage(kind, key) {
  if (!GH || !key) return;
  IMGDEL_BUSY = true; IMGDEL = null; startProg(kind, key, "GitHub から画像を削除しています…", 40);
  try {
    const c = await ghRemove(kind, key);
    setProg("削除を記録しています…", 90);
    await F.setDoc(F.doc(F.db, "log", rid()), logDoc({ act: "image", k: kind === "char" ? "chars" : kind === "script" ? "scripts" : "", label: `画像を削除：${key}`, commit: c && c.sha }));
    IMG_SECS[kind].forEach(sec => { const m = R.BASE[MEDIA_MAP[sec]]; if (m) delete m[key]; });
    R.applyMedia(); R.rebuild();
    toast(c ? "画像を削除しました。公開サイトには1〜2分で反映されます" : "この画像はすでに削除されていました", 5000);
  } catch (e) { toast(e && e.status ? ghErr(e) : "画像を削除できませんでした：" + (e && e.message || ""), 7000); }
  IMGDEL = null; IMGDEL_BUSY = false;
  endProg();
}
async function uploadItems(items, btn, label, onProg) {
  const old = btn ? btn.textContent : "";
  const prog = (a, b) => { if (btn) btn.textContent = `${label || "アップロード中"}… ${a}/${b}`; if (onProg) onProg(a, b); };
  const c = await ghCommit(items, prog);
  await F.setDoc(F.doc(F.db, "log", rid()), logDoc({ act: "image", k: items[0].kind === "char" ? "chars" : items[0].kind === "script" ? "scripts" : "", label: `画像：${items.map(i => i.key).join("、").slice(0, 300)}`, commit: c && c.sha }));
  showLocal(items);
  if (btn) btn.textContent = old;
  return c;
}
async function quickUpload(kind, key, file) {
  if (!GH) { toast(S.role === "owner" ? "先に「画像」タブで GitHub 連携を設定してください" : "GitHub 連携がまだ設定されていません。オーナーに設定してもらってください", 5000); return; }
  startProg(kind, key, "画像を変換しています…", 8);
  try {
    const it = await processImage(kind, key, file);
    setProg("GitHub にアップロードしています…", 20);
    await uploadItems([it], null, "", (a, b) => setProg(a < b ? `GitHub にアップロードしています… ${a}/${b}` : "GitHub に保存しています…", a < b ? 20 + Math.round(60 * a / b) : 88));
    toast("画像をアップロードしました。公開サイトには1〜2分で反映されます", 5000);
  }
  catch (e) { toast(e && e.status ? ghErr(e) : "画像を処理できませんでした", 6000); }
  endProg();
}
async function buildImageZip(btn) {
  const todo = IM.files.filter(f => f.on && f.key);
  IM.busy = true; btn.disabled = true; btn.textContent = "変換中…";
  try {
    const Z = await loadJSZip(); const z = new Z();
    const json = await staticJson("data/images.json").catch(() => ({}));
    const items = [];
    for (const f of todo) { items.push(await processImage(IM.k, f.key, f.file)); btn.textContent = `変換中… ${items.length}/${todo.length}`; }
    reusePaths(json, items); items.forEach(it => it.files.forEach(x => z.file(x.path, x.blob)));
    z.file("data/images.json", JSON.stringify(applyImagesJson(json, items), null, 1));
    z.file("README.txt", `RxRDB 画像追加 ${R.jstDay()}\n\nこの ZIP の中身（images/ と data/images.json）を、リポジトリ negiramen1922/RxRDB のルートに上書きしてください。\nGitHub の画面なら「Add file → Upload files」にフォルダごとドラッグして Commit すると公開されます。\n\n${todo.map(f => `${f.name} → ${f.key}`).join("\n")}\n`);
    download(`rxrdb-images-${R.jstDay()}.zip`, await z.generateAsync({ type: "blob" }));
    toast(`${items.length}件の画像を ZIP にまとめました`, 4000);
  } catch (e) { toast("ZIP を作れませんでした：" + (e && e.message || ""), 5000); }
  IM.busy = false; renderImg();
}
async function uploadChecked(btn) {
  const todo = IM.files.filter(f => f.on && f.key && f.status !== "done");
  if (!todo.length || !GH) return;
  IM.busy = true; btn.disabled = true;
  try {
    const items = [];
    for (const f of todo) { btn.textContent = `変換中… ${items.length + 1}/${todo.length}`; items.push(await processImage(IM.k, f.key, f.file)); }
    await uploadItems(items, btn);
    todo.forEach(f => { f.status = "done"; f.on = false; });
    toast(`${items.length}件の画像をアップロードしました。公開サイトには1〜2分で反映されます`, 6000);
  } catch (e) { toast(e && e.status ? ghErr(e) : "画像を処理できませんでした：" + (e && e.message || ""), 7000); }
  IM.busy = false; renderImg();
}
async function saveGhToken() {
  const token = (document.getElementById("ghtoken").value || "").trim();
  const repo = (document.getElementById("ghrepo").value || "").trim() || "negiramen1922/RxRDB";
  if (!token) return toast("トークンを貼り付けてください");
  const prev = GH; GH = { token, repo, branch: "main" };
  try { await gh(""); await gh("/git/ref/heads/main"); }
  catch (e) { GH = prev; toast(e.status === 401 ? "トークンが正しくないようです" : e.status === 404 ? "リポジトリが見つかりません（トークンの対象リポジトリを確認してください）" : ghErr(e), 6000); return; }
  // 読めても書けないトークン（Contents が Read-only）を保存しないよう、小さな blob を作って書き込み権限を確かめる（コミットはしない）
  try { await gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: "rxrdb token check", encoding: "utf-8" }) }); }
  catch (e) { GH = prev; toast(ghErr(e), 9000); return; }
  try { await F.setDoc(F.doc(F.db, "secrets", "github"), { token, repo, branch: "main", at: now(), by: meId() }); toast("GitHub 連携を保存しました"); }
  catch (e) { GH = prev; toast(fbErr(e) + "（Firestore のルールを最新にしてください）", 7000); }
}
async function delGhToken() { try { await F.deleteDoc(F.doc(F.db, "secrets", "github")); toast("GitHub 連携を解除しました"); } catch (e) { toast(fbErr(e)); } }
function ghPanel() {
  if (GH) return (cropUnbaked().length ? `<div class="astatus warn">切り抜き位置を調整したサムネイルのうち <b>${cropUnbaked().length}件</b> が、まだサムネイル画像に反映されていません（公開サイトを開いたときに、少しの間ずれて見えます）。<button class="btn small primary" data-a="cropbake">まとめて反映する</button></div>` : "") + `<div class="astatus ok imghok"><span>GitHub 連携済み（<b>${esc(GH.repo.split("/").pop())}</b>）・公開サイトに1〜2分で出ます</span>${S.role === "owner" ? `<span class="imghl"><button class="edlink2" data-a="ghedit">トークンを変更</button>${IM.ghconfirm ? `<span class="danger-q">解除しますか？</span><button class="btn small danger" data-a="ghdelyes">解除</button><button class="btn small" data-a="ghdelno">やめる</button>` : `<button class="edlink2 red" data-a="ghdel">連携を解除</button>`}</span>` : ""}</div>${S.role === "owner" && IM.ghedit ? ghForm() : ""}`;
  if (S.role !== "owner") return `<div class="astatus warn">オーナーが GitHub 連携を設定すると、ここから画像を直接アップロードできます。今は「ZIP にまとめる」で書き出して GitHub に上げてください。</div>`;
  return `<section class="apanel seed"><h3 class="ph">GitHub 連携（画像の直接アップロード）</h3>${ghForm()}</section>`;
}
function ghForm() {
  return `<ol class="steps"><li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener"><b>トークン作成ページを開く</b></a>（GitHub にログインした状態で）。<br><span class="hint">自分で開く場合は、右上の自分のアイコン → <b>Settings</b> → 左メニュー最下部 <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Fine-grained tokens</b> → <b>Generate new token</b>。リポジトリの Settings ではなく、アカウントの Settings です。</span></li>
  <li>Token name は「RxRDB 画像」など、Expiration は1年（期限が来たらここで登録し直し）</li>
  <li><b>Repository access</b> → <b>Only select repositories</b> → <b>RxRDB</b> を選ぶ</li>
  <li><b>Permissions</b> → Repository permissions → <b>Contents</b> を <b>Read and write</b> にして作成</li>
  <li>表示されたトークン（github_pat_…）を下に貼って保存</li></ol>
  <p class="hint">トークンは Firestore に保存され、メンバー全員がアップロードに使えます（メンバー以外は読めません）。RxRDB 以外のリポジトリには使えないよう、必ず「Only select repositories」で作ってください。</p>
  <div class="addcol"><input id="ghtoken" type="password" placeholder="github_pat_…" autocomplete="off"><input id="ghrepo" value="${esc(GH ? GH.repo : "negiramen1922/RxRDB")}" style="max-width:220px"><button class="btn primary small" data-a="ghsave">確認して保存</button></div>`;
}

/* thumbnail crop editor (saved to public/crops, applied on the public site) */
function autoCrop(W, H) { if (W > H * 1.2) { const cs = .46; return { cs, cx: Math.max(0, .5 - cs * H / W / 2), cy: .08 }; } const s = Math.min(W, H) * .9; return { cs: s / H, cx: (W - s) / 2 / W, cy: Math.min(H - s, H * .04) / H }; }
const CR = { kind: "", key: "", c: null, W: 0, H: 0, drag: null };
async function saveCrop(id, val) {
  await F.runTransaction(F.db, async tx => {
    const ref = F.doc(F.db, "public", "crops"); const s = await tx.get(ref);
    let m = {}; try { m = s.exists() && s.data().json ? JSON.parse(s.data().json) : {}; } catch (e) { }
    if (val) m[id] = val; else delete m[id];
    tx.set(ref, { json: JSON.stringify(m), at: now(), count: Object.keys(m).length });
    tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "crop", k: CR.kind === "char" ? "chars" : "scripts", label: `サムネイル位置：${CR.label}${val ? "" : "（自動に戻す）"}` }));
  });
}
/* 切り抜き位置を GitHub のサムネイル画像に焼き込む（公開サイトが元画像から切り出さなくて済むように）。
   焼き込んだ位置は public/crops の各項目の b（"cx|cy|cs"）に記録。c が null なら自動の位置で作り直す */
const cropDirs = { char: "images/chars", script: "images/scripts", boss: "images/bosses", event: "images/events", seal: "images/seals", knight: "images/knights", sword: "images/swords", fate: "images/fates" };
async function cropThumbItem(kind, key, c) {
  const src = R.cropSrc(kind, key); if (!src || !cropDirs[kind]) return null;
  const im = await new Promise((res, rej) => { const x = new Image(); x.crossOrigin = "anonymous"; x.onload = () => res(x); x.onerror = rej; x.src = src; });
  const W = im.naturalWidth, H = im.naturalHeight; const a = c || autoCrop(W, H);
  const blob = await R.canvasBlob(im, a.cx * W, a.cy * H, a.cs * H, a.cs * H, 176, 176, "image/webp", .85);
  const sec = IMG_SECS[kind][1], path = `${cropDirs[kind]}/thumb/${safeName(key)}.webp`;
  return { kind, key, files: [{ path, blob }], set: { [sec]: path }, local: { [sec]: blob } };
}
const cropUnbaked = () => Object.entries(R.CROPS || {}).filter(([, c]) => c && c.key && c.b !== R.cropPos(c) && R.cropSrc(c.kind, c.key));
async function bakeCrops(list, btn) {
  if (!GH) return;
  const items = [], ids = [];
  for (const [id, c] of list) { try { const it = await cropThumbItem(c.kind, c.key, c); if (it) { items.push(it); ids.push([id, R.cropPos(c)]); } } catch (e) { } if (btn) btn.textContent = `画像を作っています… ${items.length}/${list.length}`; }
  if (!items.length) return 0;
  await uploadItems(items, btn, "GitHub に保存中");
  await F.runTransaction(F.db, async tx => {
    const ref = F.doc(F.db, "public", "crops"); const s = await tx.get(ref);
    let m = {}; try { m = s.exists() && s.data().json ? JSON.parse(s.data().json) : {}; } catch (e) { }
    ids.forEach(([id, pos]) => { if (m[id] && R.cropPos(m[id]) === pos) m[id].b = pos; });   // 途中で位置が変わったものは印を付けない
    tx.set(ref, { json: JSON.stringify(m), at: now(), count: Object.keys(m).length });
  });
  return items.length;
}
function openCrop(kind, key, lbl) {
  const src = R.cropSrc(kind, key); if (!src) { toast("元の画像がないため調整できません"); return; }
  const id = "c_" + kind + "_" + R.hashId(key); const cur = R.CROPS[id];
  const label = lbl || (kind === "char" ? (R.CHMAP[key] ? R.CHMAP[key].name : key) : key);
  Object.assign(CR, { kind, key, id, label, c: null });
  document.getElementById("cropBody").innerHTML = `<h2>${esc(label)}</h2><p class="hint" style="margin:0 0 10px">四角をドラッグして顔の位置に合わせ、スライダーで大きさを変えてください。</p>
  <div class="cropwrap" id="cropWrap"><img id="cropImg" src="${esc(src)}" alt="" draggable="false"><div id="cropBox"></div></div>
  <div class="croprow"><label class="inl" for="cropSize">大きさ</label><input type="range" id="cropSize" min="12" max="100" step="1"><canvas id="cropPrev" width="96" height="96"></canvas></div>
  <div class="foot">${cur ? `<button class="btn" id="cropReset">自動の位置に戻す</button>` : ""}<span style="flex:1"></span><button class="btn" data-close>キャンセル</button><button class="btn primary" id="cropSave">保存</button></div>`;
  const dl = document.getElementById("dlgCrop"); if (!dl.open) dl.showModal();
  const img = document.getElementById("cropImg"), box = document.getElementById("cropBox"), sz = document.getElementById("cropSize");
  const draw = () => { if (!CR.c) return; const s = img.clientWidth / CR.W; box.style.left = CR.c.cx * CR.W * s + "px"; box.style.top = CR.c.cy * CR.H * s + "px"; box.style.width = box.style.height = CR.c.cs * CR.H * s + "px";
    const cv = document.getElementById("cropPrev"); const x = cv.getContext("2d"); x.clearRect(0, 0, 96, 96); const side = CR.c.cs * CR.H; x.drawImage(img, CR.c.cx * CR.W, CR.c.cy * CR.H, side, side, 0, 0, 96, 96); };
  const clamp = () => { const c = CR.c; const maxS = Math.min(1, CR.W / CR.H); c.cs = Math.min(Math.max(c.cs, .08), maxS); c.cx = Math.min(Math.max(c.cx, 0), 1 - c.cs * CR.H / CR.W); c.cy = Math.min(Math.max(c.cy, 0), 1 - c.cs); };
  const init = () => { CR.W = img.naturalWidth; CR.H = img.naturalHeight; CR.c = cur ? { cx: cur.cx, cy: cur.cy, cs: cur.cs } : autoCrop(CR.W, CR.H); clamp(); sz.value = Math.round(CR.c.cs / Math.min(1, CR.W / CR.H) * 100); draw(); };
  if (img.complete && img.naturalWidth) init(); else img.onload = init;
  const toImg = e => { const r = img.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * CR.W, (e.clientY - r.top) / r.height * CR.H]; };
  const wrap = document.getElementById("cropWrap");
  wrap.addEventListener("pointerdown", e => { if (!CR.c) return; e.preventDefault(); const [px, py] = toImg(e); const c = CR.c; const side = c.cs * CR.H;
    const inside = px >= c.cx * CR.W && px <= c.cx * CR.W + side && py >= c.cy * CR.H && py <= c.cy * CR.H + side;
    if (!inside) { c.cx = (px - side / 2) / CR.W; c.cy = (py - side / 2) / CR.H; clamp(); draw(); }
    CR.drag = { px, py, cx: c.cx, cy: c.cy }; wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener("pointermove", e => { if (!CR.drag) return; const [px, py] = toImg(e); CR.c.cx = CR.drag.cx + (px - CR.drag.px) / CR.W; CR.c.cy = CR.drag.cy + (py - CR.drag.py) / CR.H; clamp(); draw(); });
  wrap.addEventListener("pointerup", () => { CR.drag = null; }); wrap.addEventListener("pointercancel", () => { CR.drag = null; });
  sz.addEventListener("input", () => { const c = CR.c; if (!c) return; const midx = c.cx * CR.W + c.cs * CR.H / 2, midy = c.cy * CR.H + c.cs * CR.H / 2; c.cs = sz.value / 100 * Math.min(1, CR.W / CR.H); c.cx = (midx - c.cs * CR.H / 2) / CR.W; c.cy = (midy - c.cs * CR.H / 2) / CR.H; clamp(); draw(); });
  document.getElementById("cropSave").addEventListener("click", async e => { if (!CR.c) return; e.target.disabled = true;
    try { const v = { kind: CR.kind, key: CR.key, cx: +CR.c.cx.toFixed(4), cy: +CR.c.cy.toFixed(4), cs: +CR.c.cs.toFixed(4) }; await saveCrop(CR.id, v); dl.close(); toast(GH ? "サムネイルの位置を保存しました。サムネイル画像も作り直しています…" : "サムネイルの位置を保存しました", 4000);
      if (GH) bakeCrops([[CR.id, v]]).then(n => { if (n) toast("サムネイル画像を GitHub に保存しました（公開サイトには1〜2分で反映）", 4000); }).catch(e => toast(e && e.status ? ghErr(e) : "サムネイル画像を保存できませんでした", 6000)); }
    catch (er) { e.target.disabled = false; toast(fbErr(er)); } });
  const rs = document.getElementById("cropReset"); if (rs) rs.addEventListener("click", async () => { try { const { kind, key } = CR; await saveCrop(CR.id, null); dl.close(); toast("自動の位置に戻しました");
    // 焼き込んだサムネイルを自動の位置で作り直す
    if (GH) { const it = await cropThumbItem(kind, key, null).catch(() => null); if (it) uploadItems([it]).catch(e => toast(e && e.status ? ghErr(e) : "サムネイル画像を保存できませんでした", 6000)); } } catch (er) { toast(fbErr(er)); } });
}

/* ================= change log ================= */
const LG = { k: "", open: null, ask: null };
const ACT = { create: "追加", update: "編集", delete: "削除", import: "読み込み", seed: "初期登録", restore: "置き換え", columns: "列", crop: "サムネイル", revert: "元に戻す", members: "メンバー", guide: "ガイド", image: "画像", news: "お知らせ", tier: "Tier表", options: "選択肢" };
// 変更履歴（UI 見直し 2026-12）：日ごとの見出し、1件1枚のカード（種類の札・表・時刻／名前・だれ・直した項目）。開くと項目ごとに 前→後。元に戻すは確認してから
function renderLog() {
  const list = LOG.filter(l => !LG.k || l.k === LG.k);
  const who = l => (NAMES[l.by] && NAMES[l.by].name) || (l.by ? shortName(l.by) : l.name) || "メンバー";
  const day = t => { if (!t) return ""; const d = new Date(t), n = new Date(); const k = x => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; const y = new Date(n); y.setDate(n.getDate() - 1); return k(d) === k(n) ? "今日" : k(d) === k(y) ? "きのう" : `${d.getMonth() + 1}月${d.getDate()}日（${"日月火水木金土"[d.getDay()]}）`; };
  const hm = t => { const d = new Date(t || 0); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const cut = v => { v = String(v == null ? "" : v); return v.length > 300 ? v.slice(0, 300) + "…" : v; };
  let h = userBar() + `<div class="edlhead"><h2><small>HISTORY</small>変更履歴</h2><span style="flex:1"></span><label class="lgsel"><select id="lgK" aria-label="表">${[["", "すべての表"]].concat(TABLES.map(k => [k, TLABEL[k]])).map(([k, l]) => `<option value="${k}" ${LG.k === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label></div>
  <p class="hint fbhint">新しい順に最大150件。押すと変わった内容と「元に戻す」</p>`;
  let last = "";
  h += `<div class="lglist">${list.map(l => {
    const chs = l.ch ? Object.keys(l.ch) : [];
    const canRevert = !!l.rowid && ((l.act === "update" && chs.length) || l.act === "delete" || l.act === "create");
    const open = LG.open === l.id, d = day(l.at), head = d !== last ? `<p class="lgday">${esc(d)}</p>` : ""; last = d;
    return head + `<div class="lgc${open ? " open" : ""}"><button class="lgh" data-lgopen="${esc(l.id)}"><span class="lgr1"><span class="la a-${esc(l.act)}">${esc(ACT[l.act] || l.act)}</span>${l.k && TLABEL[l.k] ? `<span class="lgk">${esc(TLABEL[l.k])}</span>` : ""}<span style="flex:1"></span><span class="lgt">${hm(l.at)}・${esc(who(l))}</span></span>
      <b class="lgl">${esc(l.label || "")}</b>${chs.length ? `<span class="lgch">${chs.slice(0, 5).map(c => `<i>${esc(c)}</i>`).join("")}${chs.length > 5 ? `<i>ほか${chs.length - 5}</i>` : ""}</span>` : ""}<span class="lggo">${open ? "▲" : "▼"}</span></button>
    ${open ? `<div class="lgb">${chs.map(c => `<div class="lgdf"><p class="lgdn">${esc(c)}</p><div class="lgo"><small>前</small><span>${esc(cut(l.ch[c][0])) || '<em>（空）</em>'}</span></div><div class="lgn"><small>後</small><span>${esc(cut(l.ch[c][1])) || '<em>（空）</em>'}</span></div></div>`).join("")}${l.row && !chs.length ? `<p class="count lgrow">${esc(Object.entries(l.row).filter(([, v]) => v).slice(0, 8).map(([k, v]) => `${k}：${String(v).slice(0, 40)}`).join(" ／ "))}</p>` : ""}
      ${canRevert ? `<div class="lgact"><button class="btn small" data-lgask="${esc(l.id)}">${l.act === "delete" ? "この行を復元する" : l.act === "create" ? "この追加を取り消す" : "この変更を元に戻す"}</button></div>` : ""}</div>` : ""}</div>`;
  }).join("") || '<p class="count">まだ履歴がありません</p>'}</div>`;
  const cf = LG.ask && LOG.find(x => x.id === LG.ask);
  if (cf) h += `<div class="tpnsh tpncf" onclick="if(event.target===this)this.querySelector('[data-lgno]').click()"><div class="tpncfb"><b>${cf.act === "delete" ? "この行を復元しますか？" : cf.act === "create" ? "この追加を取り消しますか？" : "この変更を元に戻しますか？"}</b><p class="count">${esc(cf.label || "")}（${esc(fmtTime(cf.at))}）${cf.act === "create" ? "の行を削除します。" : "。公開サイトにも反映されます。"}</p><div class="tpncfr"><button class="btn" data-lgno="1">やめる</button><button class="btn ${cf.act === "create" ? "danger" : "primary"}" data-lgrevert="${esc(cf.id)}">${cf.act === "delete" ? "復元する" : cf.act === "create" ? "取り消す" : "元に戻す"}</button></div></div></div>`;
  AM.innerHTML = h;
  const sel = document.getElementById("lgK"); if (sel) sel.addEventListener("change", () => { LG.k = sel.value; LG.open = null; renderLog(); });
  AM.querySelectorAll("[data-lgask],[data-lgno]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); LG.ask = b.dataset.lgask || null; renderLog(); }));
}
async function revertLog(id) {
  const l = LOG.find(x => x.id === id); if (!l) return;
  if (!l.rowid) return;
  try {
    await F.runTransaction(F.db, async tx => {
      const r = F.doc(F.db, "tables", l.k, "rows", l.rowid);
      const s = await tx.get(r);
      if (l.act === "delete") {
        if (s.exists()) throw { message: "この行はすでにあります" };
        tx.set(r, { c: l.row, o: l.o || 0, t: now(), by: meId(), rev: rid(), ts: F.serverTimestamp() });
      } else if (l.act === "create") {
        if (!s.exists()) throw { message: "この行はすでにありません" };
        tx.delete(r); tx.set(F.doc(F.db, "tables", l.k), delMark(l.k, l.rowid, s.data().c), { merge: true });
      } else {
        if (!s.exists()) throw { message: "この行は削除されています" };
        const c = Object.assign({}, s.data().c || {}); Object.keys(l.ch).forEach(h => { c[h] = l.ch[h][0]; });
        tx.set(r, Object.assign({}, s.data(), { c, t: now(), by: meId(), rev: rid(), ts: F.serverTimestamp() }));
      }
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "revert", k: l.k, rowid: l.rowid, label: `${l.label}（${fmtTime(l.at)} の${ACT[l.act]}を取り消し）` }));
    });
    toast("元に戻しました");
  } catch (e) { toast(e && e.message && !e.code ? e.message : fbErr(e), 5000); }
}

/* ================= official tier (運営のTier表) ================= */
function applyOfficial(at) {
  const o = JSON.parse(JSON.stringify(TIERPUB));
  const ord = JSON.parse(JSON.stringify(TIERORD)), nts = JSON.parse(JSON.stringify(TIERNOTES)), cr = JSON.parse(JSON.stringify(TIERCRIT));
  TIERPEND.forEach(([fk, id, t, ol, nt, c]) => { if (c != null) { if (Object.keys(c).length) cr[fk] = c; else delete cr[fk]; return; } if (nt != null) { const m = nts[fk] || (nts[fk] = {}); if (nt) m[id] = nt; else delete m[id]; return; } if (ol) { ord[fk] = ol; return; } const P = o[fk] || (o[fk] = {}); if (t) P[id] = t; else delete P[id]; });
  R.setOfficial(o, at, ord, nts, cr);
}
function floorLabel(fk) { const [t, f] = String(fk).split("|"); return t === "全体" ? "キャラクター全体Tier" : t === "封印戦" ? `封印戦 ${(R.sealOf(f) || { floor: f }).floor}` : `${t} DEEP ${f}`; }
const TIERQ = { busy: false, q: [] };
// ol があれば並び順の変更（その階層のキーの配列）
// nt（文字列）があれば、そのキャラ（キー）の運用メモの変更
// cr（オブジェクト）があれば評価基準の文言の変更（fk＝"バベル"などの種類か階層キー。空なら最初の文言に戻す）
function onTierMove(fk, id, tier, prev, ol, nt, cr) {
  const op = cr != null ? [fk, "", "", null, null, cr] : nt != null ? [fk, id, "", null, nt] : ol ? [fk, "", "", ol] : [fk, id, tier]; TIERPEND.push(op);
  TIERQ.q.push({ op, prev });
  flushTier();
}
// 連続で動かしても1回のトランザクションにまとめて送る
async function flushTier() {
  if (TIERQ.busy || !TIERQ.q.length) return;
  TIERQ.busy = true;
  const batch = TIERQ.q.splice(0);
  let wrote = null;
  try {
    await F.runTransaction(F.db, async tx => {
      const ref = F.doc(F.db, "public", "tiers"); const s = await tx.get(ref);
      const prevJson = s.exists() ? s.data().json : null;
      let v = {}; try { v = s.exists() && s.data().json ? JSON.parse(s.data().json) : {}; } catch (e) { }
      const tiers = v.tiers || {}, orders = v.orders || {}, notes = v.notes || {}, crit = v.crit || {};
      batch.forEach(({ op: [fk, id, t, ol, nt, c] }) => { if (c != null) { if (Object.keys(c).length) crit[fk] = c; else delete crit[fk]; return; } if (nt != null) { const m = notes[fk] || (notes[fk] = {}); if (nt) m[id] = nt; else delete m[id]; return; } if (ol) { orders[fk] = ol; return; } const P = tiers[fk] || (tiers[fk] = {}); if (t) P[id] = t; else delete P[id]; if (!Object.keys(P).length) delete tiers[fk]; });
      // 並び順は配置されているキーだけ残す
      Object.keys(orders).forEach(fk => { const P = tiers[fk] || {}; orders[fk] = (orders[fk] || []).filter(k => P[k]); if (!orders[fk].length) delete orders[fk]; });
      // 運用メモも、配置されているキーの分だけ残す
      Object.keys(notes).forEach(fk => { const P = tiers[fk] || {}; Object.keys(notes[fk] || {}).forEach(k => { if (!P[k] || !notes[fk][k]) delete notes[fk][k]; }); if (!Object.keys(notes[fk] || {}).length) delete notes[fk]; });
      const json = JSON.stringify(Object.keys(crit).length ? { tiers, orders, notes, crit, at: now() } : { tiers, orders, notes, at: now() });
      tx.set(ref, { json, at: now(), count: Object.keys(tiers).length });
      wrote = { tiers, orders, notes, crit, json, prevJson };
      const name = k => { const m = /^(.*)~(\d)$/.exec(k); const id = m ? m[1] : k; return (R.CHMAP[id] ? R.CHMAP[id].name : id) + (m ? " ★" + m[2] : ""); };
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "tier", label: (batch.filter(b => b.op[5] != null).map(({ op: [fk] }) => `${/\|/.test(fk) ? floorLabel(fk) : fk + "（基本）"} の評価基準の文言を変更`).concat(batch.filter(b => !b.op[3] && b.op[4] == null && b.op[5] == null).map(({ op: [fk, id, t], prev }) => `${floorLabel(fk)} ${name(id)}：${prev || "未配置"} → ${t || "未配置"}`), batch.filter(b => b.op[4] != null).map(({ op: [fk, id, , , nt] }) => `${floorLabel(fk)} ${name(id)} の運用メモを${nt ? "更新" : "削除"}`)).join(" ／ ") || `${[...new Set(batch.map(b => floorLabel(b.op[0])))].join("・")} の並び順を変更`).slice(0, 600) }));
    });
    // 保存できた内容をすぐ手元に反映（スナップショットが届く前に古い配置へ戻って見えないように）
    if (wrote) { TIERPUB = wrote.tiers; TIERORD = wrote.orders; TIERNOTES = wrote.notes; TIERCRIT = wrote.crit; if (wrote.prevJson != null) TIERSTALE.add(wrote.prevJson); PUBRAW.tiers = wrote.json; scheduleBundle(); }
  } catch (e) {
    toast("Tier表を保存できませんでした：" + fbErr(e), 6000);
  }
  batch.forEach(({ op }) => { const i = TIERPEND.indexOf(op); if (i >= 0) TIERPEND.splice(i, 1); });
  TIERQ.busy = false;
  if (TIERQ.q.length) flushTier(); else { applyOfficial(); if (S.tab === "tier") softRender(); }
}
const TT = { confirm: null };
// Tier表タブ上部の情報：内容が変わったときだけ書き換える（描き直しのチラつき防止）
function setTierInfo() { const ti = document.getElementById("tierinfo"); if (!ti) return; const h = tierInfo(); if (ti._h !== h) { ti.innerHTML = h; ti._h = h; } }
function renderTierTab(soft) {
  if (soft && document.getElementById("admtier")) {
    if (document.querySelector("#admtier .dragging") || (document.activeElement && document.activeElement.id === "poolQ")) return;
    R.renderTier(); setTierInfo(); return;
  }
  document.getElementById("main").innerHTML = "";
  AM.innerHTML = userBar() + `<div id="tierinfo">${tierInfo()}</div><div id="admtier"></div>`;
  R.setTierEdit(true, onTierMove);
  R.setMain(document.getElementById("admtier"), () => { if (S.tab === "tier") { R.renderTier(); setTierInfo(); } });
  R.renderTier();
}
function tierInfo() {
  const f = R.curFloor; const fk = f ? f.key : "";
  const local = R.LOCAL_TIERS; const nLocal = Object.values(local).reduce((a, p) => a + Object.keys(p || {}).length, 0);
  const n = Object.keys(R.OFFICIAL[fk] || {}).length;
  const ctx = R.TIER_CTX;
  const what = ctx === "seal" ? "封印戦" : ctx === "all" ? "全体Tier" : "階層";
  return `<div class="toolbar"><div class="seg"><button data-tierctx="babel" aria-pressed="${ctx === "babel"}">バベル</button><button data-tierctx="seal" aria-pressed="${ctx === "seal"}">封印戦</button><button data-tierctx="all" aria-pressed="${ctx === "all"}">キャラ全体</button></div><span style="flex:1"></span>${ctx === "all" ? "" : `${f ? `<button class="btn small" data-a="tieredit">この${what}のデータを編集</button>` : ""}<button class="btn primary small" data-a="tieradd">＋ ${what}を追加</button>`}</div><div class="astatus ok tierbar"><span>並べるとそのまま公開されます（数分で反映）。キャラを押して下のバーで Tier を選ぶか、ドラッグ。</span>
  <span class="tieracts">${n ? (TT.confirm === fk ? `<span class="danger-q">${esc(floorLabel(fk))}の配置${n}件をすべて外しますか？</span><button class="btn small danger" data-a="tierclearyes">外す</button><button class="btn small" data-a="tierclearno">やめる</button>` : `<button class="btn small" data-a="tierclear">この階層の配置をすべて外す</button>`) : ""}
  ${nLocal ? (TT.confirm === "import" ? `<span class="danger-q">このブラウザの配置${nLocal}件で、同じキャラの公開中の配置を上書きします。</span><button class="btn small primary" data-a="tierimportyes">取り込む</button><button class="btn small" data-a="tierclearno">やめる</button>` : `<button class="btn small" data-a="tierimport">このブラウザに保存していた配置（${nLocal}件）を取り込む</button>`) : ""}</span></div>`;
}
// Tier表タブから、バベルの階層・封印戦のデータを追加／編集する
async function tierAdd() {
  const k = R.TIER_CTX === "seal" ? "seals" : "babel";
  if (!seeded(k)) { await seedAll(); for (let i = 0; i < 30 && !seeded(k); i++) await new Promise(r => setTimeout(r, 100)); if (!seeded(k)) { toast("表の準備ができませんでした。もう一度押してください"); return; } }
  ED.k = k; resetEd(); edAction("new");
  if (k === "babel") { const f = R.curFloor; if (f && !f.seal) { ED.draft["バベル種類"] = f.type; renderForm(); } }
}
function tierEdit() {
  const f = R.curFloor; if (!f) return; const k = f.seal ? "seals" : "babel";
  let id = null;
  T[k].rows.forEach(r => { const c = r.c || {}; if (f.seal ? idOf("seals", c) === f.sid : keyOfCells("babel", c) === f.key) id = r.id; });
  if (!id) { toast("元のデータが見つかりません"); return; }
  openEditor(k, id);
}
function tierBulk(ops) { ops.forEach(([fk, id, t]) => { const P = R.OFFICIAL[fk] || (R.OFFICIAL[fk] = {}); const prev = P[id] || ""; if (prev === t) return; if (t) P[id] = t; else delete P[id]; onTierMove(fk, id, t, prev); }); }

/* ================= news (ユーザー向けお知らせ) ================= */
const NW = { edit: null, confirm: null };
function newsBlank() { return { title: "", body: "", cat: "info", date: R.jstDay(), pin: false, renew: false }; }
function renderNews() {
  const list = R.newsSorted(R.NEWS);
  const gitOnly = n => !NEWSLIST.some(x => x.id === n.id); // GitHub の data/news-git.json から来たもの（直すと管理画面の方で上書き）
  // お知らせ（UI 見直し 2026-12）：一覧は押すと編集のカード、編集は Tips と同じ白い1枚（題名・種類・日付・固定・本文）。保存は下に固定の帯、スマホは「プレビュー」⇔「編集」
  if (NW.edit) {
    const e = NW.edit, wide = matchMedia("(min-width:1000px)").matches;
    const prev = () => `<div class="tpnote tpnprev nwpv" id="nwPrev">${R.newsItemHtml(Object.assign({ at: now() }, e), 0, true)}</div>`;
    let h = userBar() + `<div class="tpntop"><button class="tpnback" data-nw="cancel">‹ お知らせ一覧</button><span style="flex:1"></span>
      <label class="tpnst nwcat-${esc(e.cat)}"><select id="nwCat" data-nwf="cat" aria-label="種類">${Object.entries(R.NCAT).map(([k, l]) => `<option value="${k}" ${e.cat === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
</div>${wide ? "" : edTabs(NW.pv, 'data-nw="pv"')}
    <div class="tpnwrap${wide ? " tpnwide" : ""}">${!wide && NW.pv ? prev() : `<article class="tpnote">
      <textarea id="nwTitle" class="tpnt" data-nwf="title" rows="1" maxlength="100" placeholder="お知らせのタイトル">${esc(e.title)}</textarea>
      <div class="nwopts"><label class="nwchip nwdate">${window.svgI ? svgI("cal") : ""}<input id="nwDate" type="date" data-nwf="date" value="${esc(e.date)}"></label>
        <label class="nwchip"><input type="checkbox" data-nwf="pin" ${e.pin ? "checked" : ""}>一番上に固定</label>
        ${e.id ? `<label class="nwchip"><input type="checkbox" data-nwf="renew" ${e.renew ? "checked" : ""}>もう一度 NEW にする</label>` : ""}</div>
      <textarea id="nwBody" class="tpnb" data-nwf="body" maxlength="5000" placeholder="本文。改行はそのまま出ます。URL は自動でリンクになります。">${esc(e.body)}</textarea>
      ${e.id ? `<div class="tpnmeta"><span class="tpnlinks"><button class="edlink2 red" data-nwdel="${esc(e.id)}">このお知らせを削除</button></span></div>` : ""}
    </article>`}${wide ? `<aside class="tpnside"><div class="tpnsideh">プレビュー</div>${prev()}</aside>` : ""}</div>
    <div class="tpnbar">${!wide && NW.pv ? `<span class="count nwbarh">公開するとすぐ全員に見えます</span>` : pgTools("nwBody", ["b", "ul", "ol", "link"])}<span style="flex:1"></span><button class="btn primary" data-nw="save">${e.id ? "保存して公開" : "公開する"}</button></div>
    ${NW.confirm ? `<div class="tpnsh tpncf" onclick="if(event.target===this)this.querySelector('[data-nw=delno]').click()"><div class="tpncfb"><b>このお知らせを削除しますか？</b><p class="count">公開サイトからもすぐ消えます。</p><div class="tpncfr"><button class="btn" data-nw="delno">やめる</button><button class="btn danger" data-nwdelyes="${esc(NW.confirm)}">削除する</button></div></div></div>` : ""}`;
    AM.innerHTML = h;
    const grow = el => { if (!el) return; el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
    hlWire(document.getElementById("nwBody")); ["nwTitle", "nwBody"].forEach(id => grow(document.getElementById(id)));
    AM.querySelectorAll("[data-nwf]").forEach(el => el.addEventListener(el.tagName === "SELECT" || el.type === "checkbox" || el.type === "date" ? "change" : "input", () => {
      if (el.id === "nwTitle") el.value = el.value.replace(/\n/g, "");
      NW.edit[el.dataset.nwf] = el.type === "checkbox" ? el.checked : el.value;
      if (el.tagName === "TEXTAREA") grow(el);
      if (el.id === "nwCat") el.parentNode.className = "tpnst nwcat-" + el.value;
      const pv = document.getElementById("nwPrev"); if (pv) pv.innerHTML = R.newsItemHtml(Object.assign({ at: now() }, NW.edit), 0, true);
    }));
    pgToolsWire();
    if (NW.jump) { NW.jump = false; const go = () => { const t = document.querySelector(".tpntop"); if (!t) return; let hb = 0; document.querySelectorAll("header,#adminTabs").forEach(x => { const cs = getComputedStyle(x).position; if (cs === "fixed" || cs === "sticky") hb = Math.max(hb, x.getBoundingClientRect().bottom); }); scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - hb - 6)); }; go(); setTimeout(go, 350); }
    return;
  }
  const snip = b => String(b || "").replace(/\s+/g, " ").trim().slice(0, 90);
  AM.innerHTML = userBar() + `<div class="edlhead"><h2><small>NEWS</small>お知らせ</h2><span class="count">${list.length}件</span><span style="flex:1"></span><button class="btn primary edadd" data-nw="new">＋ お知らせを書く</button></div>
  <p class="hint fbhint">公開サイトの「お知らせ」と新着の帯に出ます。押すと編集。</p>
  <div class="nwlist">${list.map(n => `<button class="nwcard" data-nwedit="${esc(n.id)}"><span class="nwc1"><span class="ncat nwcat-${esc(n.cat || "info")}">${esc(R.NCAT[n.cat] || R.NCAT.info)}</span><span class="count">${esc(n.date || "")}</span>${n.pin ? `<span class="nwpin">${window.svgI ? svgI("pin") : ""}固定</span>` : ""}${gitOnly(n) ? `<span class="nwpin">GitHub</span>` : ""}</span><b>${esc(n.title || "（題名なし）")}</b>${n.body ? `<small>${esc(snip(n.body))}</small>` : ""}<i class="nwgo">›</i></button>`).join("") || '<p class="count">まだお知らせはありません。</p>'}</div>`;
}
async function saveNews() {
  const e = NW.edit; const title = (e.title || "").trim();
  if (!title) return toast("タイトルを入力してください");
  const item = { id: e.id || "n" + rid(), title: title.slice(0, 100), body: (e.body || "").slice(0, 5000), cat: e.cat || "info", date: e.date || R.jstDay(), pin: !!e.pin };
  try {
    await F.runTransaction(F.db, async tx => {
      const ref = F.doc(F.db, "public", "news"); const s = await tx.get(ref);
      let list = []; try { list = s.exists() && s.data().json ? JSON.parse(s.data().json) : NEWSLIST.slice(); } catch (er) { }
      const old = list.find(x => x.id === item.id);
      item.at = old && !e.renew ? (old.at || now()) : now();
      list = list.filter(x => x.id !== item.id).concat([item]);
      tx.set(ref, { json: JSON.stringify(list), at: now(), count: list.length });
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "news", label: `${old ? "編集" : "公開"}：${item.title}` }));
    });
    NW.edit = null; toast("お知らせを公開しました"); renderNews();
  } catch (er) { toast(fbErr(er), 5000); }
}
async function delNews(id) {
  try {
    await F.runTransaction(F.db, async tx => {
      const ref = F.doc(F.db, "public", "news"); const s = await tx.get(ref);
      let list = []; try { list = s.exists() && s.data().json ? JSON.parse(s.data().json) : NEWSLIST.slice(); } catch (er) { }
      const old = list.find(x => x.id === id) || (R.NEWSGIT || []).find(x => x.id === id); if (!old) return;
      list = list.filter(x => x.id !== id);
      if ((R.NEWSGIT || []).some(x => x.id === id)) list.push({ id, hide: true }); // GitHub の分は消せないので「消した」印を残す
      tx.set(ref, { json: JSON.stringify(list), at: now(), count: list.length });
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "news", label: `削除：${old.title}` }));
    });
    NW.confirm = null; NW.edit = null; toast("削除しました"); renderNews();
  } catch (er) { toast(fbErr(er), 5000); }
}

/* ================= 入力状況（データがどこまで入っているか） =================
   すべてデータから自動で数える（保存するものは無い）。キャラ・スクリプトは「実装」が「未実装」のものを除く */
const TD = { open: null, bt: null };
const nonEmpty = v => { const s = String(v == null ? "" : v).trim(); return !!s && s !== "—" && s !== "-"; };
function rowsCheck(k, fields, okFn, label) {
  // 未実装のキャラ・スクリプトは数えない
  const rows = [...(T[k] ? T[k].rows.values() : [])].filter(r => String((r.c || {})["実装"] || "").trim() !== "未実装" && (k !== "people" || String((r.c || {})["立ち絵"] || "").trim() !== "なし" || !okFn)).sort((a, b) => a.o - b.o);
  const per = {}; (fields || []).forEach(f => per[f] = 0);
  const missing = [];
  rows.forEach(r => { const c = r.c || {}; let ok = true;
    (fields || []).forEach(f => { if (nonEmpty(c[f])) per[f]++; else ok = false; });
    if (okFn && !okFn(c)) ok = false;
    if (!ok) missing.push({ id: r.id, k, label: label ? label(c) : labelOf(k, c), lack: (fields || []).filter(f => !nonEmpty(c[f])) }); });
  return { done: rows.length - missing.length, total: rows.length, per, missing };
}
// 騎士団ごとの騎士の人数（やること「騎士の登録」の目標）
const KN_PER = 6;
const knOrders = () => uniq(R.ORDERS, opts("騎士団")).filter(Boolean);
const idK = k => c => idOf(k, c);
const imgItem = (t, k, a, b, note) => ({ id: "img_" + t, t, note, r: () => rowsCheck(k, null, c => { const i = k === "chars" ? c["ID"] : idOf(k, c); return b ? a[i] && b[i] : a[i]; }, k === "chars" ? (c => c["キャラ名"] || c["ID"]) : null) });
function statusGroups() {
  const teamKeys = new Set([...T.teams.rows.values()].map(r => keyOfCells("babel", r.c || {})));
  const tierOf = fk => Object.keys(R.OFFICIAL[fk] || {}).length > 0;
  const sealKey = c => "封印戦|" + idOf("seals", c);
  const bk = c => keyOfCells("babel", c);
  const has = (k, f) => !!(T[k] && T[k].headers && T[k].headers.includes(f));
  return [
    { g: "画像", items: [
      imgItem("キャラ（サムネイル・覚醒イラスト）", "chars", R.IMG, R.BANNER, "両方そろったもの"),
      imgItem("スクリプト（サムネイル・イラスト）", "scripts", R.SIMG, R.SFULL, "両方そろったもの"),
      { id: "img_kn", t: "騎士の立ち絵", note: "「立ち絵」を「なし」にした騎士は数えません", r: () => rowsCheck("people", null, c => c["立ち絵"] === "なし" || R.KN[idOf("people", c)] || R.KNF[idOf("people", c)]) },
      imgItem("封印戦のテーマイラスト", "seals", Object.assign({}, R.SEAL, R.SEALF)),
      imgItem("ボス", "bosses", Object.assign({}, R.BOSS, R.BOSSF)),
      imgItem("イベントのテーマイラスト", "events", Object.assign({}, R.EVT, R.EVTF)),
      imgItem("魔剣（本体）", "swords", Object.assign({}, R.SWD, R.SWDF)),
      imgItem("魔剣（運命の立ち絵）", "swords", Object.assign({}, R.FATE, R.FATEF)),
    ] },
    { g: "バベル", matrix: true, items: [
      { id: "b_eff", t: "解析データ（ステージ効果）", r: () => rowsCheck("babel", ["解析データ"]) },
      { id: "b_boss", t: "ボス", r: () => rowsCheck("babel", ["ボス"]) },
      { id: "b_attr", t: "推奨属性", r: () => rowsCheck("babel", ["推奨属性"]) },
      has("babel", "WAVE") && { id: "b_wave", t: "WAVE情報", r: () => rowsCheck("babel", ["WAVE"]) },
      { id: "b_tier", t: "運営Tier表", r: () => rowsCheck("babel", null, c => tierOf(bk(c))) },
      { id: "b_team", t: "クリア編成例", r: () => rowsCheck("babel", null, c => teamKeys.has(bk(c))) },
      { id: "b_tip", t: "攻略のコツ", r: () => rowsCheck("babel", ["攻略のコツ"]) },
      { id: "b_com", t: "コメント", r: () => rowsCheck("babel", ["コメント"]) },
    ].filter(Boolean) },
    { g: "封印戦", items: [
      { id: "s_eff", t: "ステージ効果", r: () => rowsCheck("seals", ["ステージ効果"]) },
      has("seals", "WAVE") && { id: "s_wave", t: "WAVE情報", r: () => rowsCheck("seals", ["WAVE"]) },
      { id: "s_tier", t: "運営Tier表", r: () => rowsCheck("seals", null, c => tierOf(sealKey(c))) },
      { id: "s_team", t: "クリア編成例", r: () => rowsCheck("seals", null, c => teamKeys.has(sealKey(c))) },
    ].filter(Boolean) },
    { g: "キャラ", items: [
      { id: "c_stat", t: "基本ステータス", note: "完凸の HP・攻撃力、防御、攻撃速度、抵抗値", r: () => rowsCheck("chars", ["完凸 HP", "完凸 攻撃力", "物理防御", "特殊防御", "攻撃速度", "抵抗値"]) },
      { id: "c_skill", t: "スキル・BLADE・特性", r: () => rowsCheck("chars", ["覚醒13 スキル効果", "Lv13 BLADE効果", "Lv5 特性効果"]) },
      { id: "c_feat", t: "キャラごとの特徴（強いところ・弱いところ）", note: "キャラ詳細の上の方に出る説明", r: () => rowsCheck("chars", ["強いところ", "弱いところ"]) },
      { id: "c_sc", t: "持ちスク・おすすめスクリプト", note: "どちらか1つでも入っていれば済み", r: () => rowsCheck("chars", null, c => nonEmpty(c["持ちスク"]) || nonEmpty(c["おすすめスクリプト"]), c => c["キャラ名"] || c["ID"]) },
      { id: "c_tier", t: "全体Tierへの配置", r: () => rowsCheck("chars", null, c => Object.keys(R.OFFICIAL["全体|総合"] || {}).some(k => k.split("~")[0] === c["ID"]), c => c["キャラ名"] || c["ID"]) },
    ] },
    { g: "スクリプト", items: [
      { id: "sc_data", t: "データ", note: "Lv200 の HP・攻撃力と、各スキルの効果", r: () => rowsCheck("scripts", ["Lv200 HP", "Lv200 攻撃力", "スキル1効果", "スキル2効果", "スキル3効果"]) },
      { id: "sc_yomi", t: "よみ", note: "ひらがなで（英語・漢字の名前も読みを入れる）", r: () => rowsCheck("scripts", ["よみ"]) },
    ] },
    { g: "騎士・魔剣", items: [
      { id: "kreg", t: "騎士の登録", note: `騎士団ごとに${KN_PER}人が目安`, multi: () => knOrders().map(o => { const n = rowsOf("people").filter(c => String(c["騎士団"] || "").trim() === o).length; return { sub: o, done: Math.min(n, KN_PER), total: KN_PER }; }) },
      { id: "sw_data", t: "魔剣の効果・入手方法", r: () => rowsCheck("swords", ["メイン効果", "サブ効果", "入手方法"]) },
    ] },
  ];
}
function todoProgress(it) {
  if (it.multi) { const ps = it.multi(); const tot = ps.reduce((a, p) => a + p.total, 0), dn = ps.reduce((a, p) => a + p.done, 0); return { pct: tot ? Math.round(dn / tot * 100) : 0, done: dn, total: tot, label: tot ? `${dn} / ${tot}` : "対象なし", parts: ps }; }
  const r = it.r(); return { pct: r.total ? Math.round(r.done / r.total * 100) : 0, done: r.done, total: r.total, label: r.total ? `${r.done} / ${r.total}` : "未登録", r };
}
function todoBar(pct) { return `<span class="tdbar"><i style="width:${pct}%;background:${pct >= 100 ? "var(--good)" : pct >= 50 ? "var(--accent)" : "#e0a400"}"></i></span>`; }
const pctOf = (d, t) => t ? Math.round(d / t * 100) : 0;
// バベルの階層ごとの入力表（どの階層で何が入っていないか）
function babelMatrix() {
  const teamKeys = new Set([...T.teams.rows.values()].map(r => keyOfCells("babel", r.c || {})));
  const cols = [["解析データ", c => nonEmpty(c["解析データ"])], ["ボス", c => nonEmpty(c["ボス"])], ["推奨属性", c => nonEmpty(c["推奨属性"])]]
    .concat(T.babel.headers && T.babel.headers.includes("WAVE") ? [["WAVE", c => nonEmpty(c["WAVE"])]] : [])
    .concat([["Tier表", c => Object.keys(R.OFFICIAL[keyOfCells("babel", c)] || {}).length > 0], ["編成例", c => teamKeys.has(keyOfCells("babel", c))], ["コツ", c => nonEmpty(c["攻略のコツ"])], ["コメント", c => nonEmpty(c["コメント"])]]);
  const rows = [...T.babel.rows.values()].sort((a, b) => a.o - b.o);
  const types = uniq(rows.map(r => String((r.c || {})["バベル種類"] || "").trim()));
  return types.map(ty => { const rs = rows.filter(r => String((r.c || {})["バベル種類"] || "").trim() === ty);
    const cell = rs.map(r => cols.map(([, f]) => f(r.c || {})));
    const dn = cell.reduce((a, x) => a + x.filter(Boolean).length, 0), tot = rs.length * cols.length; const open = TD.bt === ty;
    return `<details class="bmx" ${open ? "open" : ""} data-tdbt="${esc(ty)}"><summary><span class="tdt"><b>${esc(ty || "（種類なし）")}</b></span><span class="tdnum"><b>${pctOf(dn, tot)}%</b><small>${rs.length}階層</small></span>${todoBar(pctOf(dn, tot))}</summary>
      ${open ? `<div class="bmxl">${rs.map((r, i) => [r, i]).reverse().map(([r, i]) => { const v = cell[i]; const n = v.filter(Boolean).length; const fl = String((r.c || {})["階層"] || ""); const lack = cols.filter((x, j) => !v[j]).map(([nm]) => nm);
        return `<button class="bmxf${n === cols.length ? " full" : ""}" data-tdgo="babel|${esc(r.id)}"><b>${/^\d+$/.test(fl) ? "DEEP " + esc(fl) : esc(fl)}</b><span class="bmxc">${lack.length ? lack.map(x => `<i>${esc(x)}</i>`).join("") : `<em>すべて入力済み</em>`}</span><small>${pctOf(n, cols.length)}%</small></button>`; }).join("")}</div>` : ""}</details>`; }).join("");
}
function renderTodo() {
  const groups = statusGroups().map(g => Object.assign({}, g, { ps: g.items.map(it => ({ it, p: todoProgress(it) })) }));
  const gsum = g => { const d = g.ps.reduce((a, x) => a + x.p.done, 0), t = g.ps.reduce((a, x) => a + x.p.total, 0); return { d, t, pct: pctOf(d, t) }; };
  const row = ({ it, p }) => { const open = TD.open === it.id; let det = "";
    if (open) {
      if (p.parts) det = p.parts.map(x => `<div class="tdsub"><b>${esc(x.sub)}</b>${todoBar(pctOf(x.done, x.total))}<span class="count">${x.done} / ${x.total}</span></div>`).join("");
      else if (p.r) { const r = p.r;
        det = (Object.keys(r.per).length > 1 ? `<div class="tdfields">${Object.entries(r.per).map(([f, n]) => `<span>${esc(f)} <b>${n}</b>/${r.total}</span>`).join("")}</div>` : "") +
          (r.missing.length ? `<p class="count" style="margin:6px 0 4px">まだのもの（押すと編集画面が開きます）</p><div class="tdmiss">${r.missing.slice(0, 120).map(mm => `<button class="tag" data-tdgo="${mm.k}|${esc(mm.id)}" title="${esc((mm.lack || []).join("・"))}">${esc(mm.label)}</button>`).join("")}${r.missing.length > 120 ? `<span class="count">ほか ${r.missing.length - 120}件</span>` : ""}</div>` : `<p class="count">すべて入っています</p>`); }
    }
    return `<div class="tdrow${p.total && p.pct >= 100 ? " done" : ""}${open ? " open" : ""}"><button class="tdhead" data-tdopen="${esc(it.id)}"><span class="tdchk">${p.total && p.pct >= 100 ? "✔" : ""}</span><span class="tdt"><b>${esc(it.t)}</b></span><span class="tdnum"><b>${p.total ? p.pct + "%" : "—"}</b><small>${p.label}</small></span>${todoBar(p.pct)}</button>${open && it.note ? `<p class="tdnote">${esc(it.note)}</p>` : ""}${det}</div>`; };
  AM.innerHTML = userBar() + `<div class="edlhead"><h2><small>STATUS</small>入力状況</h2></div><p class="hint fbhint">データから自動で数えています（未実装は除く）。項目を押すとまだのもの一覧</p>
  <div class="tdsum">${groups.map((g, i) => { const sm = gsum(g); return `<button class="tdst${sm.t && sm.pct >= 100 ? " done" : ""}" type="button" onclick="document.getElementById('tdg${i}').scrollIntoView({behavior:'smooth',block:'start'})"><small>${esc(g.g)}</small><b>${sm.t ? sm.pct + "%" : "—"}</b>${todoBar(sm.pct)}</button>`; }).join("")}</div>
  ${groups.map((g, i) => { const sm = gsum(g); return `<h3 class="fgh tdgh" id="tdg${i}">${esc(g.g)} <small class="count">${sm.pct}%（${sm.d} / ${sm.t}）</small></h3><div class="tdlist">${g.ps.map(row).join("")}</div>${g.matrix ? `<h4 class="tdsubh">バベルの種類ごと（押すと階層の一覧。赤＝まだの項目）</h4><div class="tdlist">${babelMatrix()}</div>` : ""}`; }).join("")}`;
}
function todoAction(ds) {
  if (ds.tdopen) { TD.open = TD.open === ds.tdopen ? null : ds.tdopen; renderTodo(); return; }
  if (ds.tdgo) { const [k, id] = ds.tdgo.split("|"); S.tab = "edit"; ED.k = k; ED.listK = k; renderAll(); openEditor(k, id); return; }
}
document.addEventListener("click", e => { const d = e.target.closest("details.bmx > summary"); if (!d) return; e.preventDefault(); const ty = d.parentElement.dataset.tdbt; TD.bt = TD.bt === ty ? null : ty; if (S.tab === "todo") renderTodo(); });

/* ================= Tips（運営の記事） =================
   記事は tables/tips/rows/{id}（title・body・tags・status・by＝書いた人の uid・eb＝最後に直した人・at・t・pubAt）。メンバーだけが読み書き。
   status：edit＝編集中／draft＝下書き／review＝確認待ち／pub＝公開中。公開中のものだけ public/tips（{list:[{id,title,body,tags,at,t}]}。書いた人は入れない）に出す。
   このタブを開いたときだけ読む。画像は GitHub の images/tips/ に置く（Firebase には置かない） */
const TP = { list: null, id: null, d: null, dirty: false, busy: false, f: "all", confirmDel: false, up: "", emb: null };   // emb＝wiki内の情報を選ぶパネル {t,q,inline,pos}
const TIPST = [["edit", "編集中"], ["draft", "下書き"], ["review", "確認待ち"], ["pub", "公開中"]];
const tipStName = s => (TIPST.find(x => x[0] === s) || TIPST[0])[1];
function tipsListen() { if (LAZY.tips || !S.on) return; LAZY.tips = true; S.on(F.collection(F.db, "tables", "tips", "rows"), qs => { TP.list = qs.docs.map(d => Object.assign({ id: d.id }, d.data())); if (S.tab === "tips" && !TP.d) renderTipsTab(); else if (S.tab === "tips" && TP.d) tipMetaRefresh(); }); }
const tipTagsOf = (tagStr, body) => [...new Set(R.tagsIn(tagStr).concat(R.tagsIn(body)))].slice(0, 20);
function renderTipsTab() {
  tipsListen();
  if (TP.list === null) { AM.innerHTML = userBar() + `<div class="empty"><h2>読み込み中…</h2></div>`; return; }
  if (TP.d) { renderTipEditor(); return; }
  const cnt = s => TP.list.filter(x => s === "all" || (x.status || "edit") === s).length;
  const L = TP.list.filter(x => TP.f === "all" || (x.status || "edit") === TP.f).sort((a, b) => (b.t || 0) - (a.t || 0));
  AM.innerHTML = userBar() + `<div class="edlhead"><h2><small>TIPS</small>Tips</h2><span style="flex:1"></span><button class="btn primary edadd" data-tpnew="1">＋ 新しい記事</button></div>
  <p class="hint fbhint">公開中の記事だけ公開サイトに出ます（数分で反映）。書いた人は運営だけが見られます。</p>
  <div class="seg tpseg"><button data-tpf="all" aria-pressed="${TP.f === "all"}">すべて ${cnt("all")}</button>${TIPST.map(([k, l]) => `<button data-tpf="${k}" aria-pressed="${TP.f === k}">${l} ${cnt(k)}</button>`).join("")}</div>
  <div class="tplist">${L.map(x => `<button class="tprow" data-tpopen="${esc(x.id)}"><span class="tpst st-${esc(x.status || "edit")}">${tipStName(x.status)}</span><span class="tpt"><b>${esc(x.title || "（題名なし）")}</b><small>${(x.tags || []).map(g => "#" + esc(g)).join(" ")}</small></span><span class="tpw"><small>書いた人 ${esc(shortName(x.by))}${x.eb && x.eb !== x.by ? `・最後に直した人 ${esc(shortName(x.eb))}` : ""}</small><small>${fmtTime(x.t)} 更新</small></span></button>`).join("") || `<div class="empty"><h2>記事はまだありません</h2></div>`}</div>`;
}
function tipMetaRefresh() { const el = document.getElementById("tpmeta"); if (el) el.innerHTML = tipMetaHtml(); }
function tipMetaHtml() { const o = TP.id && TP.list.find(x => x.id === TP.id); if (!o) return "新しい記事（まだ保存していません）"; return `書いた人 <b>${esc(shortName(o.by))}</b>${o.eb && o.eb !== o.by ? `・最後に直した人 ${esc(shortName(o.eb))}` : ""}・作成 ${fmtTime(o.at)}・更新 ${fmtTime(o.t)}${o.pubAt ? `・公開 ${fmtTime(o.pubAt)}` : ""}`; }
const TPTOOLS = [["h2", "見出し"], ["h3", "小見出し"], ["b", "太字"], ["emb", "wiki内の情報"], ["link", "リンク"], ["img", "画像"], ["ul", "箇条書き"], ["ol", "番号"], ["q", "引用"], ["hr", "区切り線"], ["tag", "#タグ"]];
// Tips の編集（UI 見直し 2026-12・note 風）：白い1枚に大きな題名・タグ・本文（枠なしで伸びる）。書式は下に固定の帯（＋入れる・見出し・太字・画像・保存）、ほかは「＋」で下から出る一覧。スマホは「書く／プレビュー」の切り替え、PC は右にプレビュー
const TPI = { plus: '<path d="M12 5v14M5 12h14"/>', h2: '<path d="M5 5v14M14 5v14M5 12h9"/><path d="M17.5 12.5c.5-1 1.4-1.5 2.3-1.3.9.2 1.4 1 1.2 1.9-.2.9-3.5 3.4-3.5 4.9h3.6"/>', h3: '<path d="M6 7v10M13 7v10M6 12h7"/><path d="M16.5 10.5h4l-2 2.5c1.3 0 2.2.8 2.2 2s-1 2-2.2 2c-.9 0-1.6-.4-2-1"/>', b: '<path d="M7 4.5h6a3.5 3.5 0 0 1 0 7H7zM7 11.5h7a4 4 0 0 1 0 8H7z"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', img: '<rect x="3.5" y="5" width="17" height="14" rx="1"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5.5-5 4 3.5 2.5-2 4 3.5"/>', emb: '<rect x="3.5" y="4.5" width="17" height="15" rx="1"/><rect x="6.5" y="7.5" width="5" height="5"/><path d="M14 8.5h4M14 11.5h4M6.5 15.5h11"/>', ul: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17.5" r="1"/>', ol: '<path d="M10 6.5h10M10 12h10M10 17.5h10"/><path d="M4 5l1.5-1v5M3.5 14c.3-.7 1-1 1.6-.9.7.1 1 .7.8 1.3-.2.7-2.4 2-2.4 3h2.8"/>', q: '<path d="M5 5v14"/><path d="M9 8h10M9 12h10M9 16h7"/>', hr: '<path d="M3 12h18"/><path d="M8 6h8M8 18h8" opacity=".35"/>', tag: '<path d="M9 4 7 20M17 4l-2 16M4 9h16M3.5 15h16"/>' };
const tpIco = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${TPI[k] || ""}</svg>`;
function renderTipEditor() {
  const d = TP.d, wide = matchMedia("(min-width:1000px)").matches;
  const prev = () => `<article class="tpnote tpnprev"><h1 class="tpnpt">${esc(d.title) || '<span class="count">（題名なし）</span>'}</h1>${tipTagsOf(d.tags, d.body).length ? `<p class="tpnptags">${tipTagsOf(d.tags, d.body).map(g => "#" + esc(g)).join(" ")}</p>` : ""}<div class="tipbody" id="tpPrev">${R.mdHtml(d.body) || '<p class="count">本文がまだありません</p>'}</div></article>`;
  AM.innerHTML = userBar() + `<div class="tpntop"><button class="tpnback" data-tpback="1">‹ Tips 一覧</button><span style="flex:1"></span>
    <label class="tpnst st-${esc(d.status)}"><select id="tpSt" aria-label="状態">${TIPST.map(([k, l]) => `<option value="${k}" ${d.status === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
</div>${wide ? "" : edTabs(TP.pv, `data-tppv="${TP.pv ? 0 : 1}"`)}
  <div class="tpnwrap${wide ? " tpnwide" : ""}">
    ${!wide && TP.pv ? prev() : `<article class="tpnote">
      <textarea id="tpTitle" class="tpnt" rows="1" maxlength="80" placeholder="記事タイトル">${esc(d.title)}</textarea>
      <input id="tpTags" class="tpntags" maxlength="200" value="${esc(d.tags)}" placeholder="#タグを追加（空白で区切る）">
      <textarea id="tpBody" class="tpnb" placeholder="ここに本文を書きます。&#10;下の「＋」から 見出し・画像・キャラや階層のカード などを入れられます。">${esc(d.body)}</textarea>
      ${TP.up ? `<p class="count tpnup">${esc(TP.up)}</p>` : ""}
      <div class="tpnmeta"><span class="count" id="tpmeta">${tipMetaHtml()}</span>
        <span class="tpnlinks">${TP.id ? `<a class="edlink2" href="./?tip=${encodeURIComponent(TP.id)}" target="_blank" rel="noopener">公開サイトで見る</a><button class="edlink2 red" data-tpdel="1">この記事を削除</button>` : ""}</span></div>
    </article>`}
    ${wide ? `<aside class="tpnside"><div class="tpnsideh">プレビュー</div>${prev()}</aside>` : ""}
  </div>
  <input type="file" id="tpFile" accept="image/*" hidden>
  <div class="tpnbar">${!wide && TP.pv ? "" : `<button class="tpnb1 tpnplus" data-tpins="1" type="button">${tpIco("plus")}<small>入れる</small></button>${[["h2", "見出し"], ["b", "太字"], ["img", "画像"], ["emb", "wiki情報"]].map(([k, l]) => `<button class="tpnb1" data-tptool="${k}" type="button">${tpIco(k)}<small>${l}</small></button>`).join("")}`}<span style="flex:1"></span><button class="btn primary" data-tpsave="1" ${TP.busy ? "disabled" : ""}>${TP.busy ? "保存中…" : "保存"}</button></div>
  ${TP.ins ? `<div class="tpnsh" onclick="if(event.target===this)this.querySelector('.tpnx').click()"><div class="tpnshb"><div class="tpnshh"><b>入れる</b><button class="tpnx" data-tpinsx="1" aria-label="閉じる" type="button">✕</button></div><div class="tpngrid">${TPTOOLS.map(([k, l]) => `<button data-tptool="${k}" type="button">${tpIco(k)}<span>${l}</span></button>`).join("")}</div></div></div>` : ""}
  ${TP.emb ? `<div class="tpnsh" onclick="if(event.target===this)this.querySelector('.tpnx').click()"><div class="tpnshb tpnshemb">${tipEmbPanel()}</div></div>` : ""}
  ${TP.confirmDel ? `<div class="tpnsh tpncf" onclick="if(event.target===this)this.querySelector('[data-tpdelno]').click()"><div class="tpncfb"><b>この記事を削除しますか？</b><p class="count">元に戻せません。公開中なら公開サイトからも消えます。</p><div class="tpncfr"><button class="btn" data-tpdelno="1">やめる</button><button class="btn danger" data-tpdelyes="1">削除する</button></div></div></div>` : ""}`;
  const ta = document.getElementById("tpBody"), tt = document.getElementById("tpTitle");
  const grow = el => { if (!el) return; el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
  const touch = () => { TP.dirty = true; };
  const pvUp = () => { const pv = document.getElementById("tpPrev"); if (pv) pv.innerHTML = R.mdHtml(TP.d.body) || '<p class="count">本文がまだありません</p>'; const t = document.querySelector(".tpnside .tpnpt"); if (t) t.textContent = TP.d.title || "（題名なし）"; };
  if (ta) { hlWire(ta); grow(ta); ta.addEventListener("input", () => { TP.d.body = ta.value; touch(); grow(ta); clearTimeout(ta._t); ta._t = setTimeout(pvUp, 200); }); }
  if (tt) { grow(tt); tt.addEventListener("input", () => { tt.value = tt.value.replace(/\n/g, ""); TP.d.title = tt.value; touch(); grow(tt); pvUp(); }); }
  const tg = document.getElementById("tpTags"); if (tg) tg.addEventListener("input", e => { TP.d.tags = e.target.value; touch(); });
  document.getElementById("tpSt").addEventListener("change", e => { TP.d.status = e.target.value; e.target.parentNode.className = "tpnst st-" + e.target.value; touch(); });
  document.getElementById("tpFile").addEventListener("change", e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) tipUpload(f); });
  const eq = document.getElementById("tpEmbQ"); if (eq) { eq.addEventListener("input", () => { TP.emb.q = eq.value; const l = document.getElementById("tpEmbL"); if (l) l.innerHTML = tipEmbList(); }); }
  if (TP.jump) { TP.jump = false; const go = () => { const t = document.querySelector(".tpntop"); if (!t) return; let hb = 0; document.querySelectorAll("header,#adminTabs").forEach(h => { const r = h.getBoundingClientRect(); if (getComputedStyle(h).position === "fixed" || getComputedStyle(h).position === "sticky") hb = Math.max(hb, r.bottom); }); scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - hb - 6)); }; go(); setTimeout(go, 350); }   // 開いたら題名の上まで送る（スマホは上のヘッダーが細くなって書く所が広くなる）
  if (TP.caret != null && ta) { const c = TP.caret; TP.caret = null; ta.focus({ preventScroll: true }); ta.setSelectionRange(c, c); }
}
// wiki内の情報（キャラ・スクリプト・階層など）を選んで [[種類:ID]] を入れるパネル
function tipEmbList() { const L = R.embCands(TP.emb.t, TP.emb.q); return L.slice(0, 80).map(x => `<button class="tpembc" data-tpembv="${esc(x.v)}" type="button">${x.img ? `<img src="${esc(x.img)}" alt="">` : `<span class="noth">${esc([...x.label][0] || "")}</span>`}<span><b>${esc(x.label)}</b><small>${esc(x.sub || "")}</small></span></button>`).join("") + (L.length > 80 ? `<p class="count">ほか ${L.length - 80}件（ことばで絞り込んでください）</p>` : "") || `<p class="count">見つかりません</p>`; }
function tipEmbPanel() { const e = TP.emb; return `<div class="tpemb"><div class="tpembh"><b>wiki内の情報を入れる</b><span style="flex:1"></span><button class="tpnx" data-tpembx="1" aria-label="閉じる" type="button">✕</button></div>
  <div class="seg tpembt">${Object.entries(R.EMBT).map(([k, l]) => `<button data-tpembt="${k}" aria-pressed="${e.t === k}" type="button">${l}</button>`).join("")}</div>
  <div class="tpembq"><input id="tpEmbQ" value="${esc(e.q)}" placeholder="名前でさがす"><label class="count"><input type="checkbox" id="tpEmbIn" ${e.inline ? "checked" : ""}> 文の中に小さく入れる（チェックなし＝カード）</label></div>
  <div class="tpembl" id="tpEmbL">${tipEmbList()}</div></div>`; }
function tipEmbPick(v) { const e = TP.emb; const inl = document.getElementById("tpEmbIn"); e.inline = !!(inl && inl.checked);
  const body = TP.d.body, pos = Math.min(e.pos == null ? body.length : e.pos, body.length), code = `[[${e.t}:${v}]]`;
  const ins = e.inline ? code : `${pos && body[pos - 1] !== "\n" ? "\n" : ""}${code}\n`;
  TP.d.body = body.slice(0, pos) + ins + body.slice(pos); TP.dirty = true; e.pos = pos + ins.length; TP.emb = null; TP.caret = pos + ins.length; renderTipEditor(); }
// 文章の選んでいる所に書式を入れる（Tips・文章エディタで共通）。書式だけの道具（emb・img は呼ぶ側）
function edTool(ta, k) {
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, sel = v.slice(a, b);
  const put = (txt, ca, cb) => { ta.setRangeText(txt, a, b, "end"); if (ca != null) ta.setSelectionRange(a + ca, a + cb); ta.focus(); ta.dispatchEvent(new Event("input")); };
  const lines = pre => { const s0 = v.lastIndexOf("\n", a - 1) + 1; const e0 = b > a && v[b - 1] === "\n" ? b - 1 : (v.indexOf("\n", b) < 0 ? v.length : v.indexOf("\n", b)); const seg = v.slice(s0, e0).split("\n").map((l, i) => (typeof pre === "function" ? pre(i) : pre) + l.replace(/^(#{1,3}\s+|[-・]\s?|\d+[.．]\s+|>\s?)/, "")).join("\n"); ta.setRangeText(seg, s0, e0, "end"); ta.focus(); ta.dispatchEvent(new Event("input")); };
  if (k === "h2") lines("## "); else if (k === "h3") lines("### "); else if (k === "ul") lines("・"); else if (k === "ol") lines(i => `${i + 1}. `); else if (k === "q") lines("> ");
  else if (k === "b") put(`**${sel || "太字"}**`, 2, 2 + (sel || "太字").length);
  else if (k === "hr") put(`${a && v[a - 1] !== "\n" ? "\n" : ""}\n---\n\n`);
  else if (k === "tag") put(`${a && !/\s/.test(v[a - 1] || "") ? " " : ""}#${sel}`, sel ? null : 1, sel ? null : 1);
  else if (k === "link") { const u = prompt("リンク先の URL（サイト内のページは、そのページの URL を貼ってください）", "https://"); if (!u || u === "https://") return; let h = u.trim(); if (h.startsWith(location.origin + location.pathname)) h = "./" + h.slice((location.origin + location.pathname).length); put(`[${sel || "リンク"}](${h})`, 1, 1 + (sel || "リンク").length); }
}
// 本文の選んでいる所に書式を入れる
function tipTool(k) {
  if (TP.ins) { TP.ins = false; renderTipEditor(); }
  const ta = document.getElementById("tpBody"); if (!ta) return;
  if (k === "emb") { TP.emb = TP.emb ? null : { t: "char", q: "", inline: false, pos: TP.sel != null ? TP.sel : ta.selectionStart }; renderTipEditor(); return; }
  if (k === "img") { if (!GH) { toast("画像を入れるには GitHub 連携が必要です（オーナーが「画像」タブで登録）", 6000); return; } document.getElementById("tpFile").click(); return; }
  edTool(ta, k);
}
/* ===== 文章エディタ（UI 見直し 2026-12）：運営が書く文章の欄（攻略のコツ・コメント・WAVE・強いところ／弱いところ・編成例のコメント・運用メモ）を
   Tips と同じ白い1枚で書く。下から出る全画面（showModal なので編集画面の上にも出る）。書式は **太字**・「・」箇条書き・「1. 」番号・リンク・wiki内の情報（公開サイトは txtHtml） ===== */
const pgTools = (ta, ks) => ks.map(k => `<button class="tpnb1" data-pgtool="${k}" data-pgta="${ta}" type="button">${tpIco(k)}<small>${(TXTOOLS.find(x => x[0] === k) || [])[1] || k}</small></button>`).join("");
const pgToolsWire = () => AM.querySelectorAll("[data-pgtool]").forEach(b => { b.addEventListener("mousedown", e => e.preventDefault()); b.addEventListener("click", () => { const ta = document.getElementById(b.dataset.pgta); if (ta) edTool(ta, b.dataset.pgtool); }); });
/* 書いている間も書式が見えるように：textarea の後ろに同じ文字の「写し」を置き、**太字**・箇条書きの印・番号・リンク・wiki情報に色を付ける
   （文字の幅を変えないよう、太字は太さではなく影で見せる）。Enter で箇条書き・番号を続け、印だけの行で Enter なら箇条書きを終える */
function hlHtml(t) {
  return String(t || "").split("\n").map(l => { let h = esc(l);
    if (/^\s*#{1,3}\s/.test(l)) return `<span class="hh">${h}</span>`;
    h = h.replace(/^(\s*)(・|-\s|•\s?|\d+[.．)）]\s)/, '$1<span class="hm">$2</span>').replace(/^(\s*)(&gt;\s?)/, '$1<span class="hm">$2</span>');
    h = h.replace(/\*\*(.+?)\*\*/g, '<span class="hk">**</span><span class="hb">$1</span><span class="hk">**</span>');
    h = h.replace(/\[\[[^\]]+\]\]/g, m => `<span class="he">${m}</span>`).replace(/!?\[[^\]]*\]\([^)\s]+\)/g, m => `<span class="hl">${m}</span>`).replace(/(^|\s)(#[^\s#]+)/g, '$1<span class="hl">$2</span>');
    return h; }).join("\n") + "\n ";
}
function hlWire(ta, cnt) {
  if (!ta || ta.dataset.hl) return; ta.dataset.hl = "1";
  const w = document.createElement("div"); w.className = "hlw"; ta.parentNode.insertBefore(w, ta);
  const m = document.createElement("div"); m.className = "hlm " + ta.className; m.setAttribute("aria-hidden", "true"); w.appendChild(m); w.appendChild(ta); ta.classList.add("hlin");
  const up = () => { m.innerHTML = hlHtml(ta.value); if (cnt) { const c = document.getElementById(cnt); if (c) c.textContent = `${ta.value.length} / ${ta.maxLength > 0 ? ta.maxLength : "—"}`; } };
  ta.addEventListener("input", up); up();
  ta.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.isComposing || e.keyCode === 229 || e.shiftKey || ta.selectionStart !== ta.selectionEnd) return;
    const v = ta.value, a = ta.selectionStart, s0 = v.lastIndexOf("\n", a - 1) + 1, line = v.slice(s0, a);
    const mm = /^(\s*)(・|-\s|•\s?|(\d+)([.．)）])\s)(.*)$/.exec(line); if (!mm) return;
    e.preventDefault();
    if (!mm[5].trim()) { ta.setRangeText("", s0, a, "end"); }
    else { const nx = mm[3] ? `${+mm[3] + 1}${mm[4]} ` : mm[2]; ta.setRangeText("\n" + mm[1] + nx, a, a, "end"); }
    ta.dispatchEvent(new Event("input"));
  });
}
// 編集とプレビューのタブ（文章エディタと同じ形）。押していない方にだけ切り替えの印を付ける
const edTabs = (pv, attr) => `<div class="txmode pgtabs"><button type="button" aria-pressed="${!pv}" ${pv ? attr : ""}>編集</button><button type="button" aria-pressed="${pv}" ${pv ? "" : attr}>プレビュー</button></div>`;
const TXTOOLS = [["b", "太字"], ["ul", "箇条書き"], ["ol", "番号"], ["link", "リンク"], ["emb", "wiki情報"]];
const RICHCOLS = { babel: ["攻略のコツ", "コメント"], seals: ["攻略のコツ", "コメント"], teams: ["コメント"], chars: ["強いところ", "弱いところ"] };
const isRich = (k, n) => (RICHCOLS[k] || []).includes(n);
let TXD = null; const TX = { o: null, v: "", pv: false, emb: null, caret: null };
// 編集画面の中の欄：書いた内容を公開サイトと同じ見た目で出し、押すと文章エディタ
function txFieldHtml(key, v, ph) { return `<div role="button" tabindex="0" class="txf${v ? "" : " empty"}" data-txopen="${esc(key)}"><div class="txfb txt">${v ? R.txtHtml(v) : esc(ph || "まだ書いていません")}</div><span class="txfp">${window.svgI ? svgI("pen") : ""}編集</span></div>`; }
function txOpen(o) {
  if (!TXD) { TXD = document.createElement("dialog"); TXD.id = "dlgTx"; document.body.appendChild(TXD);
    TXD.addEventListener("click", txClick); TXD.addEventListener("cancel", e => { e.preventDefault(); txClose(false); }); }
  TX.o = o; TX.v = o.value || ""; TX.pv = false; TX.emb = null; TX.caret = null; txRender(); if (!TXD.open) TXD.showModal();
  setTimeout(() => { const ta = document.getElementById("txBody"); if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 60);
}
function txClose(done) { if (done && TX.o && TX.o.done) TX.o.done(TX.v); TX.o = null; TX.emb = null; if (TXD && TXD.open) TXD.close(); }
function txRender() {
  const o = TX.o; if (!o) return;
  const prev = `<div class="tpnote tpnprev txprev"><div class="txt">${R.txtHtml(TX.v) || '<p class="count">まだ何も書いていません</p>'}</div></div>`;
  TXD.innerHTML = `<div class="txtop"><div class="txh">${o.sub ? `<small>${esc(o.sub)}</small>` : ""}<b>${esc(o.label)}</b></div><button class="dlgx txx" data-txx="1" aria-label="閉じる" type="button">✕</button></div>
  <div class="txmode"><button data-txpv="0" aria-pressed="${!TX.pv}" type="button">編集</button><button data-txpv="1" aria-pressed="${TX.pv}" type="button">プレビュー</button></div>
  <div class="txscroll">${TX.pv ? prev : `<article class="tpnote txpaper"><textarea id="txBody" class="tpnb" maxlength="${o.max || 5000}" placeholder="${esc(o.ph || "ここに書きます")}">${esc(TX.v)}</textarea></article>`}
  ${TX.pv ? "" : `<p class="txhow"><span>**太字**・「・」箇条書き・「1. 」番号・空行で段落</span><span id="txCnt"></span></p>`}</div>
  <div class="tpnbar txbar">${TX.pv ? "" : TXTOOLS.map(([k, l]) => `<button class="tpnb1" data-txtool="${k}" type="button">${tpIco(k)}<small>${l}</small></button>`).join("")}<span style="flex:1"></span><button class="btn primary" data-txdone="1" type="button">完了</button></div>
  ${TX.emb ? `<div class="tpnsh" onclick="if(event.target===this)this.querySelector('[data-txembx]').click()"><div class="tpnshb tpnshemb">${txEmbPanel()}</div></div>` : ""}`;
  const ta = document.getElementById("txBody");
  if (ta) { hlWire(ta, "txCnt"); const grow = () => { ta.style.height = "auto"; ta.style.height = Math.max(ta.scrollHeight, 160) + "px"; }; grow(); ta.addEventListener("input", () => { TX.v = ta.value; grow(); });
    if (TX.caret != null) { const c = TX.caret; TX.caret = null; ta.focus({ preventScroll: true }); ta.setSelectionRange(c, c); } }
  const eq = document.getElementById("txEmbQ"); if (eq) eq.addEventListener("input", () => { TX.emb.q = eq.value; const l = document.getElementById("txEmbL"); if (l) l.innerHTML = txEmbList(); });
}
function txEmbList() { const L = R.embCands(TX.emb.t, TX.emb.q); return L.slice(0, 80).map(x => `<button class="tpembc" data-txembv="${esc(x.v)}" type="button">${x.img ? `<img src="${esc(x.img)}" alt="">` : `<span class="noth">${esc([...x.label][0] || "")}</span>`}<span><b>${esc(x.label)}</b><small>${esc(x.sub || "")}</small></span></button>`).join("") + (L.length > 80 ? `<p class="count">ほか ${L.length - 80}件（ことばで絞り込んでください）</p>` : "") || `<p class="count">見つかりません</p>`; }
function txEmbPanel() { const e = TX.emb; return `<div class="tpemb"><div class="tpembh"><b>wiki内の情報を入れる</b><span style="flex:1"></span><button class="tpnx" data-txembx="1" aria-label="閉じる" type="button">✕</button></div>
  <div class="seg tpembt">${Object.entries(R.EMBT).filter(([k]) => k !== "tip").map(([k, l]) => `<button data-txembt="${k}" aria-pressed="${e.t === k}" type="button">${l}</button>`).join("")}</div>
  <div class="tpembq"><input id="txEmbQ" value="${esc(e.q)}" placeholder="名前でさがす"><label class="count"><input type="checkbox" id="txEmbIn" ${e.inline ? "checked" : ""}> 文の中に小さく入れる（チェックなし＝カード）</label></div>
  <div class="tpembl" id="txEmbL">${txEmbList()}</div></div>`; }
function txClick(e) {
  if (e.target === TXD) return;
  const b = e.target.closest("[data-txx],[data-txdone],[data-txpv],[data-txtool],[data-txembx],[data-txembt],[data-txembv]"); if (!b) return; const ds = b.dataset;
  if (ds.txx) { txClose(false); return; }
  if (ds.txdone) { txClose(true); return; }
  if (ds.txpv) { const pv = ds.txpv === "1"; if (pv !== TX.pv) { TX.pv = pv; txRender(); } return; }
  if (ds.txembx) { TX.emb = null; txRender(); return; }
  if (ds.txembt) { const inl = document.getElementById("txEmbIn"); TX.emb.inline = !!(inl && inl.checked); TX.emb.t = ds.txembt; txRender(); return; }
  if (ds.txembv) { const inl = document.getElementById("txEmbIn"); const em = TX.emb, inline = !!(inl && inl.checked), body = TX.v, pos = Math.min(em.pos == null ? body.length : em.pos, body.length), code = `[[${em.t}:${ds.txembv}]]`;
    const ins = inline ? code : `${pos && body[pos - 1] !== "\n" ? "\n" : ""}${code}\n`; TX.v = body.slice(0, pos) + ins + body.slice(pos); TX.emb = null; TX.caret = pos + ins.length; txRender(); return; }
  if (ds.txtool) { const ta = document.getElementById("txBody"); if (!ta) return;
    if (ds.txtool === "emb") { TX.emb = { t: "char", q: "", inline: false, pos: ta.selectionStart }; txRender(); return; }
    edTool(ta, ds.txtool); }
}
window.RXTX = { open: txOpen };
// 画像を Web 用（横 1280px まで・webp）にして GitHub の images/tips/ に置き、本文に入れる
async function tipUpload(file) {
  const ta = document.getElementById("tpBody"); const pos = ta ? ta.selectionStart : 0;
  try {
    TP.up = "画像をアップロード中…"; renderTipEditor();
    const bm = await createImageBitmap(file); const sc = Math.min(1, 1280 / bm.width); const cv = document.createElement("canvas"); cv.width = Math.round(bm.width * sc); cv.height = Math.round(bm.height * sc); cv.getContext("2d").drawImage(bm, 0, 0, cv.width, cv.height);
    const blob = await new Promise(r => cv.toBlob(r, "image/webp", .86)); if (!blob) throw new Error("画像を変換できませんでした");
    const path = `images/tips/${TP.id || "new"}_${rid().slice(0, 8)}.webp`;
    await gh(`/contents/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "PUT", body: JSON.stringify({ message: `Tips の画像を追加：${TP.d.title || "（題名なし）"}\n\n管理画面から ${meName()}`, content: await b64(blob), branch: GH.branch || "main" }) });
    R.TIPIMG[path] = URL.createObjectURL(blob);
    const v = TP.d.body, ins = `${pos && v[pos - 1] !== "\n" ? "\n" : ""}![](${path})\n`;
    TP.d.body = v.slice(0, pos) + ins + v.slice(pos); TP.dirty = true; TP.up = ""; TP.caret = pos + ins.length; renderTipEditor(); toast("画像を入れました（公開サイトには数分で出ます）。説明を [] の中に書けます");
  } catch (e) { TP.up = ""; renderTipEditor(); toast("画像をアップロードできませんでした：" + (e && e.status ? ghErr(e) : (e && e.message) || e), 7000); }
}
// 公開中の記事を public/tips に出し直す
async function tipsPublish(list) {
  const pubs = list.filter(x => x.status === "pub" && x.title).sort((a, b) => (b.t || 0) - (a.t || 0)).map(x => ({ id: x.id, title: x.title, body: x.body || "", tags: x.tags || [], at: x.pubAt || x.at || 0, t: x.t || 0 }));
  const json = JSON.stringify({ list: pubs });
  if (json.length > 900000) { toast("Tips の公開データが大きすぎます", 6000); return; }
  await F.setDoc(F.doc(F.db, "public", "tips"), { json, at: now(), count: pubs.length });
  PUBRAW.tips = json; scheduleBundle();
}
async function tipSave() {
  const d = TP.d; if (!d.title.trim()) { toast("タイトルを入れてください"); return; }
  TP.busy = true; renderTipEditor();
  try {
    const isNew = !TP.id, id = TP.id || "t" + rid().slice(0, 10); const old = TP.list.find(x => x.id === id) || {};
    const t = now();
    const doc = { title: d.title.trim().slice(0, 80), body: d.body.slice(0, 60000), tags: tipTagsOf(d.tags, d.body), status: d.status, by: old.by || meId(), eb: meId(), at: old.at || t, t, pubAt: old.pubAt || (d.status === "pub" ? t : 0), ts: F.serverTimestamp() };
    await F.setDoc(F.doc(F.db, "tables", "tips", "rows", id), doc);
    const list = TP.list.filter(x => x.id !== id).concat([Object.assign({ id }, doc)]);
    if (d.status === "pub" || old.status === "pub") await tipsPublish(list);
    await F.setDoc(F.doc(F.db, "log", rid()), logDoc({ act: isNew ? "create" : "update", k: "tips", label: `Tips「${doc.title}」を${isNew ? "作成" : "保存"}（${tipStName(doc.status)}）` }));
    TP.id = id; TP.dirty = false; TP.d.tags = doc.tags.map(g => "#" + g).join(" "); toast(d.status === "pub" ? "保存しました。公開サイトには数分で反映されます" : "保存しました");
  } catch (e) { toast(fbErr(e), 6000); }
  TP.busy = false; renderTipEditor();
}
async function tipsAction(ds) {
  if (ds.tpf) { TP.f = ds.tpf; renderTipsTab(); return; }
  if (ds.tpnew) { TP.id = null; TP.d = { title: "", body: "", tags: "", status: "edit" }; TP.dirty = false; TP.confirmDel = false; TP.emb = null; TP.ins = false; TP.pv = false; TP.jump = true; renderTipsTab(); return; }
  if (ds.tpopen) { const o = TP.list.find(x => x.id === ds.tpopen); if (!o) return; TP.id = o.id; TP.d = { title: o.title || "", body: o.body || "", tags: (o.tags || []).map(g => "#" + g).join(" "), status: o.status || "edit" }; TP.dirty = false; TP.confirmDel = false; TP.emb = null; TP.ins = false; TP.pv = false; TP.jump = true; renderTipsTab(); return; }
  if (ds.tpback) { if (TP.dirty && !confirm("保存していない変更があります。一覧に戻りますか？")) return; TP.d = null; TP.id = null; TP.dirty = false; renderTipsTab(); return; }
  if (ds.tptool) { tipTool(ds.tptool); return; }
  if (ds.tpins) { const ta = document.getElementById("tpBody"); TP.sel = ta ? ta.selectionStart : null; TP.ins = true; renderTipEditor(); if (TP.sel != null) { const t2 = document.getElementById("tpBody"); if (t2) t2.setSelectionRange(TP.sel, TP.sel); } return; }
  if (ds.tpinsx) { TP.ins = false; renderTipEditor(); return; }
  if (ds.tppv !== undefined) { TP.pv = ds.tppv === "1"; TP.ins = false; TP.jump = true; renderTipEditor(); return; }
  if (ds.tpembt) { const inl = document.getElementById("tpEmbIn"); TP.emb.t = ds.tpembt; TP.emb.q = ""; TP.emb.inline = !!(inl && inl.checked); renderTipEditor(); return; }
  if (ds.tpembx) { TP.emb = null; renderTipEditor(); return; }
  if (ds.tpembv !== undefined) { tipEmbPick(ds.tpembv); return; }
  if (ds.tpsave) { tipSave(); return; }
  if (ds.tpdel) { TP.confirmDel = true; renderTipEditor(); return; }
  if (ds.tpdelno) { TP.confirmDel = false; renderTipEditor(); return; }
  if (ds.tpdelyes) { const id = TP.id, o = TP.list.find(x => x.id === id) || {};
    try { await F.deleteDoc(F.doc(F.db, "tables", "tips", "rows", id)); if (o.status === "pub") await tipsPublish(TP.list.filter(x => x.id !== id)); await F.setDoc(F.doc(F.db, "log", rid()), logDoc({ act: "delete", k: "tips", label: `Tips「${o.title || ""}」を削除` })); toast("削除しました"); TP.d = null; TP.id = null; TP.dirty = false; TP.confirmDel = false; renderTipsTab(); } catch (e) { toast(fbErr(e), 6000); } return; }
}

/* ================= guide / Q&A（使い方ガイドとよくある質問） ================= */
let GUIDEDOC = null, GUIDEAT = 0;   // public/guide の中身（なければ null → data/guide.json を下書きに使う）
const GD = { k: "guide", draft: null, baseAt: 0, dirty: false, busy: false, confirm: null, ed: null, pv: false, jump: false };
async function gdLoad() {
  if (GD.draft) return;
  let v = GUIDEDOC; if (!v) { try { v = await staticJson("data/guide.json"); } catch (e) { v = null; } }
  GD.draft = JSON.parse(JSON.stringify({ guide: (v && v.guide) || [], faq: (v && v.faq) || [] })); GD.baseAt = GUIDEAT; GD.dirty = false; GD.confirm = null;
}
// ガイド・Q&A（UI 見直し 2026-12）：一覧は1項目1枚のカード（押すと編集・右に ↑↓）、編集は Tips と同じ白い1枚。保存して公開は下に固定の帯（全部まとめて公開）
function gdJump() { if (!GD.jump) return; GD.jump = false; const go = () => { const t = document.querySelector(".tpntop,.edlhead"); if (!t) return; let hb = 0; document.querySelectorAll("header,#adminTabs").forEach(x => { const cs = getComputedStyle(x).position; if (cs === "fixed" || cs === "sticky") hb = Math.max(hb, x.getBoundingClientRect().bottom); }); scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - hb - 6)); }; go(); setTimeout(go, 350); }
function gdBar(tools) {
  return `<div class="tpnbar gdbar">${tools ? pgTools("gdBody", ["b", "ul", "ol"]) + (GD.dirty ? `<button class="edlink2" data-gd="reset">取り消す</button>` : "") : GD.dirty ? `<span class="count gdbarh"><b>未公開の変更あり</b></span><button class="edlink2" data-gd="reset">取り消す</button>` : `<span class="count gdbarh">変更はすべて公開済み</span>`}<span style="flex:1"></span><button class="btn primary" data-gd="save" ${GD.dirty && !GD.busy ? "" : "disabled"}>${GD.busy ? "保存中…" : "保存して公開"}</button></div>`;
}
function renderGuideTab() {
  if (!GD.draft) { AM.innerHTML = userBar() + `<div class="empty"><h2>読み込み中…</h2></div>`; gdLoad().then(() => { if (S.tab === "guide") renderGuideTab(); }); return; }
  const g = GD.k === "guide", list = GD.draft[GD.k];
  const remoteNew = GUIDEAT && GUIDEAT !== GD.baseAt;
  const warn = (remoteNew && GD.dirty ? `<div class="astatus warn">ほかのメンバーがガイド・Q&amp;Aを更新しました。保存すると相手の変更を上書きします。<button class="btn small" data-gd="reset">相手の内容を読み込む（自分の変更は消えます）</button></div>` : "") + (GUIDEDOC ? "" : `<div class="astatus warn">まだ公開していません（いまは GitHub の data/guide.json の内容が出ています）。</div>`);
  if (GD.ed != null && list[GD.ed]) {
    const i = GD.ed, it = list[i], t = g ? it.title : it.q, b = g ? it.body : it.a, wide = matchMedia("(min-width:1000px)").matches;
    const prev = () => `<div class="tpnote tpnprev gdpv" id="gdPrev"><h3 class="gdpvh">${esc(t || (g ? "（見出し）" : "（質問）"))}</h3><div class="docsec">${R.docHtml(b)}</div></div>`;
    AM.innerHTML = userBar() + warn + `<div class="tpntop"><button class="tpnback" data-gd="back">‹ ${g ? "ガイド" : "Q&amp;A"} 一覧</button><span class="count gdpos">${i + 1} / ${list.length}</span><span style="flex:1"></span></div>${wide ? "" : edTabs(GD.pv, 'data-gd="pv"')}
    <div class="tpnwrap${wide ? " tpnwide" : ""}">${!wide && GD.pv ? prev() : `<article class="tpnote">
      <textarea id="gdTitle" class="tpnt" data-gdf="${i}|${g ? "title" : "q"}" rows="1" maxlength="120" placeholder="${g ? "見出し" : "質問"}">${esc(t || "")}</textarea>
      <textarea id="gdBody" class="tpnb" data-gdf="${i}|${g ? "body" : "a"}" maxlength="5000" placeholder="${g ? "本文" : "答え"}">${esc(b || "")}</textarea>
      <div class="tpnmeta"><span class="count gdhow">空行で段落・「・」で箇条書き・「1. 」で番号・**太字**・URL は自動でリンク</span><span class="tpnlinks"><button class="edlink2 red" data-gddel="${i}">この${g ? "項目" : "質問"}を削除</button></span></div>
    </article>`}${wide ? `<aside class="tpnside"><div class="tpnsideh">プレビュー</div>${prev()}</aside>` : ""}</div>` + gdBar(!(!wide && GD.pv))
    + (GD.confirm === i ? `<div class="tpnsh tpncf" onclick="if(event.target===this)this.querySelector('[data-gddelno]').click()"><div class="tpncfb"><b>この${g ? "項目" : "質問"}を削除しますか？</b><p class="count">「保存して公開」を押すまで公開サイトは変わりません。</p><div class="tpncfr"><button class="btn" data-gddelno="1">やめる</button><button class="btn danger" data-gddelyes="${i}">削除する</button></div></div></div>` : "");
    const grow = el => { if (!el) return; el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
    hlWire(document.getElementById("gdBody")); ["gdTitle", "gdBody"].forEach(id => grow(document.getElementById(id)));
    AM.querySelectorAll("[data-gdf]").forEach(el => el.addEventListener("input", () => {
      if (el.id === "gdTitle") el.value = el.value.replace(/\n/g, "");
      const [k, f] = el.dataset.gdf.split("|"); GD.draft[GD.k][+k][f] = el.value; grow(el);
      if (!GD.dirty) { GD.dirty = true; const bar = AM.querySelector(".gdbar"); if (bar) { bar.outerHTML = gdBar(true); pgToolsWire(); } }
      const pv = document.getElementById("gdPrev"); if (pv) { const x = GD.draft[GD.k][+k]; pv.innerHTML = `<h3 class="gdpvh">${esc((g ? x.title : x.q) || "")}</h3><div class="docsec">${R.docHtml(g ? x.body : x.a)}</div>`; }
    }));
    pgToolsWire(); gdJump(); return;
  }
  const snip = x => String(x || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim().slice(0, 90);
  AM.innerHTML = userBar() + warn + `<div class="edlhead"><h2><small>GUIDE / Q&amp;A</small>ガイド・Q&amp;A</h2><span style="flex:1"></span><button class="btn primary edadd" data-gd="add">＋ ${g ? "項目" : "質問"}を追加</button></div>
  <div class="seg fbseg gdseg"><button data-gdk="guide" aria-pressed="${g}">使い方ガイド ${GD.draft.guide.length}</button><button data-gdk="faq" aria-pressed="${!g}">Q&amp;A ${GD.draft.faq.length}</button></div>
  <p class="hint fbhint">公開サイトのホーム →「${g ? "使い方ガイド" : "Q&amp;A"}」に、この順で出ます。押すと編集</p>
  <div class="gdcards">${list.map((it, i) => `<div class="gdcard"><button class="gdmain" data-gdopen="${i}"><b class="gdno">${g ? i + 1 : "Q"}</b><span class="gdtx"><b>${esc((g ? it.title : it.q) || "（題名なし）")}</b><small>${esc(snip(g ? it.body : it.a)) || "（本文なし）"}</small></span></button><span class="gdmv"><button data-gdmv="${i}|-1" ${i ? "" : "disabled"} aria-label="上へ">▲</button><button data-gdmv="${i}|1" ${i < list.length - 1 ? "" : "disabled"} aria-label="下へ">▼</button></span></div>`).join("") || '<p class="count">まだありません。</p>'}</div>
  <div style="height:60px"></div>` + gdBar();
  gdJump();
}
async function saveGuide() {
  const d = { guide: GD.draft.guide.filter(x => (x.title || "").trim() || (x.body || "").trim()).map(x => ({ id: x.id || "g" + rid(), title: (x.title || "").trim(), body: x.body || "" })),
    faq: GD.draft.faq.filter(x => (x.q || "").trim() || (x.a || "").trim()).map(x => ({ id: x.id || "q" + rid(), q: (x.q || "").trim(), a: x.a || "" })) };
  if (d.guide.some(x => !x.title) || d.faq.some(x => !x.q)) return toast(d.guide.some(x => !x.title) ? "見出しが空の項目があります" : "質問が空の項目があります", 4000);
  GD.busy = true; renderGuideTab();
  try {
    const at = now();
    await F.runTransaction(F.db, async tx => {
      const ref = F.doc(F.db, "public", "guide"); await tx.get(ref);
      tx.set(ref, { json: JSON.stringify(d), at, count: d.guide.length + d.faq.length });
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "guide", label: `ガイド ${d.guide.length}項目・Q&A ${d.faq.length}問を公開` }));
    });
    GD.draft = JSON.parse(JSON.stringify(d)); GD.baseAt = at; GUIDEAT = at; GD.dirty = false; toast("ガイド・Q&Aを公開しました");
  } catch (e) { toast(fbErr(e), 6000); }
  GD.busy = false; renderGuideTab();
}
function gdAction(ds) {
  const list = GD.draft && GD.draft[GD.k]; if (!list) return;
  const touch = () => { GD.dirty = true; renderGuideTab(); };
  if (ds.gdk) { GD.k = ds.gdk; GD.confirm = null; GD.ed = null; renderGuideTab(); return; }
  if (ds.gd === "add") { list.push(GD.k === "guide" ? { id: "g" + rid(), title: "", body: "" } : { id: "q" + rid(), q: "", a: "" }); GD.ed = list.length - 1; GD.pv = false; GD.jump = true; touch(); const el = document.getElementById("gdTitle"); if (el) el.focus(); return; }
  if (ds.gdopen !== undefined) { GD.ed = +ds.gdopen; GD.pv = false; GD.confirm = null; GD.jump = true; renderGuideTab(); return; }
  if (ds.gd === "back") { GD.ed = null; GD.confirm = null; renderGuideTab(); window.scrollTo(0, 0); return; }
  if (ds.gd === "pv") { GD.pv = !GD.pv; GD.jump = true; renderGuideTab(); return; }
  if (ds.gd === "save") { saveGuide(); return; }
  if (ds.gd === "reset") { GD.draft = null; GD.dirty = false; GD.ed = null; renderGuideTab(); return; }
  if (ds.gdmv) { const [i, d] = ds.gdmv.split("|").map(Number); const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; touch(); return; }
  if (ds.gddel !== undefined) { GD.confirm = +ds.gddel; renderGuideTab(); return; }
  if (ds.gddelno) { GD.confirm = null; renderGuideTab(); return; }
  if (ds.gddelyes !== undefined) { list.splice(+ds.gddelyes, 1); GD.confirm = null; GD.ed = null; touch(); return; }
}

/* 長い文（ご意見・テストの報告）は最初の数行だけ出して、押すと全部（開いた状態は描き直しても残す） */
const TXTOPEN = new Set();
function longText(t, key) {
  t = String(t || ""); const lines = t.split("\n");
  if (t.length <= 120 && lines.length <= 4) return `<p class="fbtext">${esc(t)}</p>`;
  const short = lines.slice(0, 3).join("\n").slice(0, 80);
  return `<details class="fbmore" data-ot="${esc(key)}" ${TXTOPEN.has(key) ? "open" : ""}><summary><p class="fbtext fbclip">${esc(short)}…</p><span class="fbmorel"><i class="o">▼ 続きを読む（全${t.length}文字）</i><i class="c">▲ 閉じる</i></span></summary><p class="fbtext">${esc(t)}</p></details>`;
}
AM.addEventListener("toggle", e => { const d = e.target; if (d.dataset && d.dataset.ot) { if (d.open) TXTOPEN.add(d.dataset.ot); else TXTOPEN.delete(d.dataset.ot); } }, true);
/* ================= feedback ================= */
const FB = { st: "open", confirm: null, note: null };
const FKIND = { bug: "不具合", request: "ご要望", other: "その他" };
const FSTAT = { new: "未対応", doing: "対応中", done: "対応済み", hold: "保留" };
// ご意見（UI 見直し 2026-12）：カードの右上に状態の色つきプルダウン、メモは黄色い札（押すと下から書く画面）、削除は真ん中の確認
function renderFb() {
  const list = FEEDBACK.filter(f => FB.st === "all" ? true : FB.st === "open" ? (f.status === "new" || f.status === "doing") : f.status === FB.st);
  const c = s => FEEDBACK.filter(f => f.status === s).length;
  let h = userBar() + `<div class="edlhead"><h2><small>FEEDBACK</small>不具合・ご要望</h2><span style="flex:1"></span><button class="edlink2" data-a="fbcsv" title="今表示している一覧を CSV（Excel・スプレッドシートで開ける形）で保存">CSV で書き出す</button></div><div class="seg fbseg">${[["open", "未完了", c("new") + c("doing")], ["new", "未対応", c("new")], ["doing", "対応中", c("doing")], ["done", "対応済み", c("done")], ["hold", "保留", c("hold")], ["all", "すべて", FEEDBACK.length]].map(([k, l, n]) => `<button data-fbst="${k}" aria-pressed="${FB.st === k}">${l}<b>${n}</b></button>`).join("")}</div>`;
  h += `<p class="hint fbhint">公開サイトの「不具合・ご要望を送る」から届いたもの（最新200件）</p>`;
  h += `<div class="fblist">${list.map(f => `<article class="fbcard st-${esc(f.status)}"><header><span class="fk k-${esc(f.kind)}">${esc(FKIND[f.kind] || f.kind)}</span><span class="fbt">${esc(fmtTime(f.at))}<i title="送った人に表示される受付番号">#${esc(String(f.id).slice(-6).toUpperCase())}</i></span><span style="flex:1"></span><label class="tpnst fbst fs-${esc(f.status)}"><select data-fbset="${esc(f.id)}" aria-label="対応状況">${Object.entries(FSTAT).map(([k, l]) => `<option value="${k}" ${f.status === k ? "selected" : ""}>${l}</option>`).join("")}</select></label></header>
    ${longText(f.text, "fb:" + f.id)}${f.contact ? `<p class="fbcon">連絡先 <b>${esc(f.contact)}</b></p>` : ""}
    ${f.note ? `<button class="fbnote" data-fbnote="${esc(f.id)}"><small>メモ${f.noteBy ? `・${esc((NAMES[f.noteBy] && NAMES[f.noteBy].name) || shortName(f.noteBy))}` : ""}</small>${esc(f.note)}</button>` : ""}
    <footer><small class="fbmeta">${f.page ? `${esc(f.page)}・` : ""}<span class="ua" title="${esc(f.ua || "")}">${esc(uaShort(f.ua))}</span></small><span style="flex:1"></span>${f.note ? "" : `<button class="edlink2" data-fbnote="${esc(f.id)}">メモ</button>`}<button class="edlink2 red" data-fbdel="${esc(f.id)}">削除</button></footer></article>`).join("") || '<p class="count">該当するものはありません</p>'}</div>`;
  const cf = FB.confirm && FEEDBACK.find(x => x.id === FB.confirm);
  if (cf) h += `<div class="tpnsh tpncf" onclick="if(event.target===this)this.querySelector('[data-fbdelno]').click()"><div class="tpncfb"><b>このご意見を削除しますか？</b><p class="count">#${esc(String(cf.id).slice(-6).toUpperCase())}　元に戻せません。</p><div class="tpncfr"><button class="btn" data-fbdelno="1">やめる</button><button class="btn danger" data-fbdelyes="${esc(cf.id)}">削除する</button></div></div></div>`;
  const nf = FB.note && FEEDBACK.find(x => x.id === FB.note);
  if (nf) h += `<div class="tpnsh" onclick="if(event.target===this)this.querySelector('[data-fbnotex]').click()"><div class="tpnshb fbnsh"><div class="tpnshh"><b>メモ <small class="count">メンバーだけが見られます</small></b><button class="tpnx" data-fbnotex="1" aria-label="閉じる" type="button">✕</button></div><p class="fbnq">${esc(String(nf.text || "").slice(0, 80))}${String(nf.text || "").length > 80 ? "…" : ""}</p><textarea id="fbNoteTa" maxlength="500" placeholder="対応の予定・確認したことなど">${esc(nf.note || "")}</textarea><div class="foot"><span class="count" id="fbNoteN"></span><span style="flex:1"></span><button class="btn primary" data-fbnotesave="${esc(nf.id)}">保存</button></div></div></div>`;
  AM.innerHTML = h;
  AM.querySelectorAll("[data-fbset]").forEach(s => s.addEventListener("change", async () => {
    try { await F.updateDoc(F.doc(F.db, "feedback", s.dataset.fbset), { status: s.value, by: meId(), t: now() }); toast(`「${FSTAT[s.value]}」にしました`); } catch (e) { toast(fbErr(e)); }
  }));
  const ta = document.getElementById("fbNoteTa");
  if (ta) { const n = document.getElementById("fbNoteN"), up = () => { n.textContent = `${ta.value.length} / 500`; }; up(); ta.addEventListener("input", up); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
// 今の絞り込みの一覧を CSV で書き出す（Excel で文字化けしないよう BOM 付き）
function fbCsv() {
  const list = FEEDBACK.filter(f => FB.st === "all" ? true : FB.st === "open" ? (f.status === "new" || f.status === "doing") : f.status === FB.st);
  if (!list.length) { toast("書き出すご意見がありません"); return; }
  const d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const iso = t => { if (!t) return ""; const x = new Date(t), z = n => String(n).padStart(2, "0"); return `${x.getFullYear()}/${z(x.getMonth() + 1)}/${z(x.getDate())} ${z(x.getHours())}:${z(x.getMinutes())}`; };
  download(`rxrwiki-ご意見-${ymd}.csv`, new Blob([toCSV({ headers: ["受付番号", "種類", "対応状況", "日時", "内容", "連絡先", "送られたページ", "端末", "メモ"],
    rows: list.map(f => [String(f.id).slice(-6).toUpperCase(), FKIND[f.kind] || f.kind || "", FSTAT[f.status] || f.status || "", iso(f.at), f.text || "", f.contact || "", f.page || "", uaShort(f.ua), f.note || ""]) })], { type: "text/csv" }));
  toast(`${list.length}件を書き出しました`);
}
function uaShort(ua) { ua = ua || ""; const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : ""; const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : ""; return [os, br].filter(Boolean).join(" / "); }
function fbNote(id) { FB.note = id; renderFb(); }
async function fbNoteSave(id) {
  const ta = document.getElementById("fbNoteTa"); if (!ta) return;
  try { await F.updateDoc(F.doc(F.db, "feedback", id), { note: ta.value.slice(0, 500), noteBy: meId() }); FB.note = null; renderFb(); toast("メモを保存しました"); } catch (e) { toast(fbErr(e)); }
}

/* ================= 投稿（みんなの攻略）の管理：通報の確認・非表示・削除・投稿停止 ================= */
let PSTS = [], REPS = [], BANNED = new Set();
const PMH = {};   // 投稿ID → 編集の記録（開いたときだけ読む）
function histHtml(p) {
  const l = PMH[p.id]; if (!l) return "";
  if (l === "loading") return '<p class="count">編集の記録を読み込み中…</p>';
  if (!l.length) return '<p class="count">編集の記録はありません（一度も編集されていません）</p>';
  const tx = (k, x) => k === "w" ? (() => { try { return JSON.parse(x || "[]").map((y, i) => y ? `WAVE${i + 1}：${y}` : "").filter(Boolean).join("\n"); } catch (e) { return x; } })() : k === "m" ? (() => { try { return JSON.parse(x || "[]").filter(Boolean).map(r => `${R.CHMAP[r[0]] ? R.CHMAP[r[0]].name : r[0]}${r[4] ? " / " + scName(r[4]) : ""}`).join("、"); } catch (e) { return x; } })() : x;
  const lab = { title: "タイトル", body: "自由記述", w: "WAVEメモ", m: "編成", v: "動画", name: "投稿者名" };
  // 新しい順。各記録は「その編集の直前の内容」なので、次の版（新しい記録か今の投稿）と比べて変わった欄を出す
  return `<div class="pmhist"><p class="note-h">編集の記録（${l.length}件・運営だけが見られます）</p>${l.map((h, i) => { const next = i === 0 ? p : l[i - 1];
    const ch = Object.keys(lab).filter(k => String(h[k] || "") !== String(next[k] || ""));
    return `<details class="pmh"><summary>${esc(fmtTime(h.at))} に編集（変わった欄：${esc(ch.map(k => lab[k]).join("・") || "なし")}）</summary>${ch.map(k => `<p class="count">【${lab[k]}】編集前：</p><p class="fbtext">${esc(tx(k, h[k]) || "（空）")}</p>`).join("")}</details>`; }).join("")}</div>`;
}
const PM = { v: "rep", q: "", ask: null };
/* ---- みんなの所持率（運営だけが見る） ----
   公開サイトが所持の記録を匿名で ownstat/{端末ID}（o＝所持キャラのコード・s＝所持スクリプトのコード・n＝所持キャラ数・t）に送る（変わったときだけ・7日に1回まで）。
   このタブを開いたときに、期間内（t が新しい）の分を読んで集計する（読み取り＝端末の数） */
const OS = { busy: false, data: null, err: "", days: 60, v: "chars" };
async function loadOwnStat() {
  OS.busy = true; OS.err = ""; if (S.tab === "ownst") renderOwnStat();
  try {
    const qs = OS.days ? F.query(F.collection(F.db, "ownstat"), F.where("t", ">", F.Timestamp.fromMillis(Date.now() - OS.days * 864e5))) : F.collection(F.db, "ownstat");
    const q = await F.getDocs(qs);
    const ch = {}, sc = {}; let n = 0, nS = 0, totC = 0, totS = 0;
    const add = (m, id, v, top) => { const a = m[id] || (m[id] = { n: 0, sum: 0, top: 0 }); a.n++; a.sum += v; if (v >= top) a.top++; };
    q.docs.forEach(d => { const x = d.data(); let o = {}; try { o = R.ownDecode(x.o || ""); } catch (e) { }
      const ids = Object.keys(o).filter(k => o[k]); if (!ids.length) return; n++; totC += ids.length; ids.forEach(id => add(ch, id, +o[id], 5));
      if (x.s) { let so = {}; try { so = R.sownDecode(x.s) || {}; } catch (e) { } const sk = Object.keys(so).filter(k => so[k]); if (sk.length) { nS++; totS += sk.length; sk.forEach(id => add(sc, id, +so[id], 4)); } } });
    OS.data = { n, nS, totC, totS, ch, sc, read: q.size, at: Date.now() };
  } catch (e) { OS.err = fbErr(e); }
  OS.busy = false; if (S.tab === "ownst") renderOwnStat();
}
function renderOwnStat() {
  const D = OS.data, isC = OS.v === "chars";
  let h = userBar() + `<div class="toolbar"><h2><small>OWNERSHIP</small>みんなの所持率</h2><div class="seg"><button data-osv="chars" aria-pressed="${isC}">キャラ</button><button data-osv="scripts" aria-pressed="${!isC}">スクリプト</button></div>
    <div class="seg">${[[30, "30日"], [60, "60日"], [90, "90日"], [0, "全期間"]].map(([d, l]) => `<button data-osdays="${d}" aria-pressed="${OS.days === d}">${l}</button>`).join("")}</div><span style="flex:1"></span><button class="btn small" data-a="osreload"${OS.busy ? " disabled" : ""}>${OS.busy ? "集計中…" : "集計し直す"}</button></div>
  <details class="oshow"><summary>この集計について</summary><p class="hint">公開サイトの所持率チェッカーを使っている端末が、所持の記録を匿名で送ったものの集計です（運営だけが見られます。名前・ログイン情報は含みません）。期間はその端末が最後に送った日。送るのは記録が変わったときだけ・7日に1回までなので、最新の状態から少し遅れます。開くたびに端末の数だけ読み取ります。</p></details>`;
  if (OS.err) h += `<p class="err">${esc(OS.err)}</p>`;
  if (!D) { AM.innerHTML = h + (OS.busy ? '<p class="count">集計しています…</p>' : ""); return; }
  const items = isC ? R.CH.filter(c => !c.unrel) : R.SC.filter(x => !x.unrel), N = isC ? D.n : D.nS, M = isC ? D.ch : D.sc, tot = isC ? D.totC : D.totS;
  const avg = N ? tot / N : 0, pct = v => (v * 100).toFixed(1) + "%";
  h += `<div class="osum"><div><small>端末</small><b>${N.toLocaleString()}</b></div><div><small>平均所持</small><b>${avg.toFixed(1)} <small>/ ${items.length}</small></b></div><div><small>所持率</small><b>${items.length ? pct(avg / items.length) : "—"}</b></div><div><small>集計</small><b style="font-size:14px">${esc(fmtTime(D.at))}</b></div></div>`;
  const rows = items.map(x => { const a = M[x.id] || { n: 0, sum: 0, top: 0 }; return { x, r: N ? a.n / N : 0, avg: a.n ? a.sum / a.n : 0, top: a.n ? a.top / a.n : 0, n: a.n }; }).sort((a, b) => b.r - a.r || b.avg - a.avg);
  const img = x => isC ? R.IMG[x.id] : R.SIMG[x.id];
  // ランキングと同じ1行1つ（順位・顔・名前の下に詳しい数・右に所持率と棒）
  h += `<div class="rklist oslist">${rows.map((o, i) => { const u = img(o.x); return `<div class="rkr osr"><span class="rkn">${i < 3 && o.r ? `<span class="medal m${i + 1}">${i + 1}</span>` : i + 1}</span><span class="rkth">${u ? `<img src="${esc(u)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}</span><span class="rknm"><b>${esc(o.x.name)}</b><small>${o.n.toLocaleString()}台${o.n ? `・平均${isC ? "★" + o.avg.toFixed(1) : R.lbLabel ? R.lbLabel(Math.round(o.avg)) : o.avg.toFixed(1)}・${isC ? "★5" : "3凸↑"} ${(o.top * 100).toFixed(0)}%` : ""}</small></span><span class="rkval"><b>${pct(o.r)}</b><span class="bar"><i style="width:${(o.r * 100).toFixed(1)}%"></i></span></span></div>`; }).join("")}</div>`;
  AM.innerHTML = h;
}
/* ---- キャラ名・ひらがなの表記をそろえる（「スペース ブルー」→「ブルー スペース」）
   キャラ名・ひらがなは自動で入る欄（編集画面では直せない）。騎士の名前で始まっていないキャラだけ、「騎士の名前 スタイルの略称」・「ふりがな＋よみ」に作り直す */
function nameOdd() {
  if (!seeded("chars")) return [];
  return [...T.chars.rows.values()].map(r => { const c = r.c || {}, p = personRow((c["キャラ"] || "").trim()); if (!p || !p["名前"]) return null;
    const st = (c["スタイル"] || "").trim() || "DEFAULT", sty = styleRow(st) || {}, nm = String(c["キャラ名"] || "").trim();
    if (!nm || nm.startsWith(p["名前"])) return null;
    return { r, name: `${p["名前"]} ${sty["略称"] || st}`, kana: `${p["ふりがな"] || ""}${sty["よみ"] || ""}` }; }).filter(Boolean);
}
async function fixNames() {
  const odd = nameOdd(); if (!odd.length) { toast("そろっています"); return; }
  if (!confirm(`キャラ名・ひらがなを直します：\n${odd.map(x => `${x.r.c["キャラ名"]} → ${x.name}（${x.kana}）`).join("\n")}\nよろしいですか？`)) return;
  try {
    const b = F.writeBatch(F.db);
    odd.forEach(x => b.set(F.doc(F.db, "tables", "chars", "rows", x.r.id), { c: Object.assign({}, x.r.c, { "キャラ名": x.name, "名前 ひらがな": x.kana }), o: x.r.o || 0, t: now(), by: meId(), rev: rid(), ts: F.serverTimestamp() }));
    b.set(F.doc(F.db, "log", rid()), logDoc({ act: "import", k: "chars", label: `キャラ名の表記をそろえる（${odd.map(x => x.name).join("・")}）` }));
    await b.commit(); toast(`${odd.length}人のキャラ名を直しました。公開サイトには数分で反映されます`);
  } catch (e) { toast(fbErr(e), 6000); }
}
/* ---- キャラの ID を付け替える（作ったときの騎士・スタイルがまちがっていたときなど）。
   キャラの行と、ID を書いている所（おすすめセット・編成例のメンバー・バベルのおすすめキャラID・イベントの実装キャラID・運営Tier表の配置／並び／運用メモ）をまとめて直す ---- */
async function reIdChar(rowId) {
  const r = T.chars.rows.get(rowId); if (!r) return; const c = r.c || {}; const oldId = String(c["ID"] || "").trim(); if (!oldId) return;
  const sug = `${String(c["キャラ"] || "").trim()}_${String(c["スタイル"] || "").trim() || "DEFAULT"}`;
  const nid = (prompt(`「${c["キャラ名"] || oldId}」の ID（今：${oldId}）を何にしますか？`, sug !== oldId ? sug : oldId) || "").trim();
  if (!nid || nid === oldId) return;
  if (/[|,~\n]/.test(nid)) { toast("ID に | , ~ は使えません", 5000); return; }
  if ([...T.chars.rows.values()].some(x => String((x.c || {})["ID"] || "").trim() === nid)) { toast(`ID「${nid}」のキャラはもうあります`, 5000); return; }
  const re = new RegExp(`^${oldId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\||$)`, "gm");
  const fixLines = v => String(v || "").replace(re, nid);
  const fixList = v => String(v || "").split(/[,、]/).map(x => x.trim() === oldId ? nid : x.trim()).filter(Boolean).join(",");
  const writes = [];
  T.chars.rows.forEach(x => { const xc = x.c || {}; const ch = {}; if (x.id === rowId) ch["ID"] = nid; if (fixLines(xc["おすすめセット"]) !== String(xc["おすすめセット"] || "")) ch["おすすめセット"] = fixLines(xc["おすすめセット"]); if (Object.keys(ch).length) writes.push(["chars", x, ch]); });
  T.teams.rows.forEach(x => { const v = (x.c || {})["メンバー"]; if (fixLines(v) !== String(v || "")) writes.push(["teams", x, { "メンバー": fixLines(v) }]); });
  T.babel.rows.forEach(x => { const v = (x.c || {})["おすすめキャラID"]; if (v && String(v).split(/[,、]/).some(y => y.trim() === oldId)) writes.push(["babel", x, { "おすすめキャラID": fixList(v) }]); });
  (T.events ? [...T.events.rows.values()] : []).forEach(x => { const v = (x.c || {})["実装キャラID"]; if (v && String(v).split(/[,、]/).some(y => y.trim() === oldId)) writes.push(["events", x, { "実装キャラID": fixList(v) }]); });
  const tk = k => k === oldId || k.startsWith(oldId + "~");
  const tierN = Object.values(TIERPUB).reduce((a, P) => a + Object.keys(P).filter(tk).length, 0);
  const hasImg = R.IMG[oldId] || R.BANNER[oldId];
  if (!confirm(`ID を「${oldId}」→「${nid}」に付け替えます。\n\n直すところ：キャラの行${writes.length > 1 ? `ほか ${writes.length - 1}行（${[...new Set(writes.slice(1).map(w => ({ chars: "おすすめセット", teams: "編成例", babel: "バベルのおすすめキャラ", events: "イベント" })[w[0]]))].join("・")}）` : ""}${tierN ? `、運営Tier表の ${tierN}か所` : ""}\n${hasImg ? "\n※ このキャラの画像は古い ID で登録されています。付け替えたあと、画像タブで入れ直してください。" : ""}\n※ 利用者が自分の端末に保存した Tier表・みんなの攻略の投稿に入っている古い ID は直せません（そのキャラが出なくなります）。\n\nよろしいですか？`)) return;
  try {
    let b = F.writeBatch(F.db), n = 0;
    for (const [k, x, ch] of writes) { b.set(F.doc(F.db, "tables", k, "rows", x.id), { c: Object.assign({}, x.c, ch), o: x.o || 0, t: now(), by: meId(), rev: rid(), ts: F.serverTimestamp() }); if (++n >= 400) { await b.commit(); b = F.writeBatch(F.db); n = 0; } }
    b.set(F.doc(F.db, "log", rid()), logDoc({ act: "import", k: "chars", label: `キャラの ID を付け替え：${oldId} → ${nid}` }));
    await b.commit();
    if (tierN) {
      let wrote = null;
      await F.runTransaction(F.db, async tx => {
        const ref = F.doc(F.db, "public", "tiers"); const sn = await tx.get(ref); const prevJson = sn.exists() ? sn.data().json : null;
        let v = {}; try { v = sn.exists() && sn.data().json ? JSON.parse(sn.data().json) : {}; } catch (e) { }
        const nk = k => tk(k) ? nid + k.slice(oldId.length) : k;
        const mapKeys = o => { const m = {}; Object.keys(o || {}).forEach(k => { m[nk(k)] = o[k]; }); return m; };
        const tiers = {}, orders = {}, notes = {}; Object.keys(v.tiers || {}).forEach(fk => tiers[fk] = mapKeys(v.tiers[fk])); Object.keys(v.orders || {}).forEach(fk => orders[fk] = (v.orders[fk] || []).map(nk)); Object.keys(v.notes || {}).forEach(fk => notes[fk] = mapKeys(v.notes[fk]));
        const crit = v.crit || {};
        const json = JSON.stringify(Object.keys(crit).length ? { tiers, orders, notes, crit, at: now() } : { tiers, orders, notes, at: now() });
        tx.set(ref, { json, at: now(), count: Object.keys(tiers).length }); wrote = { tiers, orders, notes, crit, json, prevJson };
      });
      if (wrote) { TIERPUB = wrote.tiers; TIERORD = wrote.orders; TIERNOTES = wrote.notes; TIERCRIT = wrote.crit; if (wrote.prevJson != null) TIERSTALE.add(wrote.prevJson); PUBRAW.tiers = wrote.json; applyOfficial(); scheduleBundle(); }
    }
    toast(`ID を「${nid}」に付け替えました。公開サイトには数分で反映されます`, 5000);
    if (S.tab === "edit" && ED.k === "chars" && ED.id === rowId) openEditor("chars", rowId);
  } catch (e) { toast(fbErr(e), 6000); }
}
/* ---- キャラの攻撃速度の表記をそろえる（APlus・A+ → Aplus など。S+ は Splus） ---- */
const SPEED_STD = ["Splus", "S", "Aplus", "A", "Bplus", "B", "C"];
const speedStd = v => { const t = String(v || "").trim(), k = t.replace(/\s/g, "").replace(/(plus|\+|＋)$/i, "+").toUpperCase(), m = /^([SABC])(\+?)$/.exec(k); return m ? m[1] + (m[2] ? "plus" : "") : t; };
const speedOdd = () => [...T.chars.rows.values()].filter(r => { const v = String((r.c || {})["攻撃速度"] || "").trim(); return v && speedStd(v) !== v; });
async function fixSpeed() {
  const odd = speedOdd();
  if (!odd.length) { await saveOpts(o => { o["攻撃速度"] = SPEED_STD.slice(); }, "攻撃速度の選択肢をそろえる"); toast("表記はそろっています（選択肢を Splus・S・Aplus・A・Bplus・B・C にしました）"); return; }
  if (!confirm(`攻撃速度の表記を ${odd.length}人ぶん直します（${[...new Set(odd.map(r => r.c["攻撃速度"] + "→" + speedStd(r.c["攻撃速度"])))].join("、")}）。選択肢も Splus・S・Aplus・A・Bplus・B・C にそろえます。よろしいですか？`)) return;
  try {
    let b = F.writeBatch(F.db), n = 0;
    for (const r of odd) { const c = Object.assign({}, r.c, { "攻撃速度": speedStd(r.c["攻撃速度"]) });
      b.set(F.doc(F.db, "tables", "chars", "rows", r.id), { c, o: r.o || 0, t: now(), by: meId(), rev: rid(), ts: F.serverTimestamp() });
      if (++n >= 400) { await b.commit(); b = F.writeBatch(F.db); n = 0; } }
    b.set(F.doc(F.db, "log", rid()), logDoc({ act: "import", k: "chars", label: `攻撃速度の表記をそろえる（${odd.length}人）` }));
    await b.commit();
    await saveOpts(o => { o["攻撃速度"] = SPEED_STD.slice(); }, "攻撃速度の選択肢をそろえる");
    toast(`${odd.length}人の攻撃速度を直しました。公開サイトには数分で反映されます`);
  } catch (e) { toast(fbErr(e), 6000); }
}
// 投稿（UI 見直し 2026-12）：1投稿1枚のカード（状態の札・階層・日時、題名、顔、投稿者・いいね・閲覧）。通報は赤い枠。よく使う「問題なし」「非表示」はボタン、投稿停止・削除は小さい文字→真ん中の確認
function renderPostsTab() {
  const rcOf = id => REPS.filter(r => r.pid === id);
  const flagged = PSTS.filter(p => (p.rc || 0) > 0 || p.hidden);
  const list = (PM.v === "rep" ? flagged : PSTS).filter(p => !PM.q || (p.title + p.name + p.body + p.f).toLowerCase().includes(PM.q.toLowerCase()));
  const ic = n => window.svgI ? svgI(n) : "";
  let h = userBar() + `<div class="edlhead"><h2><small>POSTS</small>投稿</h2></div><div class="seg pmseg"><button data-pmv="rep" aria-pressed="${PM.v === "rep"}">通報・非表示<b>${flagged.length}</b></button><button data-pmv="all" aria-pressed="${PM.v === "all"}">新しい投稿<b>${PSTS.length}</b></button></div>
  <input class="search pmq" id="pmq" placeholder="タイトル・投稿者・本文で検索" value="${esc(PM.q)}">
  <p class="hint fbhint">通報が3件で公開サイトから自動で外れます（「問題なし」で戻ります）。投稿停止にした人は投稿・編集ができなくなります。</p>`;
  h += `<div class="pmlist">${list.map(p => { const rs = rcOf(p.id), ban = BANNED.has(p.uid), rc = p.rc || 0;
    let m = []; try { m = JSON.parse(p.m || "[]").filter(Boolean); } catch (e) { }
    const st = p.hidden ? ["hide", "非表示"] : rc >= 3 ? ["out", `通報${rc}・外れ中`] : rc ? ["rep", `通報${rc}`] : ["ok", "公開中"];
    let w = []; try { w = JSON.parse(p.w || "[]"); } catch (e) { }
    return `<article class="pmc pm-${st[0]}"><header><span class="pmst">${st[1]}</span><span class="pmf">${esc(floorLabel(p.f))}</span><span style="flex:1"></span><span class="pmt">${esc(fmtTime(p.at))}</span></header>
      <b class="pmti">${esc(p.title || "（題名なし）")}</b>
      ${m.length ? `<div class="pmfaces">${m.slice(0, 6).map(r => R.IMG[r[0]] ? `<img src="${esc(R.IMG[r[0]])}" alt="" title="${esc(R.CHMAP[r[0]] ? R.CHMAP[r[0]].name : r[0])}">` : `<span class="pmnf"></span>`).join("")}</div>` : ""}
      <p class="pmby"><span class="pmav">${esc(String(p.name || "?").slice(0, 1))}</span><b>${esc(p.name || "")}</b>${ban ? `<span class="pmban">投稿停止中</span>` : ""}<span style="flex:1"></span><span class="pmn">${ic("heart")}${p.likes || 0}</span><span class="pmn">${ic("eye")}${p.views || 0}</span></p>
      ${rs.length ? `<div class="pmreps"><p class="pmrh">通報 ${rs.length}件</p>${rs.map(r => `<p><b>${esc(r.reason || "")}</b>${r.text ? `：${esc(r.text)}` : ""}<small>${esc(fmtTime(r.at))}</small></p>`).join("")}</div>` : ""}
      ${p.body || w.filter(Boolean).length || p.v ? `<details class="pmmore"><summary>本文・WAVEメモ${p.v ? "・動画" : ""}を見る</summary>${p.body ? longText(p.body, "pb:" + p.id) : ""}${w.filter(Boolean).length ? longText(w.map((x, i) => x ? `WAVE${i + 1}：${x}` : "").filter(Boolean).join("\n"), "pw:" + p.id) : ""}${p.v ? `<p class="count">動画：<a href="${esc(p.v)}" target="_blank" rel="noopener nofollow">${esc(p.v.slice(0, 60))}</a></p>` : ""}</details>` : ""}
      ${histHtml(p)}
      ${p.hidden || rc ? `<div class="pmmain"><button class="btn small primary" data-pmok="${esc(p.id)}">問題なし（戻す）</button>${p.hidden ? "" : `<button class="btn small" data-pmhide="${esc(p.id)}">非表示</button>`}</div>` : ""}
      <footer><a class="edlink2" href="${esc(R.SITE_URL + "?post=" + encodeURIComponent(p.id))}" target="_blank" rel="noopener">公開サイトで見る</a><button class="edlink2" data-pmhist="${esc(p.id)}">${PMH[p.id] ? "編集の記録を閉じる" : "編集の記録"}</button>${p.hidden || rc ? "" : `<button class="edlink2" data-pmhide="${esc(p.id)}">非表示</button>`}<span style="flex:1"></span><button class="edlink2 red" data-pmask="ban:${esc(p.uid)}:${esc(p.id)}">${ban ? "停止を解除" : "投稿停止"}</button><button class="edlink2 red" data-pmask="del:${esc(p.id)}">削除</button></footer></article>`; }).join("") || '<p class="count">該当する投稿はありません</p>'}</div>`;
  if (PM.ask) { const [k, a, b] = PM.ask.split(":"), p = PSTS.find(x => x.id === (k === "del" ? a : b)), unban = k === "ban" && BANNED.has(a);
    h += `<div class="tpnsh tpncf" onclick="if(event.target===this)this.querySelector('[data-pmno]').click()"><div class="tpncfb"><b>${k === "del" ? "この投稿を削除しますか？" : unban ? "投稿停止を解除しますか？" : "この人の投稿を停止しますか？"}</b><p class="count">${k === "del" ? `「${esc(p ? p.title : "")}」　元に戻せません。` : unban ? `${esc(p ? p.name : "")} がまた投稿できるようになります。` : `${esc(p ? p.name : "")} は新しい投稿・編集ができなくなります。今の投稿は残ります。`}</p><div class="tpncfr"><button class="btn" data-pmno="1">やめる</button><button class="btn ${unban ? "primary" : "danger"}" ${k === "del" ? `data-pmdel="${esc(a)}"` : `data-pmban="${esc(a)}"`}>${k === "del" ? "削除する" : unban ? "解除する" : "停止する"}</button></div></div></div>`; }
  AM.innerHTML = h;
  const qi = document.getElementById("pmq"); if (qi) R.liveInput(qi, () => { PM.q = qi.value; const ps = qi.selectionStart; renderPostsTab(); const n = document.getElementById("pmq"); n.focus(); n.setSelectionRange(ps, ps); });
}
async function pmAction(ds) {
  try {
    if (ds.pmv) { PM.v = ds.pmv; renderPostsTab(); return; }
    if (ds.pmask) { PM.ask = ds.pmask; renderPostsTab(); return; }
    if (ds.pmno) { PM.ask = null; renderPostsTab(); return; }
    if (ds.pmhist) { const id = ds.pmhist; if (PMH[id]) { delete PMH[id]; renderPostsTab(); return; } PMH[id] = "loading"; renderPostsTab();
      const q = await F.getDocs(F.query(F.collection(F.db, "posts", id, "hist"), F.orderBy("at", "desc"), F.limit(50)));
      PMH[id] = q.docs.map(d => { const x = d.data(); return Object.assign({}, x, { at: x.at && x.at.toMillis ? x.at.toMillis() : 0 }); }); renderPostsTab(); return; }
    if (ds.pmok) { await F.updateDoc(F.doc(F.db, "posts", ds.pmok), { hidden: false, rc: 0 }); const rs = REPS.filter(r => r.pid === ds.pmok); for (const r of rs) await F.deleteDoc(F.doc(F.db, "reports", r.id)); toast("表示に戻しました"); return; }
    if (ds.pmhide) { await F.updateDoc(F.doc(F.db, "posts", ds.pmhide), { hidden: true }); toast("非表示にしました"); return; }
    if (ds.pmdel) { PM.ask = null; renderPostsTab(); await F.deleteDoc(F.doc(F.db, "posts", ds.pmdel)); for (const r of REPS.filter(r => r.pid === ds.pmdel)) await F.deleteDoc(F.doc(F.db, "reports", r.id)); toast("削除しました"); return; }
    if (ds.pmban) { PM.ask = null; renderPostsTab(); if (BANNED.has(ds.pmban)) { await F.deleteDoc(F.doc(F.db, "banned", ds.pmban)); toast("投稿停止を解除しました"); } else { await F.setDoc(F.doc(F.db, "banned", ds.pmban), { at: now(), by: meId() }); toast("投稿停止にしました"); } return; }
  } catch (e) { toast(fbErr(e), 6000); }
}
/* ================= テスト（テスターモードのチェックリストと結果） ================= */
// 項目は public/testlist（json={groups:[{title,items:[{id,text,free}]}]}。公開データ一式に入り、公開サイトのテスターモードが読む。無ければ data/testlist.json）
// 結果は testers/{tid}（テスターの端末が送る。d＝記録の JSON 文字列、chk＝「対応済み」の印）。このタブを開いたときに読む
let TESTLIST = null, TESTAT = 0, TESTERS = [];
const TS = { v: "items", text: null, baseAt: 0, dirty: false, busy: false, err: "", open: {}, done: false, confirm: null };
const TSN = { ok: "OK", ng: "気になる", na: "できなかった" };
const tsKey = s => s.replace(/[.~*/[\]]/g, "_");   // chk のフィールド名（updateDoc の区切りの「.」などを避ける）
function tsText(l) { return ((l && l.groups) || []).map(g => "## " + g.title + "\n" + g.items.map(i => `${i.id} ${i.free ? "✎ " : ""}${i.text}`).join("\n")).join("\n\n"); }
function tsParse(src) {
  const groups = [], ids = new Set();
  for (const [n, line0] of src.split("\n").entries()) {
    const line = line0.trim(); if (!line) continue;
    if (line.startsWith("## ")) { groups.push({ title: line.slice(3).trim(), items: [] }); continue; }
    const m = line.match(/^(\S+)\s+(.+)$/); if (!m) throw new Error(`${n + 1}行目：「番号 項目」の形にしてください`);
    if (!groups.length) throw new Error(`${n + 1}行目：最初に「## グループ名」の行が必要です`);
    if (ids.has(m[1])) throw new Error(`${n + 1}行目：番号「${m[1]}」が重複しています`); ids.add(m[1]);
    const free = /^✎/.test(m[2]); groups[groups.length - 1].items.push(Object.assign({ id: m[1], text: m[2].replace(/^✎\s*/, "") }, free ? { free: true } : {}));
  }
  if (!groups.some(g => g.items.length)) throw new Error("項目がありません");
  return { groups: groups.filter(g => g.items.length) };
}
async function tsLoad() { if (TS.text != null) return; let v = TESTLIST; if (!v) { try { v = await staticJson("data/testlist.json"); } catch (e) { v = { groups: [] }; } } TS.text = tsText(v); TS.baseAt = TESTAT; TS.dirty = false; TS.err = ""; }
const tsList = () => TESTLIST || TS.static || { groups: [] };
// 報告（項目ごとのメモ・項目と関係ない報告）を1つの一覧に
function tsReports() {
  const items = {}; tsList().groups.forEach(g => g.items.forEach(i => { items[i.id] = i; }));
  const out = [];
  TESTERS.forEach(t => {
    Object.entries(t.r).forEach(([id, r]) => { if ((r.n || "").trim() || r.s === "ng" || r.s === "na") out.push({ t, key: tsKey("i:" + id), id, item: items[id], s: r.s, text: r.n || "", p: r.p, u: r.u, at: r.at || t.t }); });
    t.rep.forEach(x => out.push({ t, key: tsKey("r:" + x.id), text: x.text, p: x.p, u: x.u, at: x.at || t.t }));
  });
  return out.sort((a, b) => b.at - a.at);
}
function tsRep(x) {
  const ck = !!x.t.chk[x.key];
  return `<article class="fbcard ${ck ? "st-done" : x.s === "na" ? "st-hold" : x.s === "ng" || !x.item ? "" : "st-doing"}"><header>${x.item ? `<span class="fk ${x.s === "ng" ? "" : "k-other"}">${esc(x.id)} ${esc(TSN[x.s] || "メモ")}</span>` : `<span class="fk k-request">報告</span>`}<b>${esc(x.t.name || "（名前なし）")}</b><span class="count">${esc(fmtTime(x.at))}</span><span style="flex:1"></span>
    <label class="ck2" style="min-height:0"><input type="checkbox" data-tsk="${esc(x.t.id)}|${esc(x.key)}" ${ck ? "checked" : ""}>対応済み</label></header>
    ${x.item ? `<p class="count" style="margin:0">${esc(x.item.text)}</p>` : ""}${x.text ? longText(x.text, "ts:" + x.t.id + ":" + x.key) : ""}
    <footer><small class="count">${x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.p || "ページ")}</a>` : esc(x.p || "")}</small><span style="flex:1"></span><small class="count ua">${esc(uaShort(x.t.ua))}</small></footer></article>`;
}
function renderTest() {
  if (!TESTLIST && !TS.static) { AM.innerHTML = userBar() + `<div class="empty"><h2>読み込み中…</h2></div>`; staticJson("data/testlist.json").then(v => { TS.static = v; }).catch(() => { TS.static = { groups: [] }; }).then(() => { if (S.tab === "test") renderTest(); }); return; }
  const L = tsList(), checks = L.groups.flatMap(g => g.items.filter(i => !i.free)), reps = tsReports();
  const open = reps.filter(x => !x.t.chk[x.key]).length;
  const link = R.SITE_URL + "?tester=1";
  let h = userBar() + `<div class="toolbar"><h2><small>TEST</small>テスト（公開前の確認）</h2><div class="seg">${[["items", "項目ごと"], ["reps", `報告 ${open}/${reps.length}`], ["people", `テスター ${TESTERS.length}`], ["edit", "項目の編集"]].map(([k, l]) => `<button data-tsv="${k}" aria-pressed="${TS.v === k}">${l}</button>`).join("")}</div></div>
  <div class="astatus">テスターに渡すリンク：<code style="user-select:all">${esc(link)}</code> <button class="btn small" data-tse="copy">コピー</button><br><span class="count">このリンクで開いた端末だけ、画面の右端に「テスト」ボタンが出ます（終わるときはパネルの一番下、または <code>?tester=0</code>）。記録は少したつと自動で送られ、ここに出ます。</span></div>`;
  if (TS.v === "items") {
    h += L.groups.map((g, gi) => `<section class="apanel"><h3 style="margin:0 0 8px">${esc(g.title)}</h3>${g.items.map(it => {
      if (it.free) { const ans = TESTERS.filter(t => (t.f[it.id] || "").trim()); return `<div class="tsrow"><div><b class="count">${esc(it.id)}</b> ${esc(it.text)}</div>${ans.map(t => `<div class="tsans"><b>${esc(t.name || "（名前なし）")}</b>${longText(t.f[it.id], "fa:" + t.id + ":" + it.id)}</div>`).join("") || `<p class="count">まだ回答がありません</p>`}</div>`; }
      const c = { ok: 0, ng: 0, na: 0 }; TESTERS.forEach(t => { const s = t.r[it.id] && t.r[it.id].s; if (s in c) c[s]++; });
      const notes = reps.filter(x => x.id === it.id && x.item);
      const op = TS.open[it.id];
      return `<div class="tsrow"><div class="tshead"><span><b class="count">${esc(it.id)}</b> ${esc(it.text)}</span><span class="tscnt"><span class="ok">OK ${c.ok}</span><span class="ng">気になる ${c.ng}</span><span class="na">できなかった ${c.na}</span>${notes.length ? `<button class="btn small" data-tsv="open|${esc(it.id)}">メモ ${notes.length}${op ? " ▲" : " ▼"}</button>` : ""}</span></div>
        ${op && notes.length ? `<div class="fblist" style="margin-top:6px">${notes.map(tsRep).join("")}</div>` : ""}</div>`;
    }).join("")}</section>`).join("");
  } else if (TS.v === "reps") {
    const list = reps.filter(x => TS.done || !x.t.chk[x.key]);
    h += `<div class="row2" style="margin:0 0 10px"><label class="ck2"><input type="checkbox" data-tse="done" ${TS.done ? "checked" : ""}>対応済みも表示</label></div><p class="hint" style="margin:-4px 0 10px">「気になる」「できなかった」・メモ・項目と関係ない報告をまとめて、新しい順に出しています。</p>`;
    h += `<div class="fblist">${list.map(tsRep).join("") || '<p class="count">該当するものはありません</p>'}</div>`;
  } else if (TS.v === "people") {
    h += `<div class="tblwrap"><table class="chtbl tstbl"><tr><th>名前</th><th>進み</th><th>OK</th><th>気になる</th><th>できなかった</th><th>報告</th><th>最終送信</th><th>端末</th><th></th></tr>${TESTERS.map(t => { const c = { ok: 0, ng: 0, na: 0 }; checks.forEach(i => { const s = t.r[i.id] && t.r[i.id].s; if (s in c) c[s]++; }); const n = c.ok + c.ng + c.na;
      return `<tr><th>${esc(t.name || "（名前なし）")}</th><td>${n}/${checks.length}</td><td>${c.ok}</td><td>${c.ng}</td><td>${c.na}</td><td>${t.rep.length}</td><td>${esc(fmtTime(t.t))}</td><td>${esc(uaShort(t.ua))}</td><td>${TS.confirm === t.id ? `<button class="btn small danger" data-tsdelyes="${esc(t.id)}">削除</button><button class="btn small" data-tsdelno="1">やめる</button>` : `<button class="btn small" data-tsdel="${esc(t.id)}">削除</button>`}</td></tr>`; }).join("") || `<tr><td colspan="9" class="count">まだ送られていません</td></tr>`}</table></div>`;
  } else {
    if (TS.text == null) { tsLoad().then(() => { if (S.tab === "test") renderTest(); }); TS.text = ""; }
    const remoteNew = TESTAT && TESTAT !== TS.baseAt;
    h += `<p class="hint" style="margin:0 0 8px">1行に1項目、「番号 項目」の形で書きます（例：<code>2-3 「絞り込み」でゲーム内と同じ感覚で絞れた</code>）。「## 」で始まる行はグループの見出し。項目の前に「✎」を付けると自由に書く欄になります。<br>番号ごとに結果を集めるので、<b>テストが始まったあとは番号を変えないでください</b>（文言の手直しはOK）。${TESTLIST ? "" : "<br><b>まだ保存していません</b>（いまは data/testlist.json の内容が使われています）。"}</p>
    ${remoteNew && TS.dirty ? `<div class="astatus warn">ほかのメンバーが項目を更新しました。保存すると上書きします。<button class="btn small" data-tse="reset">相手の内容を読み込む</button></div>` : ""}
    <textarea id="tstext" rows="28" style="width:100%;font-family:inherit;font-size:13.5px;padding:8px">${esc(TS.text || "")}</textarea>${TS.err ? `<p class="err">${esc(TS.err)}</p>` : ""}
    <div class="row2" style="margin-top:8px">${TS.dirty ? `<button class="btn" data-tse="reset">変更を取り消す</button>` : ""}<button class="btn primary" data-tse="save" ${TS.dirty && !TS.busy ? "" : "disabled"}>${TS.busy ? "保存中…" : "保存して公開"}</button></div>`;
  }
  AM.innerHTML = h;
  const ta = document.getElementById("tstext");
  if (ta) ta.addEventListener("input", () => { TS.text = ta.value; if (!TS.dirty) { TS.dirty = true; const b = AM.querySelector('[data-tse="save"]'); if (b) b.disabled = false; } });
}
async function tsSave() {
  let d; try { d = tsParse(TS.text || ""); } catch (e) { TS.err = e.message; renderTest(); return; }
  TS.err = ""; TS.busy = true; renderTest();
  try {
    const at = now(), n = d.groups.reduce((a, g) => a + g.items.length, 0);
    await F.runTransaction(F.db, async tx => {
      const ref = F.doc(F.db, "public", "testlist"); await tx.get(ref);
      tx.set(ref, { json: JSON.stringify(d), at, count: n });
      tx.set(F.doc(F.db, "log", rid()), logDoc({ act: "guide", label: `テスト項目 ${n}件を公開` }));
    });
    TS.text = tsText(d); TS.baseAt = at; TESTAT = at; TS.dirty = false; toast("テスト項目を保存しました（公開サイトには数分で反映）");
  } catch (e) { toast(fbErr(e), 6000); }
  TS.busy = false; renderTest();
}
async function tsAction(ds, el) {
  if (ds.tsv) { if (ds.tsv.startsWith("open|")) { const id = ds.tsv.slice(5); TS.open[id] = !TS.open[id]; } else TS.v = ds.tsv; renderTest(); return; }
  if (ds.tsk) { const i = ds.tsk.indexOf("|"), tid = ds.tsk.slice(0, i), key = ds.tsk.slice(i + 1);
    try { await F.updateDoc(F.doc(F.db, "testers", tid), { ["chk." + key]: !!el.checked }); } catch (e) { toast(fbErr(e)); } return; }
  if (ds.tsdel) { TS.confirm = ds.tsdel; renderTest(); return; }
  if (ds.tsdelno) { TS.confirm = null; renderTest(); return; }
  if (ds.tsdelyes) { TS.confirm = null; F.deleteDoc(F.doc(F.db, "testers", ds.tsdelyes)).then(() => toast("削除しました"), e => toast(fbErr(e))); return; }
  if (ds.tse === "copy") { try { await navigator.clipboard.writeText(R.SITE_URL + "?tester=1"); toast("コピーしました"); } catch (e) { toast("コピーできませんでした"); } return; }
  if (ds.tse === "done") { TS.done = !!el.checked; renderTest(); return; }
  if (ds.tse === "save") { tsSave(); return; }
  if (ds.tse === "reset") { TS.text = null; TS.dirty = false; TS.err = ""; renderTest(); return; }
}

/* ================= access stats ================= */
let statsAt = 0;
async function loadStats(force) {
  if (!force && STATS && now() - statsAt < 5 * 60e3) return;
  statsAt = now();
  try {
    const q = await F.getDocs(F.collection(F.db, "stats"));
    STATS = q.docs.map(d => ({ day: d.id, pv: d.data().pv || 0, uv: d.data().uv || 0 })).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 120);
  } catch (e) { STATS = []; toast(fbErr(e)); }
  if (S.tab === "stats") renderStats(false);
}
function renderStats(soft) {
  if (soft && STATS) return;
  if (!STATS) { AM.innerHTML = userBar() + `<div class="astatus">読み込み中…</div>`; loadStats(); return; }
  const by = {}; STATS.forEach(s => { by[s.day] = s; });
  const days = []; for (let i = 29; i >= 0; i--) { const d = R.jstDay(now() - i * 86400e3); days.push(by[d] || { day: d, pv: 0, uv: 0 }); }
  const sum = (arr, f) => arr.reduce((a, x) => a + x[f], 0);
  const today = days[days.length - 1], last7 = days.slice(-7);
  const raw = Math.max(5, ...days.map(d => d.pv)) / 4; const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(x => x * mag).find(x => x >= raw); const max = Math.ceil(Math.max(5, ...days.map(d => d.pv)) / step) * step;
  const W = 900, H = 240, pl = 36, pb = 26, pt = 10, bw = (W - pl - 6) / days.length;
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  let grid = ""; for (let v = 0; v <= max; v += step) grid += `<line x1="${pl}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const bars = days.map((d, i) => `<g><title>${d.day}　訪問 ${d.pv} ／ 訪問者 ${d.uv}</title><rect x="${pl + i * bw + 2}" y="${y(d.pv)}" width="${bw - 4}" height="${H - pb - y(d.pv)}" class="cbar"/>${i % 5 === 4 || i === days.length - 1 ? `<text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${+d.day.slice(5, 7)}/${+d.day.slice(8)}</text>` : ""}</g>`).join("");
  const line = days.map((d, i) => `${i ? "L" : "M"}${(pl + i * bw + bw / 2).toFixed(1)} ${y(d.uv).toFixed(1)}`).join(" ");
  let h = userBar() + `<div class="toolbar"><h2><small>ACCESS</small>アクセス数</h2><button class="btn small" data-a="statsreload">更新</button><a class="btn small" href="https://analytics.google.com/analytics/web/" target="_blank" rel="noopener">Google アナリティクスを開く</a></div>
  <p class="hint" style="margin:0 0 10px">このサイトでのアクセス数の記録は 2026年10月13日で終了しました（不正な大量書き込みの対策）。これからのアクセス数は「Google アナリティクスを開く」から確認してください。下は終了までの記録です。</p>
  <div class="kpis"><div><small>今日の訪問</small><b>${today.pv}</b><span>訪問者 ${today.uv}</span></div><div><small>直近7日の訪問</small><b>${sum(last7, "pv")}</b><span>訪問者 ${sum(last7, "uv")}</span></div><div><small>直近30日の訪問</small><b>${sum(days, "pv")}</b><span>訪問者 ${sum(days, "uv")}</span></div><div><small>届いたご意見（未対応）</small><b>${FEEDBACK.filter(f => f.status === "new").length}</b><span>全${FEEDBACK.length}件</span></div></div>
  <section class="apanel"><h3 class="ph">直近30日</h3><div class="legend"><span class="lg-bar"></span>訪問（ページを開いた回数・同じタブ内の再読み込みは数えない）<span class="lg-line"></span>訪問者（その日に初めて来た端末の数）</div>
  <svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="直近30日のアクセス数">${grid}${bars}<path d="${line}" class="uvl"/>${days.map((d, i) => `<circle cx="${(pl + i * bw + bw / 2).toFixed(1)}" cy="${y(d.uv).toFixed(1)}" r="2.6" class="uvd"/>`).join("")}</svg>
  <p class="hint">日付は日本時間です。ここの数字はサイトが自分で数えた簡易集計です。流入元・地域・滞在時間などの詳しい分析は Google アナリティクスで見られます（メンバーを Google アナリティクスにも追加すると見られるようになります）。</p></section>`;
  AM.innerHTML = h;
}

/* ================= members ================= */
const MB = { email: "", confirm: null, nameEdit: null, inv: false };
// メンバー（UI 見直し 2026-12）：頭文字の丸のカード。上にログインしたことのあるメンバー、オーナーには招待しているメールアドレス。招待・表示名は下から出る画面、外すは真ん中の確認
function renderMembers(soft) {
  if (soft && document.activeElement && (document.activeElement.id === "mbemail" || document.activeElement.id === "mbrename" || document.activeElement.id === "mbname")) return;
  const owner = S.role === "owner";
  const pres = Object.entries(EDITING).filter(([, e]) => now() - (e.at || 0) < STALE).map(([uid]) => uid);
  const named = Object.entries(NAMES).sort((a, b) => (a[1].role === "owner" ? -1 : 0) - (b[1].role === "owner" ? -1 : 0) || (b[1].at || 0) - (a[1].at || 0));
  const av = (n, o) => `<span class="mbav${o ? " ow" : ""}">${esc(String(n || "?").trim().slice(0, 1))}</span>`;
  const role = o => `<span class="mbrole${o ? " ow" : ""}">${o ? "オーナー" : "編集者"}</span>`;
  let h = userBar() + `<div class="edlhead"><h2><small>MEMBERS</small>メンバー</h2><span style="flex:1"></span>${owner ? `<button class="btn primary small" data-a="mbinv">＋ 招待する</button>` : ""}</div>`;
  h += `<p class="mbsec">ログインしたことのあるメンバー <b>${named.length}</b></p><div class="mbcards">${named.map(([uid, m]) => { const o = m.role === "owner", ed = pres.includes(uid), ed2 = ed && EDITING[uid]; return `<div class="mbc">${av(m.name, o)}<div class="mbm"><p class="mbn"><b>${esc(m.name || "メンバー")}</b>${role(o)}</p><p class="mbs">${ed ? `<span class="mbon">● 編集中${ed2 && ed2.k && TLABEL[ed2.k] ? `（${esc(TLABEL[ed2.k])}）` : ""}</span>` : m.at ? "最終ログイン " + esc(fmtTime(m.at)) : ""}</p></div></div>`; }).join("") || '<p class="count">まだいません</p>'}</div>`;
  if (owner) {
    const list = ROLES.slice().sort((a, b) => (a.at || 0) - (b.at || 0));
    h += `<p class="mbsec">招待しているメールアドレス <b>${list.length + 1}</b><small>オーナーにだけ見えます</small></p><div class="mbcards">
      <div class="mbc">${av("O", 1)}<div class="mbm"><p class="mbn"><b class="mbe">${esc(F.OWNER)}</b>${role(1)}</p></div></div>
      ${list.map(m => `<div class="mbc">${av(m.name || m.email, 0)}<div class="mbm"><p class="mbn"><b>${m.name ? esc(m.name) : '<span class="mbno">表示名なし</span>'}</b>${role(0)}</p><p class="mbs mbe">${esc(m.email)}</p><p class="mbs">${m.at ? esc(fmtTime(m.at)) + " に招待" : ""}</p></div><div class="mbl"><button class="edlink2" data-mbname="${esc(m.email)}">表示名</button><button class="edlink2 red" data-mbdel="${esc(m.email)}">外す</button></div></div>`).join("")}</div>`;
  } else h += `<p class="hint">メンバーの追加・削除はオーナーだけができます。メールアドレスはオーナーにだけ表示されます。</p>`;
  if (owner && MB.inv) h += `<div class="tpnsh" onclick="if(event.target===this)this.querySelector('[data-mbx]').click()"><div class="tpnshb mbsh"><div class="tpnshh"><b>メンバーを招待する</b><button class="tpnx" data-mbx="1" aria-label="閉じる" type="button">✕</button></div>
    <label class="mbf"><span>Gmail アドレス</span><input id="mbemail" type="email" autocomplete="off" placeholder="example@gmail.com" value="${esc(MB.email)}"></label><label class="mbf"><span>表示名（任意）</span><input id="mbname" maxlength="40" placeholder="例：しお"></label>
    <p class="hint mbhow">招待された人は、そのアドレスの Google アカウントで <b>${esc(location.origin + location.pathname)}#admin</b> を開いて「Google でログイン」すると編集できます。</p><div class="foot"><span style="flex:1"></span><button class="btn primary" data-a="mbadd">招待する</button></div></div></div>`;
  const ne = owner && MB.nameEdit && ROLES.find(r => r.email === MB.nameEdit);
  if (ne) h += `<div class="tpnsh" onclick="if(event.target===this)this.querySelector('[data-mbx]').click()"><div class="tpnshb mbsh"><div class="tpnshh"><b>表示名</b><button class="tpnx" data-mbx="1" aria-label="閉じる" type="button">✕</button></div><p class="mbs mbe">${esc(ne.email)}</p>
    <label class="mbf"><input id="mbrename" maxlength="30" value="${esc(ne.name || "")}" placeholder="表示名"></label><p class="hint mbhow">本人が自分で決めた名前があれば、そちらが優先されます。</p><div class="foot"><span style="flex:1"></span><button class="btn primary" data-mbnamesave="${esc(ne.email)}">保存</button></div></div></div>`;
  if (owner && MB.confirm) h += `<div class="tpnsh tpncf" onclick="if(event.target===this)this.querySelector('[data-mbdelno]').click()"><div class="tpncfb"><b>メンバーから外しますか？</b><p class="count">${esc(MB.confirm)} は編集できなくなります。</p><div class="tpncfr"><button class="btn" data-mbdelno="1">やめる</button><button class="btn danger" data-mbdelyes="${esc(MB.confirm)}">外す</button></div></div></div>`;
  AM.innerHTML = h;
  const mi = document.getElementById("mbemail"); if (mi) { mi.addEventListener("input", () => { MB.email = mi.value; }); if (!soft) mi.focus(); }
  const rn = document.getElementById("mbrename"); if (rn && !soft) rn.focus();
}
/* ---- 古いデータに残っているメールアドレスを消す（オーナーのログイン時に1回） ---- */
let SCRUBBED = false;
async function scrubEmails() {
  if (SCRUBBED || S.role !== "owner") return; SCRUBBED = true;
  // 古いデータの整理は一度済めば十分。毎回やると変更履歴を全件読むので、無料枠（読み取り）を大きく使ってしまう
  try { if (localStorage.getItem("rxr-scrubbed") === "1") return; } catch (e) { }
  const has = v => typeof v === "string" && v.includes("@");
  let n = 0; let b = F.writeBatch(F.db); let c = 0;
  const push = async (ref, data) => { b.set(ref, data); n++; if (++c >= 400) { await b.commit(); b = F.writeBatch(F.db); c = 0; } };
  for (const k of TABLES) {
    for (const r of T[k].rows.values()) if (has(r.by)) { const d = Object.assign({}, r); delete d.id; d.by = ""; d.ts = F.serverTimestamp(); await push(F.doc(F.db, "tables", k, "rows", r.id), d); }
    const hs = await F.getDoc(F.doc(F.db, "tables", k)); if (hs.exists() && has(hs.data().by)) await push(F.doc(F.db, "tables", k), Object.assign({}, hs.data(), { by: "" }));
  }
  for (const k of ["crops", "news", "tiers", "options", "chars", "scripts", "babel", "people", "styles"]) {
    const ps = await F.getDoc(F.doc(F.db, "public", k)); if (!ps.exists()) continue;
    const d = Object.assign({}, ps.data()); let dirty = false;
    if (has(d.by)) { delete d.by; dirty = true; }
    if (k === "news" && d.json) { try { const l = JSON.parse(d.json); if (l.some(x => x.by)) { l.forEach(x => delete x.by); d.json = JSON.stringify(l); dirty = true; } } catch (e) { } }
    if (dirty) await push(F.doc(F.db, "public", k), d);
  }
  for (const x of LOG) { if (has(x.by)) { const d = Object.assign({}, x); delete d.id; d.by = ""; await push(F.doc(F.db, "log", x.id), d); } }
  for (const f of FEEDBACK) { if (has(f.by) || has(f.noteBy)) { const x = Object.assign({}, f); delete x.id; if (has(x.by)) x.by = ""; if (has(x.noteBy)) x.noteBy = ""; delete x.at; await F.updateDoc(F.doc(F.db, "feedback", f.id), { by: x.by || "", noteBy: x.noteBy || "" }); n++; } }
  for (const [uid, e] of Object.entries(EDITING)) if (has(e.email)) { await F.deleteDoc(F.doc(F.db, "editing", uid)).catch(() => { }); n++; }
  const sec = await F.getDoc(F.doc(F.db, "secrets", "github")).catch(() => null); if (sec && sec.exists() && has(sec.data().by)) await push(F.doc(F.db, "secrets", "github"), Object.assign({}, sec.data(), { by: "" }));
  if (c) await b.commit();
  if (n) console.info(`メールアドレスを含む古い記録 ${n} 件を整理しました`);
  try { localStorage.setItem("rxr-scrubbed", "1"); } catch (e) { }
}
async function addMember() {
  const e = (document.getElementById("mbemail").value || "").trim().toLowerCase();
  const name = (document.getElementById("mbname").value || "").trim().slice(0, 40);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return toast("メールアドレスの形が正しくありません");
  if (e === F.OWNER || ROLES.some(r => r.email === e)) return toast("すでにメンバーです");
  try {
    const b = F.writeBatch(F.db);
    b.set(F.doc(F.db, "roles", e), { role: "editor", name, at: now(), by: "owner" });
    b.set(F.doc(F.db, "log", rid()), logDoc({ act: "members", label: `${e} をメンバーに追加` }));
    await b.commit(); MB.email = ""; MB.inv = false; renderMembers(); toast(`${e} を招待しました`);
  } catch (err) { toast(fbErr(err)); }
}
async function setRoleName(e) {
  const el = document.getElementById("mbrename"); const v = (el ? el.value : "").trim().slice(0, 30);
  if (v.includes("@")) return toast("メールアドレスは表示名にできません");
  try { await F.updateDoc(F.doc(F.db, "roles", e), { name: v }); MB.nameEdit = null; renderMembers(); toast("表示名を保存しました（本人が自分で決めた名前があれば、そちらが優先されます）", 5000); }
  catch (err) { toast(fbErr(err)); }
}
async function delMember(e) {
  try {
    const b = F.writeBatch(F.db);
    b.delete(F.doc(F.db, "roles", e));
    b.set(F.doc(F.db, "log", rid()), logDoc({ act: "members", label: `${e} をメンバーから外す` }));
    await b.commit(); MB.confirm = null; renderMembers(); toast(`${e} を外しました`);
  } catch (err) { toast(fbErr(err)); }
}

/* ================= events ================= */
AM.addEventListener("click", e => onAdminClick(e));
function onAdminClick(e) {
  const t = e.target.closest("[data-tpins],[data-tpinsx],[data-tppv],[data-tpembt],[data-tpembx],[data-tpembv],[data-tpf],[data-tpnew],[data-tpopen],[data-tpback],[data-tptool],[data-tpsave],[data-tpdel],[data-tpdelno],[data-tpdelyes],[data-imslot],[data-osv],[data-osdays],[data-pkopen],[data-scrm],[data-bossclr],[data-tdopen],[data-tdedit],[data-tdcancel],[data-tdsave],[data-tdgo],[data-tdadd],[data-tddel],[data-synadd],[data-synrm],[data-gd],[data-gdk],[data-gdmv],[data-gdopen],[data-gddel],[data-gddelno],[data-gddelyes],[data-teamedit],[data-teamfloor],[data-tmclear],[data-a],[data-edk],[data-edrow],[data-ed],[data-iok],[data-io],[data-imk],[data-im],[data-crop],[data-lgk],[data-lgopen],[data-lgrevert],[data-pmv],[data-pmask],[data-pmno],[data-pmhist],[data-pmok],[data-pmhide],[data-pmdel],[data-pmban],[data-tsv],[data-tsk],[data-tsdel],[data-tsdelyes],[data-tsdelno],[data-tse],[data-fbst],[data-fbdel],[data-fbdelyes],[data-fbdelno],[data-fbnote],[data-fbnotex],[data-fbnotesave],[data-mbdel],[data-mbname],[data-mbx],[data-mbnamesave],[data-mbdelyes],[data-mbdelno],[data-nw],[data-nwedit],[data-nwdel],[data-nwdelyes],[data-adrow],[data-cprm],[data-cpadd],[data-dladd],[data-dlrm],[data-tierctx],[data-optadd],[data-optrm],[data-optmv]");
  if (!t) return; const ds = t.dataset;
  if (ds.a === "login") { login(); return; }
  if (ds.a === "logout") { clearPresence(); F.signOut(F.auth); return; }
  if (ds.a === "reload") { location.reload(); return; }
  if (ds.a === "seed") { seedAll(); return; }
  if (ds.a === "ghhide") { const k = ED.k, g = GHNEW[k]; const keys = g && g.added ? g.added.slice() : [];
    if (g && g.sig) { try { localStorage.setItem("rxr-ghnew-hide-" + k, g.sig); } catch (e) { } g.added = []; }
    // ほかのメンバーにも出ないよう、無視した識別子を削除済みとして記録する
    if (keys.length) { const dk = {}; keys.forEach(x => { dk[x] = now(); }); F.setDoc(F.doc(F.db, "tables", k), { delKeys: dk }, { merge: true }).catch(e => toast(fbErr(e))); }
    const gn = document.getElementById("ghnew"); if (gn) gn.innerHTML = ghNewHtml(k); return; }
  if (ds.a === "ghimportnew") { ghImport(true); return; }
  if (ds.tdopen || ds.tdgo) { todoAction(ds); return; }
  if (ds.pmv || ds.pmask || ds.pmno || ds.pmhist || ds.pmok || ds.pmhide || ds.pmdel || ds.pmban) { pmAction(ds); return; }
  if (ds.osv) { OS.v = ds.osv; renderOwnStat(); return; }
  if (ds.osdays) { OS.days = +ds.osdays; loadOwnStat(); return; }
  if (ds.a === "osreload") { loadOwnStat(); return; }
  if (ds.a === "fixspeed") { fixSpeed(); return; }
  if (ds.a === "fixnames") { fixNames(); return; }
  if (ds.a === "reid") { reIdChar(ds.reid); return; }
  if (ds.a === "fbcsv") { fbCsv(); return; }
  if (ds.tsv || ds.tsk || ds.tsdel || ds.tsdelyes || ds.tsdelno || ds.tse) { tsAction(ds, t); return; }
  if (ds.tpins || ds.tpinsx || ds.tppv !== undefined || ds.tpembt || ds.tpembx || ds.tpembv !== undefined || ds.tpf || ds.tpnew || ds.tpopen || ds.tpback || ds.tptool || ds.tpsave || ds.tpdel || ds.tpdelno || ds.tpdelyes) { tipsAction(ds); return; }
  if (ds.gd || ds.gdk || ds.gdmv || ds.gdopen !== undefined || ds.gddel !== undefined || ds.gddelno || ds.gddelyes !== undefined) { gdAction(ds); return; }
  if (ds.adrow) { openEditor(ED.k, ds.adrow); return; }
  if (ds.teamedit || ds.teamfloor || ds.a === "teamadd") {
    if (ED.dirty && !ED.isNew) { toast("先にこの画面の変更を保存するか、取り消してください", 4000); return; }
    if (ds.teamedit) { openEditor("teams", ds.teamedit); return; }
    if (ds.teamfloor) { const i = ds.teamfloor.indexOf("|"); openEditor(ds.teamfloor.slice(0, i), ds.teamfloor.slice(i + 1)); return; }
    if (!seeded("teams")) { toast("編成例の表を準備しています。数秒後にもう一度押してください"); seedAll(); return; }
    const sealT = ED.k === "seals"; const t = sealT ? "封印戦" : ED.base["バベル種類"], f = sealT ? idOf("seals", ED.base) : ED.base["階層"]; ED.k = "teams"; resetEd(); edAction("new"); ED.draft["バベル種類"] = t; ED.draft["階層"] = f; renderForm(); return;
  }
  if (ds.pkopen) { const [k, i] = ds.pkopen.split("|"); openPick(k, i); return; }
  if (ds.bossclr) { ED.draft[ds.bossclr] = ""; ED.dirty = true; ED.leaveOk = false; renderForm(); return; }
  if (ds.scrm) { const i = ds.scrm.indexOf("|"), f = ds.scrm.slice(0, i), n = ds.scrm.slice(i + 1); ED.draft[f] = scNames(ED.draft[f]).filter(x => x !== n).join("\n"); ED.dirty = true; ED.leaveOk = false; renderForm(); return; }
  if (ds.synadd) { const rows = synRows(ED.draft["おすすめセット"]); rows.push({ id: "?", t: "" }); ED.draft["おすすめセット"] = rows.map(x => x.id + "|" + (x.t || "")).join("\n"); ED.dirty = true; renderForm(); const ins = document.querySelectorAll('#edBody [data-syn$="|id"]'); if (ins.length) { ins[ins.length - 1].value = ""; ins[ins.length - 1].focus(); } return; }
  if (ds.synrm !== undefined) { const rows = synRows(ED.draft["おすすめセット"]); rows.splice(+ds.synrm, 1); ED.draft["おすすめセット"] = rows.map(x => x.id + "|" + (x.t || "")).join("\n"); ED.dirty = true; renderForm(); return; }
  if (ds.tmclear !== undefined) { const sl = teamSlots(ED.draft["メンバー"]); sl[+ds.tmclear] = { id: "", star: "", sc: "", ord: "" }; ED.draft["メンバー"] = slotsStr(sl); ED.dirty = true; renderForm(); return; }
  if (ds.cpadd) { pickAdd(ds.cpadd); return; }
  if (ds.dladd) { const inp = document.querySelector(`#edBody .dlin[data-dlfield="${CSS.escape(ds.dladd)}"]`); const v = inp && fromDate(inp.value); if (!v) { toast("日付を選んでください"); return; } const cur = splitList(ED.draft[ds.dladd]); if (!cur.includes(v)) cur.push(v); cur.sort((a, b) => toDate(a).localeCompare(toDate(b))); ED.draft[ds.dladd] = cur.join("、"); ED.dirty = true; renderForm(); return; }
  if (ds.dlrm) { const [f, x] = ds.dlrm.split("|"); ED.draft[f] = splitList(ED.draft[f]).filter(y => y !== x).join("、"); ED.dirty = true; renderForm(); return; }
  if (ds.a === "sealtier") { const name = idOf("seals", ED.base); if (ED.dirty) { toast("先に保存してください"); return; } if (DLG) DLG.close(); R.setTierCtx("seal"); R.setCurSeal("封印戦|" + name); S.tab = "tier"; renderAll(); window.scrollTo(0, 0); return; }
  if (ds.a === "babeltier") { const fk = keyOfCells("babel", ED.base); if (ED.dirty) { toast("先に保存してください"); return; } if (DLG) DLG.close(); R.setTierCtx("babel"); R.setCurFloor(fk); S.tab = "tier"; renderAll(); window.scrollTo(0, 0); return; }
  if (ds.a === "tieradd") { tierAdd(); return; }
  if (ds.a === "ghpubnow") {
    if (!GH) { toast("GitHub 連携が登録されていません（オーナーが「画像」タブで登録）", 6000); return; }
    if (GHP.busy) { toast("いま公開しています。少しお待ちください"); return; }
    GHP.err = ""; clearTimeout(GHP.t); toast("公開サイトに反映しています…（1分ほどで反映されます）");
    (BUNDLE.pending && !BUNDLE.busy ? writeBundle().catch(() => {}) : Promise.resolve()).then(() => ghPublish(true)); return;
  }
  if (ds.a === "bulkrar") { openBulk(); return; }
  if (ds.a === "tieredit") { tierEdit(); return; }
  if (ds.tierctx) { R.setTierCtx(ds.tierctx); renderTierTab(false); return; }
  if (ds.cprm) { const [f, x] = ds.cprm.split("|"); const isC = f !== "登場ボス"; ED.draft[f] = (isC ? String(ED.draft[f] || "").split(/[,、，\s]+/).filter(Boolean) : splitList(ED.draft[f])).filter(y => y !== x).join(isC ? "," : "、"); ED.dirty = true; renderForm(); return; }
  if (ds.optadd) { const inp = AM.querySelector(`[data-optin="${CSS.escape(ds.optadd)}"]`); const v = (inp && inp.value || "").trim(); if (!v) return; const key = ds.optadd; saveOpts(o => { if (!o[key].includes(v)) o[key].push(v); }, `選択肢「${key}」に ${v} を追加`); return; }
  if (ds.optrm) { const [key, v] = ds.optrm.split("|"); saveOpts(o => { o[key] = o[key].filter(x => x !== v); }, `選択肢「${key}」から ${v} を外す`); return; }
  if (ds.optmv) { const [key, i, d] = ds.optmv.split("|"); saveOpts(o => { const a = o[key]; const j = +i + (+d); if (j < 0 || j >= a.length) return; [a[+i], a[j]] = [a[j], a[+i]]; }, `選択肢「${key}」の並び替え`); return; }
  if (ds.a === "tierclear") { TT.confirm = R.curFloor.key; renderTierTab(true); return; }
  if (ds.a === "tierimport") { TT.confirm = "import"; renderTierTab(true); return; }
  if (ds.a === "tierclearno") { TT.confirm = null; renderTierTab(true); return; }
  if (ds.a === "tierclearyes") { const fk = R.curFloor.key; TT.confirm = null; tierBulk(Object.keys(R.OFFICIAL[fk] || {}).map(id => [fk, id, ""])); renderTierTab(true); toast("この階層の配置を外しました"); return; }
  if (ds.a === "tierimportyes") { TT.confirm = null; const ops = []; Object.entries(R.LOCAL_TIERS).forEach(([fk, P]) => Object.entries(P || {}).forEach(([id, t]) => { if (t) ops.push([fk, id, t]); })); tierBulk(ops); renderTierTab(true); toast(`${ops.length}件の配置を取り込みました`); return; }
  if (ds.a === "copyme") { navigator.clipboard.writeText(me()).then(() => toast("コピーしました"), () => { }); return; }
  if (ds.a === "goio") { S.tab = "io"; renderAll(); return; }
  if (ds.a === "statsreload") { loadStats(true); return; }
  if (ds.a === "mbadd") { addMember(); return; }
  if (ds.a === "mbinv") { MB.inv = true; renderMembers(); return; }
  if (ds.mbx) { MB.inv = false; MB.nameEdit = null; renderMembers(); return; }
  if (ds.a === "nameedit") { S.nameEdit = !S.nameEdit; renderAll(); return; }
  if (ds.a === "namesave") { saveName(); return; }
  if (ds.mbname) { MB.nameEdit = ds.mbname; renderMembers(); return; }
  if (ds.mbnamesave) { setRoleName(ds.mbnamesave); return; }
  if (ds.a === "ghsave") { saveGhToken().then(() => { IM.ghedit = false; renderImg(); }); return; }
  if (ds.a === "cropbake") { const l = cropUnbaked(); t.disabled = true; bakeCrops(l, t).then(n => { toast(`${n}件のサムネイル画像を GitHub に保存しました（公開サイトには1〜2分で反映）`, 5000); renderImg(); }).catch(e => { toast(e && e.status ? ghErr(e) : "保存できませんでした：" + (e && e.message || ""), 6000); t.disabled = false; }); return; }
  if (ds.a === "ghedit") { IM.ghedit = !IM.ghedit; renderImg(); return; }
  if (ds.a === "ghdel") { IM.ghconfirm = true; renderImg(); return; }
  if (ds.a === "ghdelno") { IM.ghconfirm = false; renderImg(); return; }
  if (ds.a === "ghdelyes") { IM.ghconfirm = false; delGhToken(); return; }
  if (ds.imslot != null) { ED.imslot = +ds.imslot; IMGDEL = null; renderForm(); return; }
  if (ds.a === "edimgdel") { IMGDEL = edIk() + "|" + imgKeyOf(ED.k, ED.base); renderForm(); return; }
  if (ds.a === "edimgdelno") { IMGDEL = null; renderForm(); return; }
  if (ds.a === "edimgdelyes") { removeImage(edIk(), imgKeyOf(ED.k, ED.base)); return; }
  if (ds.a === "edcrop") { openCrop(edIk(), imgKeyOf(ED.k, ED.base), labelOf(ED.k, ED.base)); return; }
  if (ds.edk) { ED.k = ds.edk; resetEd(); CL.q = ""; renderEdit(false); return; }
  if (ds.ed) { edAction(ds.ed); return; }
  if (ds.iok) { IO.k = ds.iok; IO.confirm = null; renderIO(); return; }
  if (ds.io) { ioAction(ds.io, t); return; }
  if (ds.imk) { IM.k = ds.imk; IM.files.forEach(f => URL.revokeObjectURL(f.url)); IM.files = []; renderImg(); return; }
  if (ds.im === "clear") { IM.files.forEach(f => URL.revokeObjectURL(f.url)); IM.files = []; renderImg(); return; }
  if (ds.im === "zip") { buildImageZip(t); return; }
  if (ds.im === "upload") { uploadChecked(t); return; }
  if (ds.lgk !== undefined) { LG.k = ds.lgk; renderLog(); return; }
  if (ds.lgopen) { LG.open = LG.open === ds.lgopen ? null : ds.lgopen; renderLog(); return; }
  if (ds.lgrevert) { revertLog(ds.lgrevert); return; }
  if (ds.fbst) { FB.st = ds.fbst; renderFb(); return; }
  if (ds.fbdel) { FB.confirm = ds.fbdel; renderFb(); return; }
  if (ds.fbdelno) { FB.confirm = null; renderFb(); return; }
  if (ds.fbdelyes) { F.deleteDoc(F.doc(F.db, "feedback", ds.fbdelyes)).then(() => toast("削除しました"), er => toast(fbErr(er))); FB.confirm = null; return; }
  if (ds.fbnote) { fbNote(ds.fbnote); return; }
  if (ds.fbnotex) { FB.note = null; renderFb(); return; }
  if (ds.fbnotesave) { fbNoteSave(ds.fbnotesave); return; }
  if (ds.mbdel) { MB.confirm = ds.mbdel; renderMembers(false); return; }
  if (ds.mbdelno) { MB.confirm = null; renderMembers(false); return; }
  if (ds.mbdelyes) { delMember(ds.mbdelyes); return; }
  if (ds.nw === "new") { NW.edit = newsBlank(); NW.pv = false; NW.confirm = null; NW.jump = true; renderNews(); return; }
  if (ds.nw === "pv") { NW.pv = !NW.pv; NW.jump = true; renderNews(); return; }
  if (ds.nw === "cancel") { NW.edit = null; NW.confirm = null; renderNews(); window.scrollTo(0, 0); return; }
  if (ds.nw === "save") { saveNews(); return; }
  if (ds.nw === "delno") { NW.confirm = null; renderNews(); return; }
  if (ds.nwedit) { const n = R.NEWS.find(x => x.id === ds.nwedit); if (n) { NW.edit = Object.assign(newsBlank(), n, { renew: false }); NW.pv = false; NW.confirm = null; NW.jump = true; renderNews(); } return; }
  if (ds.nwdel) { NW.confirm = ds.nwdel; renderNews(); return; }
  if (ds.nwdelyes) { delNews(ds.nwdelyes); return; }
}
window.addEventListener("beforeunload", e => { if (S.open && (ED.dirty || GD.dirty || BUNDLE.busy || (BUNDLE.pending && !BUNDLE.failed))) { e.preventDefault(); e.returnValue = ""; } });

/* ================= styles (admin only) ================= */
function injectStyle() {
  if (document.getElementById("adminCss")) return;
  const s = document.createElement("style"); s.id = "adminCss";
  s.textContent = `
.ghpubwrap{margin-bottom:6px;font-size:12.5px}.ghpub{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;padding:3px 10px;border-radius:3px;background:var(--soft)}.ghpub.ok{color:#1a7f4b}.ghpub.mid{color:#a46800;background:#fff4dc}.ghpub.warn{color:#c0392b;background:#fdecea}.ghpub .btn{padding:2px 8px;font-size:12px}
#adminTabs .atmore{display:none}
/* スマホ：公開サイトと同じヘッダー（上に固定。一番上は大きく、下へ進むと細く）＋その下に管理画面のタブの帯 */
@media (max-width:1199px),(pointer:coarse){
  body[data-tab="admin"]{--hh:52px;padding-top:96px}
  body[data-tab="admin"]:not(.scrolled){--hh:110px;padding-top:154px}
  body[data-tab="admin"] header.top{position:fixed;left:0;right:0;top:0;z-index:60;height:var(--hh);transition:height .2s}
  body[data-tab="admin"] header.top .hero{min-height:0!important;height:100%}
  body[data-tab="admin"] .brand{padding:9px 10px 0!important;flex-wrap:nowrap;align-items:flex-start}
  body[data-tab="admin"] .brand .kicker,body[data-tab="admin"].scrolled .brand .sub{display:none}
  body[data-tab="admin"] .brand h1{font-size:26px;margin:2px 0 0;white-space:nowrap}
  body[data-tab="admin"] #adminTabs{position:fixed!important;left:0;right:0;top:var(--hh);z-index:59;margin:0;padding:0 6px;height:44px;align-items:stretch;background:linear-gradient(90deg,#0d1b3a,#16336e);box-shadow:0 2px 10px rgba(0,0,0,.25);transition:top .2s}
  body[data-tab="admin"] #adminTabs>button{background:none;border:0;color:#cfe0ff;font-weight:800;font-size:13.5px;box-shadow:none;transform:none;clip-path:none;position:relative}
  body[data-tab="admin"] #adminTabs>button[aria-selected="true"]{color:#fff;background:none}
  body[data-tab="admin"] #adminTabs>button[aria-selected="true"]::after{content:"";position:absolute;left:10%;right:10%;bottom:0;height:3px;background:#4fc3ff;box-shadow:0 0 8px #4fc3ff}
  body[data-tab="admin"] #admtier .fjump{display:none}
  body[data-tab="admin"] #adminTabs>button{align-items:center;justify-content:center}
  body[data-tab="admin"] .brand .acts{margin-left:auto;display:flex;gap:4px;flex-wrap:nowrap}
  body[data-tab="admin"] .brand .acts .btn{font-size:11.5px;padding:6px 8px!important;white-space:nowrap;min-height:0;height:32px}
  body[data-tab="admin"] .brand h1{font-size:24px}
}
@media (max-width:720px){#adminTabs .atsub{display:none}#adminTabs .atmore{display:inline-flex}#adminTabs{overflow:visible!important;flex-wrap:nowrap}#adminTabs>button{flex:1 1 0;min-width:0;padding-left:4px!important;padding-right:4px!important;white-space:nowrap;justify-content:center}#adminTabs .atmore{flex:1.3 1 0}}
#dlgAtMenu{position:fixed;inset:auto 0 0 0;margin:0;width:100%;max-width:none;max-height:85vh;border:0;padding:0 16px 22px;background:#f4f8ff;box-shadow:0 -10px 30px rgba(10,30,70,.3);animation:atup .2s ease-out}
#dlgAtMenu::backdrop{background:rgba(8,20,50,.45)}@keyframes atup{from{transform:translateY(40px);opacity:.4}}
.atmhead{display:flex;align-items:center;justify-content:space-between;margin:0 -16px 6px;padding:12px 16px;background:#14294f;color:#fff}.atmhead b{font-size:15px}.atmhead .dlgx{position:static;background:none;color:#fff;border:0;font-size:18px}
.atmg{margin:12px 0 6px;font-size:12px;font-weight:800;color:var(--accent-ink);letter-spacing:.05em}
.atmgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.atmgrid button{position:relative;background:#fff;border:1px solid var(--line);padding:12px 4px;font:inherit;font-size:13px;font-weight:700;color:#14294f;cursor:pointer}
.atmgrid button[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:#fff}.atmgrid .nbadge{position:absolute;top:3px;right:4px}
/* Tier表タブ：公開サイトの階層ページの部品のうち、並べるのに要らないもの（大きな絵・ページ内タブ・情報・編成例）を出さない */
#admtier .fjump,#admtier .fcbody{display:none}
#admtier .tcrit{margin:10px 0 8px;background:#fff;box-shadow:var(--shadow);border:0}#admtier .tcrit>summary{list-style:none;display:flex;align-items:center;gap:8px;padding:10px 12px;font-weight:800;color:#14294f;cursor:pointer}#admtier .tcrit>summary::-webkit-details-marker{display:none}#admtier .tcrit>summary::before{content:"";width:4px;height:16px;background:var(--accent)}#admtier .tcrit>summary::after{content:"開く ▾";margin-left:auto;font-size:12px;color:var(--accent-ink)}#admtier .tcrit[open]>summary::after{content:"閉じる ▴"}
.oshow{margin:-4px 0 12px}.oshow>summary{cursor:pointer;font-size:13px;color:#14294f;font-weight:700}.oshow .hint{margin:6px 0 0}
.osum{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px!important;margin-bottom:10px}.osum>div{padding:8px 10px!important;min-height:0!important}.osum small{font-size:11px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.osum b{font-size:18px!important;display:block;line-height:1.2}.osum b small{display:inline}@media (max-width:720px){.osum>div:last-child b{font-size:13px!important}}
.osr{cursor:default}.osr .rkth img,.osr .rkth .noimg{width:40px;height:40px;object-fit:cover;display:block}.osr .rknm small{white-space:normal}
.ahcard{background:var(--panel);box-shadow:var(--shadow);padding:12px 14px;margin:0 0 12px}.ahcard>h3{margin:0 0 8px;font-size:15px}
.ahpub{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;margin-top:8px}.ahpub button{display:flex;align-items:center;flex-wrap:wrap;gap:4px 6px;background:#fff;border:1px solid var(--line);padding:8px 10px;font:inherit;font-size:13px;cursor:pointer;text-align:left}.ahpub button b{flex:1;white-space:nowrap}.ahpub button .mb{flex-basis:100%;text-align:center}.ahpub button span:not(.mb){color:var(--muted);font-size:12px}
.ahwho{display:flex;align-items:center;gap:10px;margin-bottom:10px}.ahwho img{width:40px;height:40px;border-radius:50%}
.ahpubd>summary{list-style:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;cursor:pointer}.ahpubd>summary::-webkit-details-marker{display:none}.ahpubd>summary>b{font-size:15px}.ahgh .ghpub{margin:0}.ahopen{margin-left:auto;font-size:12px;font-weight:700;color:var(--accent-ink)}.ahpubd[open] .ahopen{opacity:.6}
.ahquick{background:var(--panel);box-shadow:var(--shadow);padding:12px 14px}
.ahsearch input{width:100%;box-sizing:border-box;font-size:15px;padding:10px 12px;border:1px solid var(--line)}
.ahrl{display:flex;flex-direction:column;margin-top:6px;border:1px solid var(--line);background:#fff}.ahrl button{display:flex;align-items:center;gap:10px;padding:6px 10px;border:0;border-top:1px solid var(--line);background:none;font:inherit;text-align:left;cursor:pointer}.ahrl button:first-child{border-top:0}.ahrl b{flex:1;min-width:0;font-size:14px}.ahrl b small{color:var(--muted);font-weight:600}
.ahrth{flex:none;width:32px;height:32px;display:grid;place-items:center;overflow:hidden}.ahrth img{width:32px;height:32px;object-fit:cover}.ahrth .flnum,.ahbf .flnum{font-weight:900;color:#14294f}.ahrk{font-size:11px;font-weight:800;color:#fff;background:#14294f;padding:2px 6px}
.ahsub{margin:12px 0 6px;font-size:12px;font-weight:800;color:var(--accent-ink)}
.ahbab{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:6px}.ahbc{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--line);padding:6px 8px}.ahbf{flex:none;width:46px;height:46px;display:grid;place-items:center;background:#e8f0fb;overflow:hidden}.ahbf img{width:46px;height:46px;object-fit:cover}
.ahbc .ahmt small{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ahbc .ahmt b{font-size:15px;color:#14294f}.ahbb{display:flex;gap:4px;flex:none}.ahbnew{justify-content:center;background:none;border-style:dashed}
.ahtbl{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px}.aht{display:flex;background:#fff;border:1px solid var(--line)}.aht>button:first-child{flex:1;min-width:0}.ahadd{flex:none;width:38px;border:0;border-left:1px solid var(--line);background:#eaf3ff;color:var(--accent-ink);font:inherit;font-size:18px;font-weight:900;cursor:pointer}.ahtbl .aht>button:first-child{display:flex;align-items:center;justify-content:space-between;gap:6px;background:#fff;border:0;padding:9px 10px;font:inherit;font-size:13px;cursor:pointer}.ahtbl b{color:#14294f;white-space:nowrap}.ahtbl span{font-size:11px;color:var(--muted)}
.ahgrp{margin:0 0 14px}.ahgrp>h3{display:flex;align-items:baseline;gap:8px;margin:0 0 6px;font-size:16px;color:#14294f}.ahgrp>h3 small{font-size:12px;font-weight:600;color:#14294f;opacity:.75}
.ahms{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));background:#14294f;box-shadow:var(--shadow)}
.ahm{display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 12px;background:none;border:0;border-top:1px solid rgba(255,255,255,.08);color:#fff;text-align:left;font:inherit;cursor:pointer;position:relative}.ahm:hover{background:rgba(255,255,255,.06)}
.ahmi{flex:none;width:38px;height:38px;display:grid;place-items:center;background:linear-gradient(135deg,#1e7bff,#29b6ff);color:#fff}.ahmi .ico{width:20px;height:20px}
.ahwho .ahmi{border-radius:50%}
.ahmt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.ahmt b{font-size:14px;font-weight:800;display:flex;align-items:center;gap:6px}.ahm .ahmt small{font-size:11.5px;color:rgba(255,255,255,.7);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ahme .ahmt small{color:var(--muted)}
.ahmgo{flex:none;width:24px;height:24px;border-radius:50%;background:#fff;color:#14294f;display:grid;place-items:center;font-weight:900;font-size:15px}
.ahm .nbadge{position:static}.ahcnt{font-size:11px;font-weight:700;color:rgba(255,255,255,.6)}
.ahcard .atmgrid{grid-template-columns:repeat(auto-fill,minmax(110px,1fr))}
.edmore{position:relative;display:inline-block}.edmore>summary{list-style:none;cursor:pointer}.edmore>summary::-webkit-details-marker{display:none}.edmenu{position:absolute;left:0;top:calc(100% + 4px);z-index:20;background:#fff;box-shadow:0 8px 24px rgba(20,41,79,.18);padding:8px;display:flex;flex-direction:column;gap:6px;min-width:max-content}.edmenu .btn{justify-content:flex-start;white-space:nowrap}
.admtop{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin-bottom:8px}.admtop .ghpubwrap{flex:1;min-width:0;margin:0}
.whoami{margin:0 0 0 auto;font-size:13px;position:relative}.whoami>summary{display:flex;align-items:center;gap:6px;cursor:pointer;list-style:none;background:var(--panel);box-shadow:var(--shadow);padding:5px 10px}.whoami>summary::-webkit-details-marker{display:none}.whoami>summary::after{content:"▾";color:var(--muted);font-size:11px}
.whoami>summary img{width:22px;height:22px;border-radius:50%}.whoami .rolebadge{font-size:11px}
.whomenu{position:absolute;right:0;top:calc(100% + 4px);z-index:20;background:#fff;box-shadow:0 8px 24px rgba(20,41,79,.18);padding:10px;display:flex;flex-direction:column;gap:6px;min-width:200px}.whomenu small{color:var(--muted);word-break:break-all}
.pubbox{padding:8px 12px!important}.pubbox>summary{display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;list-style:none}.pubbox>summary::-webkit-details-marker{display:none}.pubbox>summary .count{margin-left:auto}.pubbox>summary .count::after{content:" ▾"}.pubbox[open]>summary{margin-bottom:8px}
@media (max-width:720px){.edseg{flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}.edseg::-webkit-scrollbar{display:none}.edseg>*{flex:none}.edseg .segsep{white-space:nowrap;writing-mode:horizontal-tb}}
.whoami img{width:28px;height:28px;border-radius:50%}
.whoami small{color:var(--muted)}
.rolebadge{font-size:11.5px;font-weight:700;padding:1px 9px;background:linear-gradient(100deg,#0d3b8c,var(--accent));color:#fff;clip-path:polygon(5px 0,100% 0,calc(100% - 5px) 100%,0 100%)}
.rolebadge.ed{background:var(--muted)}
.empty.login{max-width:560px;margin:30px auto}
.astatus.ok{border-left-color:var(--good)}
.pubrow{display:flex;gap:6px 16px;flex-wrap:wrap;align-items:center}
.mb{display:inline-block;font-size:11.5px;padding:0 7px;border:1px solid var(--line2);background:var(--field);font-weight:700}
.mb.ok{color:var(--good);border-color:currentColor}.mb.mid{color:#d98a00;border-color:currentColor}.mb.warn,.mb.bad{color:var(--bad);border-color:currentColor}
.pres{margin-left:auto;font-size:11px;font-weight:700;color:#fff;background:#e08a00;padding:0 6px;border-radius:2px;white-space:nowrap}
.adm-list button{position:relative}
.field.changed label{color:var(--accent)}
.field.changed input,.field.changed textarea{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.field.clash input,.field.clash textarea{border-color:var(--bad);box-shadow:0 0 0 1px var(--bad) inset}
.astatus.conflict{border-left-color:var(--bad)}
.astatus .row2{margin-top:8px}
.nbadge{display:inline-block;min-width:18px;margin-left:6px;padding:0 5px;border-radius:9px;background:var(--bad);color:#fff;font-size:11px;line-height:18px;text-align:center}
.loglist{display:flex;flex-direction:column;gap:4px}
.logrow{background:var(--panel);box-shadow:var(--shadow)}
.loghead{display:grid;grid-template-columns:7.5em 6em 6em 1fr auto;gap:10px;align-items:center;width:100%;text-align:left;border:0;background:none;padding:8px 12px;font-size:13.5px;color:var(--ink)}
.loghead .lt{color:var(--muted);font-variant-numeric:tabular-nums}
.la{font-weight:700;font-size:12px}.a-delete{color:var(--bad)}.a-create{color:var(--good)}.a-revert{color:#d98a00}
.lk{color:var(--muted);font-size:12px}.lb{color:var(--muted);font-size:12.5px}
.logbody{padding:0 12px 12px}
.chtbl{width:100%;border-collapse:collapse;font-size:12.5px}
.chtbl th,.chtbl td{border:1px solid var(--line);padding:4px 8px;vertical-align:top;text-align:left;white-space:pre-wrap;word-break:break-word}
.chtbl td:nth-child(2){background:rgba(226,61,99,.06)}.chtbl td:nth-child(3){background:rgba(15,158,99,.07)}
.tsrow{border-top:1px solid var(--line);padding:7px 0}.tsrow:first-of-type{border-top:0}
.tshead{display:flex;gap:6px 12px;align-items:center;justify-content:space-between;flex-wrap:wrap;font-size:13.5px}
.tscnt{display:flex;gap:6px;align-items:center;font-size:12px;font-weight:700;flex-wrap:wrap}.tscnt>span{padding:1px 7px;border-radius:9px;background:var(--panel2)}
.tscnt .ok{color:var(--good)}.tscnt .ng{color:#d97a00}.tscnt .na{color:var(--muted)}
.tstbl td{background:none!important;white-space:nowrap}
.osum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:0 0 12px}.osum div{background:var(--panel);box-shadow:var(--shadow);padding:10px 12px}.osum small{display:block;color:var(--sub);font-size:11px}.osum b{font-size:22px}
.ostbl .osname{display:flex;align-items:center;gap:6px}.ostbl .osname img{width:28px;height:28px;object-fit:cover}.osbar{display:inline-block;width:80px;height:6px;background:var(--line2);margin-right:6px;vertical-align:middle}.osbar i{display:block;height:100%;background:var(--accent,#1a7bff)}
.tsans{margin:4px 0 0;font-size:13px;white-space:pre-wrap}
.fblist{align-items:start;display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px}
.fbcard{background:var(--panel);box-shadow:var(--shadow);padding:12px 14px;border-left:4px solid var(--bad);display:flex;flex-direction:column;gap:6px}
.fbcard.st-doing{border-left-color:#e08a00}.fbcard.st-done{border-left-color:var(--good);opacity:.8}.fbcard.st-hold{border-left-color:var(--muted)}
.fbcard header,.fbcard footer{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.fbcard select{border:1px solid var(--line2);background:var(--field);padding:3px 6px;color:var(--ink)}
.fk{font-size:12px;font-weight:700;padding:0 8px;color:#fff;background:var(--bad)}.fk.k-request{background:var(--accent)}.fk.k-other{background:var(--muted)}
.wvhead{margin-bottom:6px}.wvhead select{font:inherit;padding:3px 6px;border:1px solid var(--line2);background:var(--field);color:var(--ink)}
.wvedit{display:flex;flex-direction:column;gap:8px}.wvrow{display:grid;grid-template-columns:5.5em 1fr 1fr;gap:6px;align-items:start}
.wvno{font-size:12.5px;font-weight:900;color:#fff;background:linear-gradient(100deg,#0d3b8c,#1a86ff);padding:4px 6px;text-align:center}
.wvrow textarea{width:100%;box-sizing:border-box}.wvlab small{font-weight:700;color:var(--muted)}@media (max-width:700px){.wvlab{display:none}}@media (max-width:700px){.wvrow{grid-template-columns:1fr}.wvno{justify-self:start}}
.pmh{font-size:13px;border-top:1px solid var(--line);padding:4px 0}.pmh summary{cursor:pointer}.pmhist{margin:4px 0}
.fbtext{margin:0;white-space:pre-wrap;word-break:break-word;font-size:14px}
.fbmore>summary{list-style:none;cursor:pointer}.fbmore>summary::-webkit-details-marker{display:none}
.fbmore[open] .fbclip{display:none}.fbmorel{display:inline-block;margin-top:2px;font-size:12.5px;font-weight:700;color:var(--accent-ink)}
.fbmorel i{font-style:normal}.fbmore .fbmorel .c,.fbmore[open] .fbmorel .o{display:none}.fbmore[open] .fbmorel .c{display:inline}.fbmore[open]>summary{margin-bottom:4px}
.kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin-bottom:14px}
.kpis div{background:var(--panel);box-shadow:var(--shadow);padding:10px 14px;border-left:4px solid var(--accent)}
.kpis small{display:block;color:var(--muted);font-size:12px}.kpis b{font-family:var(--display);font-size:30px;font-weight:600;line-height:1.2}.kpis span{display:block;color:var(--muted);font-size:12px}
.chart{width:100%;height:240px;display:block}
.chart text{font-size:11px;fill:var(--muted)}.chart .gl{stroke:var(--line);stroke-width:1}
.chart .cbar{fill:var(--accent);opacity:.75}.chart g:hover .cbar{opacity:1}
.chart .uvl{fill:none;stroke:#e08a00;stroke-width:2;vector-effect:non-scaling-stroke}.chart .uvd{fill:#e08a00}
.legend{display:flex;gap:6px 14px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--muted);margin-bottom:6px}
.lg-bar{display:inline-block;width:12px;height:12px;background:var(--accent);opacity:.75}.lg-line{display:inline-block;width:16px;height:3px;background:#e08a00}
.mblist{display:flex;flex-direction:column;gap:4px}
.mbrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 4px;border-bottom:1px solid var(--line);font-size:14px}
#admin .seg{flex-wrap:wrap}#admin .seg button{white-space:nowrap}
.apanel.seed{border-left:4px solid #f0a020}
.imgacts{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
.filebtn{cursor:pointer}
.addcol .btn{white-space:nowrap;flex:none}
.steps{margin:4px 0 8px;padding-left:1.4em;font-size:13.5px;line-height:1.8}
#dlgEdit{width:min(1080px,calc(100% - 24px))}
#dlgEdit .dlg{padding:18px 22px 0}
.edhead{display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap;margin:0 40px 10px 0}
.edhead h2{margin:0;font-size:20px;line-height:1.3}.edkind{flex-basis:100%;font-size:11.5px;font-weight:800;color:var(--accent-ink);letter-spacing:.05em}
.edsub{font-size:14px;font-weight:700;color:var(--sub)}.edupd{flex-basis:100%;font-size:11.5px;color:var(--muted)}
#dlgEdit .formfoot{position:sticky;bottom:0;background:#fff;box-shadow:0 -6px 14px rgba(20,41,79,.10);margin:16px -18px -14px;padding:10px 18px 12px;border-top:1px solid var(--line);flex-wrap:nowrap;z-index:5}
#dlgEdit .formfoot .btn.primary{min-width:150px;justify-content:center}
.edlink{background:none;border:0;padding:4px 2px;font:inherit;font-size:12.5px;font-weight:700;color:var(--accent-ink);text-decoration:underline;cursor:pointer;white-space:nowrap}.edlink.danger{color:#c62828}
#dlgEdit .addcol:has(.refname){flex-wrap:wrap;align-items:center;gap:6px 10px}#dlgEdit .addcol .refname{flex:1 1 calc(100% - 90px);min-width:0;white-space:normal}
#dlgEdit .addcol:has(.refname) .btn{flex:none;width:auto;writing-mode:horizontal-tb}
.edimgs{display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap;padding:10px 12px;background:var(--field);margin:8px 0 14px;border:1px solid var(--line)}
.edth,.edfull{display:flex;flex-direction:column;gap:3px}
.edth img,.edth .noimg{width:76px;height:76px;object-fit:cover;display:block;background:var(--soft)}
.edfull img{height:76px;max-width:200px;width:auto!important;object-fit:contain;display:block;background:var(--soft)}
#dlgEdit .edimgbtns{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center}#dlgEdit .edimgbtns .hint{flex-basis:100%;font-size:11.5px}
.edth small,.edfull small{font-size:11px;color:var(--muted)}
.edprog{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center;min-width:240px;padding:10px 12px;border:1px solid var(--accent);background:rgba(26,134,255,.08)}
.edprog .spin{width:18px;height:18px;border:3px solid rgba(26,134,255,.25);border-top-color:var(--accent);border-radius:50%;animation:edspin .8s linear infinite}
.edprog .bar{grid-column:1/-1;display:block;height:6px;background:rgba(26,134,255,.18);margin:0}
.edprog .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),var(--accent2,#19d3ff));transition:width .3s}
.edprog small{grid-column:1/-1;color:var(--muted);font-size:11.5px}
@keyframes edspin{to{transform:rotate(360deg)}}
.edimgbtns{display:flex;flex-direction:column;gap:6px;align-items:flex-start;max-width:360px}
.dlg .filebtn{display:inline-flex;margin:0;font-weight:700}
.preslist{font-size:13px;margin:-4px 0 10px;display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}
.preslist .pres{margin:0}
.edtool{margin-bottom:10px}
#dlgEdit .formfoot{padding-bottom:14px}
.seedbox{max-width:760px;margin:20px auto}
.ghnewbar{display:flex;flex-direction:column;gap:6px}
.datechip{padding:3px 4px 3px 8px}
.opticon{display:inline-grid;place-items:center;width:24px;height:24px;border:1px dashed var(--line2);cursor:pointer;font-size:13px;color:#9fb3d1;margin:0!important;background:#0d2346}
.opticon img{width:22px;height:22px;object-fit:contain}
.evgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:12px}
.evcard{display:flex;flex-direction:column;text-align:left;border:0;background:var(--panel);box-shadow:var(--shadow);padding:0;cursor:pointer;color:var(--ink);overflow:hidden}
.evcard:hover{background:var(--soft)}
.evimg{display:block;aspect-ratio:16/7;background:var(--soft);overflow:hidden}
.evimg img,.evimg .noimg{width:100%;height:100%;object-fit:cover;display:block}
.evnoimg{display:grid!important;place-items:center;color:var(--muted);font-size:13px}
.evinfo{display:flex;flex-direction:column;gap:4px;padding:10px 12px}
.evinfo b{font-size:16px}
.evchars{display:flex;gap:4px;flex-wrap:wrap}
.evchars img{width:34px;height:34px;object-fit:cover}
.tag{display:inline-block;font-size:12px;padding:1px 8px;background:var(--panel2);border:1px solid var(--line2);margin:0 4px 4px 0}
.linkrow{display:flex;gap:6px 8px;flex-wrap:wrap;align-items:center;margin:4px 0}
.linkrow>b{font-size:12.5px;min-width:4.5em;color:var(--accent-ink)}
.linkimg{width:48px;height:48px;object-fit:cover}
.edseg{flex-wrap:wrap;align-items:center}
.segsep{font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.1em;margin:0 4px 0 10px;padding-left:10px;border-left:2px solid var(--line2)}
.fgroup{margin:0 0 14px;padding:12px 14px 14px;background:var(--field);border:1px solid var(--line)}
.fgh{margin:0 0 10px;font-size:13px;font-weight:900;color:var(--accent-ink);letter-spacing:.12em;display:flex;align-items:center;gap:8px}
.fgh::before{content:"";width:4px;height:14px;background:linear-gradient(var(--accent),var(--accent2))}
.fgnote{margin:-4px 0 10px!important}
.fields2{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px 14px}
.fields2.numgrid{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
.fields2 .field.long{grid-column:1/-1}
.field select{border:1px solid var(--line2);background:var(--panel2);padding:6px 8px;border-radius:2px;width:100%;font-size:14px;color:var(--ink)}
.field.numf input{text-align:right;font-variant-numeric:tabular-nums}
.field.idf input{background:transparent;border-style:dashed;color:var(--muted)}
.field.idf small{font-size:11px}
.field.masterf .mval{padding:6px 8px;border:1px dashed var(--line2);font-size:14px;min-height:32px}
.req{color:var(--bad);font-size:10.5px;font-weight:700}
.cpchips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}
.cpchip{display:inline-flex;align-items:center;gap:6px;background:var(--panel2);border:1px solid var(--line2);padding:2px 4px 2px 2px;font-size:13px;font-weight:700}
.cpchip img{width:26px;height:26px;object-fit:cover}
.cpchip button{border:0;background:none;color:var(--muted);cursor:pointer;font-size:12px}
.addcolbox{margin:4px 0 0;font-size:13px;color:var(--muted)}
.addcolbox summary{cursor:pointer}
.optgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
.optcard{margin:0}
.optchips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.optchip{display:inline-flex;align-items:center;gap:4px;background:var(--field);border:1px solid var(--line2);padding:3px 6px;font-size:13.5px}
.optchip small{color:var(--muted);font-size:11px}
.optchip button{border:0;background:none;color:var(--muted);cursor:pointer;padding:0 2px;font-size:13px}
.optchip button:hover{color:var(--accent)}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.pcard{display:flex;gap:12px;align-items:flex-start;text-align:left;border:0;background:var(--panel);box-shadow:var(--shadow);padding:10px;cursor:pointer;color:var(--ink);position:relative}
.pcard:hover{background:var(--soft)}
.gdlist{display:grid;gap:10px}
.gditem{padding:10px 12px}
.gdhead{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.gdhead .gdt{flex:1 1 220px;font-weight:700}
.gdbody{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
.gdbody textarea{width:100%;min-height:80px;font-size:13.5px;line-height:1.6}
.gdprev{box-shadow:none;border:1px dashed var(--line2);padding:8px 12px;font-size:13.5px}
.gdprev p,.gdprev li{font-size:13.5px}
@media (max-width:820px){.gdbody{grid-template-columns:1fr}}
.tagcats{display:grid;gap:8px}
.tagcat>b{font-size:12.5px;color:var(--accent-ink)}
.tagopts{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.tagopt{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line2);background:var(--field);padding:3px 8px;font-size:12.5px;cursor:pointer;border-radius:3px}
.field .tagopt{display:inline-flex;flex-direction:row;align-items:center;gap:5px;margin:0;font-weight:500;color:var(--ink);letter-spacing:0}
.field .tagopt input[type=checkbox]{width:auto;height:auto;min-height:0;padding:0;margin:0;border:0;box-shadow:none;flex:none;accent-color:var(--accent)}
.tagopt.on{border-color:var(--accent);background:var(--soft)}
.tagopt.edited{outline:2px dashed #e0a400;outline-offset:1px}
.tagopt small{font-size:10px;color:var(--muted);border:1px solid var(--line2);padding:0 3px;border-radius:2px}
.tdall{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px}
.tdall .tdbar{flex:1 1 240px;height:14px}.tdbig{font-family:var(--display);font-size:26px;font-weight:700;color:var(--accent-ink)}
.tdlist{display:grid;gap:6px;margin-bottom:12px}
.bmx{background:var(--panel);box-shadow:var(--shadow);padding:6px 12px}
.bmx summary{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,200px) 44px auto;gap:10px;align-items:center;cursor:pointer;list-style:none}
.bmxt{border-collapse:collapse;font-size:13px;margin:8px 0}.bmxt th,.bmxt td{padding:3px 8px;text-align:center;border-bottom:1px solid var(--line)}
.bmxt td.ok{color:var(--good);font-weight:700}.bmxt td.ng{color:var(--muted)}.bmxt tr.part td:last-child{color:#c08000;font-weight:700}.bmxt tr.none td:last-child{color:var(--bad,#c33)}
.tdrow{background:var(--panel);box-shadow:var(--shadow);padding:8px 12px}
.tdrow.done{opacity:.8}
.tdhead{display:grid;grid-template-columns:22px minmax(0,1fr) minmax(90px,200px) 44px auto;gap:10px;align-items:center;width:100%;border:0;background:none;text-align:left;cursor:pointer;color:var(--ink);padding:2px 0}
.tdchk{width:20px;height:20px;border:2px solid var(--line2);display:grid;place-items:center;color:#fff;font-weight:900;font-size:12px}
.tdrow.done .tdchk{background:var(--good);border-color:var(--good)}
.tdt{display:grid}.tdt small{color:var(--muted);font-size:12px}
.tdbar{display:block;height:10px;background:var(--soft);border-radius:6px;overflow:hidden}.tdbar i{display:block;height:100%;border-radius:6px}
.tdpct{font-family:var(--display);font-weight:700;text-align:right}
.tdmeta{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0 0 32px}
.tdsub{display:grid;grid-template-columns:8em minmax(90px,240px) auto;gap:8px;align-items:center;margin:8px 0 2px 32px}
.tdfields{display:flex;flex-wrap:wrap;gap:4px 12px;margin:8px 0 0 32px;font-size:12.5px}
.tdmiss{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 0 32px}.tdmiss .tag{cursor:pointer;border:1px solid var(--line2);background:var(--field)}
.tdform{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:6px 10px;margin:8px 0 0 32px}.tdform .wide{grid-column:1/-1}.tdform label{display:grid;gap:2px;font-size:12px}
@media (max-width:820px){.tdhead{grid-template-columns:22px minmax(0,1fr) 44px}.tdhead .tdbar,.tdhead .tdlab{grid-column:2/-1}.tdmeta,.tdsub,.tdfields,.tdmiss,.tdform{margin-left:0}}
.tmpick{min-width:9em;max-width:16em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;justify-content:flex-start}
.lockbar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}.lockbar .btn{margin-left:auto}
#edBody .locked{opacity:.45;cursor:not-allowed}
#dlgPick,#dlgBulk{width:min(1100px,calc(100% - 24px));margin-top:4vh;margin-bottom:auto}
.bkgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:6px;align-content:start}
.bkrow{display:grid;grid-template-columns:40px minmax(0,1fr) auto auto;gap:8px;align-items:center;padding:4px 8px;background:var(--panel);border:1px solid var(--line2)}
.bkrow img,.bkrow .noimg{width:40px;height:40px;object-fit:cover;display:block}.bkrow b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bkrow .chips{gap:3px;flex-wrap:nowrap}.bkrow .chip{padding:2px 7px;font-size:12px}.bkrow.bkch{border-color:var(--accent);box-shadow:inset 3px 0 0 var(--accent)}
.pkhead{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.pkhead h2{margin:0}.pkhead .search{flex:1;min-width:200px}
.pkfil{display:flex;gap:6px 12px;flex-wrap:wrap;align-items:center;margin:8px 0}
.pkgrid{height:min(58vh,560px);overflow:auto;padding:2px}
.pkgrid .ccards{grid-template-columns:repeat(auto-fill,minmax(170px,1fr))}
.pkcard .ccname b{font-size:15px}
.pkcur{outline:4px solid #ffd54a;outline-offset:-4px}
.pkrow{display:flex;gap:6px 8px;align-items:center;flex-wrap:wrap}.pkfil .qbar{width:100%}
.pkused{opacity:.55}
.synrows{display:grid;gap:6px}
.synrow{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--line);background:var(--field);padding:6px 8px;border-radius:3px}
.synin{flex:1;display:grid;gap:4px}
.synin textarea{min-height:44px}
.teamcard .tmfaces{display:flex;gap:3px;flex-wrap:wrap;margin:4px 0}
.teamcard .tmfaces img{width:34px;height:34px;border-radius:5px;object-fit:cover}
.tmslots{display:grid;gap:6px}
.tmslot{display:flex;align-items:center;gap:6px;flex-wrap:wrap;border:1px solid var(--line);background:var(--field);padding:6px 8px;border-radius:3px}
.tmslot .tmno{font-family:var(--display);font-weight:700;color:var(--muted);width:1.2em;text-align:center}
.tmslot .tmimg img,.tmslot .tmimg .noimg{width:34px;height:34px;border-radius:5px;object-fit:cover;display:block;background:var(--soft)}
.tmslot .tmin{flex:1 1 140px;min-width:120px}
.tmslot select{width:auto}
.tmslot small.err{width:100%;margin-left:2em}
.pcard>img,.pcard>.noimg{width:64px;height:64px;object-fit:cover;flex:none;background:var(--soft)}
.ptags img{width:16px;height:16px;object-fit:contain}
.pinfo{display:flex;flex-direction:column;gap:3px;min-width:0}
.pinfo b{font-size:16px}
.ptags{display:flex;gap:4px 10px;flex-wrap:wrap;font-size:12.5px}
.ptags span{display:inline-flex;align-items:center;gap:3px}
.ptags .miss{color:var(--bad)}
/* データ編集の一覧（UI 見直し 2026-12）：表の名前と「＋ 追加」を1行に。一覧の中の題名は出さない。説明は紺 */
.edlhead{display:flex;align-items:center;gap:8px;margin:4px 0 10px;flex-wrap:nowrap}
.edlhead h2{margin:0;font-weight:900;font-size:24px;line-height:1.1;display:inline-flex;flex-direction:column;transform:skewX(-8deg);color:var(--ink);white-space:nowrap}
.edlhead h2 small{font-family:var(--display);font-weight:600;font-size:11px;letter-spacing:.3em;color:var(--accent)}
.edlhead #edtools{min-width:0}
.edlhead .edadd{padding:8px 16px;font-size:14px;white-space:nowrap}
.edlhead .edmore>summary{padding:8px 12px;font-size:13px}
#admlist>.toolbar>h2,#admlist .toolbar:first-child>h2{display:none}
#admlist>.toolbar{margin-top:0}
#admlist>.toolbar>.count{color:#14294f;font-weight:700}
.ptags .ico,.ptags svg{width:14px;height:14px}
#admlist>.toolbar .search{flex:1;min-width:0}
#admlist>p.hint{color:#14294f;font-size:12.5px;line-height:1.5;margin:-4px 0 10px!important}
.edseg .segsep{background:#14294f;color:#fff;border:0;padding:3px 8px;margin:0 2px 0 8px;letter-spacing:.05em;align-self:center}
@media (max-width:720px){
  .evgrid{grid-template-columns:1fr;gap:8px}
  .evcard{display:grid;grid-template-columns:120px 1fr;align-items:stretch}
  .evcard .evimg{aspect-ratio:auto;height:100%;min-height:78px}
  .evcard .evinfo{padding:8px 10px;gap:2px;min-width:0}
  .evcard .evinfo b{font-size:14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .evcard .evchars img{width:26px;height:26px}
  .evcard .evnoimg{font-size:11px;padding:4px;text-align:center}
  .pgrid{gap:8px}
  .pcard{padding:8px;gap:10px}
  .pinfo b{font-size:15px}
}
/* 編集画面のスマホ（UI 見直し 2026-12）：横いっぱい・余白を詰める・短い欄は2列・自動の値は小さく */
@media (max-width:720px){
  #dlgEdit{width:calc(100% - 10px)!important;max-width:none}
  #dlgEdit .dlg{padding:14px 12px 0}
  #dlgEdit .formfoot{margin:12px -12px -14px;padding:10px 12px 12px}
  #dlgEdit .edhead{margin:0 44px 8px 0}
  #dlgEdit .fgroup{padding:0 10px 12px;margin:0 0 10px}
  #dlgEdit .fgh{margin:0 -10px 8px!important}
  #dlgEdit .fgnote{font-size:12px;line-height:1.5;margin:0 0 8px}
  #dlgEdit .fields2,#dlgEdit .fields2.numgrid{grid-template-columns:1fr 1fr;gap:6px 10px}
  #dlgEdit .fields2>.field{min-width:0}
  #dlgEdit .fields2>.field.long,#dlgEdit .fields2>.field:has(textarea),#dlgEdit .fields2>.field:has(.refname),#dlgEdit .fields2>.field:has(.tagcats),#dlgEdit .fields2>.field:has([data-reid]){grid-column:1/-1}
  #dlgEdit .field label{font-size:12px;margin:4px 0 3px!important}
  #dlgEdit .field input,#dlgEdit .field select{font-size:14px;padding:6px 8px;min-height:36px}
  #dlgEdit .field.idf small,#dlgEdit .field.masterf small{font-size:10.5px;line-height:1.35}
  #dlgEdit .field.idf input,#dlgEdit .field.masterf .mval{min-height:32px;padding:5px 8px;font-size:13px}
  #dlgEdit .edimgs{padding:8px 10px;gap:8px 10px;margin:6px 0 10px}
  #dlgEdit .edth img,#dlgEdit .edth .noimg{width:64px!important;height:64px!important}
  #dlgEdit .edfull img{height:64px!important;max-width:150px}
  #dlgEdit .edimgbtns{gap:6px;justify-content:flex-start;flex-direction:row!important;max-width:none;align-items:center}
  #dlgEdit .edimgbtns>.btn,#dlgEdit .edimgbtns>label.btn{width:auto;flex:none;margin:0}
  #dlgEdit .edimgbtns .btn{padding:6px 10px!important;font-size:12.5px!important;width:auto!important;min-height:0}
}
/* ご意見・Tips（UI 見直し 2026-12）：題名とボタンを1行、絞り込みは等分のボタン、説明は1行、削除・メモは小さい文字、Tips の保存は下に固定 */
.fbhint{color:#14294f!important;font-size:12.5px;margin:0 0 10px!important}
.edlink2{white-space:nowrap;background:none;border:0;padding:4px 2px;font-size:13px;font-weight:700;color:var(--accent-ink);text-decoration:underline;cursor:pointer}
.edlink2.red{color:var(--bad)}
.fbmeta{font-size:11.5px}
.fbcard footer select{font-size:13px;padding:5px 8px}
.tpntop{display:flex;align-items:center;gap:8px;margin:0 0 6px}
.tpnback{background:#fff;border:0;padding:6px 12px;font-weight:800;font-size:14px;color:#14294f;cursor:pointer;box-shadow:0 2px 8px rgba(20,41,79,.12)}
.tpnst{position:relative;display:inline-flex}.tpnst select{appearance:none;-webkit-appearance:none;border:0;border-radius:999px;padding:5px 24px 5px 11px;font-size:13px;font-weight:800;color:#fff;background:#6b7a90 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23fff' stroke-width='1.6' fill='none'/%3E%3C/svg%3E") no-repeat right 10px center/10px 6px;cursor:pointer}
.tpnst.st-edit select{background-color:#2f7de1}.tpnst.st-review select{background-color:#e08a00}.tpnst.st-pub select{background-color:#1f9d55}
.tpnst select option{color:#14294f;background:#fff}
.tpnmode{margin:0;padding:6px 12px;font-size:13px;min-width:92px;justify-content:center}
.tpnwrap{padding-bottom:58px}.tpnwrap.tpnwide{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}
.tpnote{background:#fff;padding:12px 14px 10px;box-shadow:0 4px 18px rgba(20,41,79,.10);display:flex;flex-direction:column;gap:6px}
.tpnwide .tpnote{padding:24px 32px 16px}
.tpnote textarea,.tpnote input{border:0;outline:0;background:transparent;color:#14294f;font-family:inherit;width:100%;resize:none;padding:0;box-shadow:none}
.tpnote .tpnt{font-size:20px;font-weight:900;line-height:1.4;overflow:hidden}
.tpnote .tpntags{font-size:13px;color:var(--accent-ink);font-weight:700;padding:0 0 6px;border-bottom:1px solid #e6edf6}
.tpnote .tpnb{font-size:16px;line-height:1.8;min-height:30vh;overflow:hidden;padding-top:6px}
.tpnote ::placeholder{color:#a9b4c4;font-weight:inherit}
.tpnmeta{display:flex;flex-direction:column;gap:6px;border-top:1px solid #e6edf6;padding-top:10px;margin-top:auto;font-size:11.5px}
.tpnlinks{display:flex;gap:16px}.tpnlinks .edlink2{font-size:12.5px;padding:2px 0}
.tpnprev .tipbody{box-shadow:none;padding:0;background:none}
.tpnpt{font-size:24px;font-weight:900;line-height:1.45;margin:0;color:#14294f}.tpnptags{margin:2px 0 12px;font-size:13px;color:var(--accent-ink);font-weight:700}
.tpnside{position:sticky;top:70px;max-height:calc(100vh - 160px);overflow:auto}.tpnsideh{font-size:12px;font-weight:800;color:#14294f;margin:0 0 6px;letter-spacing:.1em}
.tpnside .tpnote{min-height:0;box-shadow:none;border:1px dashed #b9c8dc}
.tpnbar{position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;align-items:center;gap:0;background:#fff;padding:3px 8px calc(3px + env(safe-area-inset-bottom));box-shadow:0 -6px 18px rgba(20,41,79,.14)}
.tpnbar .btn.primary{min-width:84px;justify-content:center;padding-top:7px;padding-bottom:7px}
.tpnb1{display:flex;flex-direction:column;align-items:center;gap:0;background:none;border:0;color:#14294f;padding:3px 6px;cursor:pointer;min-width:46px}
.tpnb1 .ico{width:19px;height:19px}.tpnb1 small{font-size:10.5px;font-weight:700}
.tpnb1.tpnplus{color:#fff;background:#14294f;border-radius:6px;margin-right:4px}
.tpnsh{position:fixed;inset:0;z-index:60;background:rgba(10,20,40,.45);display:flex;align-items:flex-end;justify-content:center}
.tpnshb{background:#fff;width:100%;max-width:640px;max-height:78vh;overflow:auto;padding:14px 14px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 30px rgba(0,0,0,.2);animation:tpnup .18s ease-out}
@keyframes tpnup{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
.tpnshh{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;font-size:15px;color:#14294f}
.tpnx{background:none;border:0;font-size:18px;color:#14294f;cursor:pointer;padding:2px 6px}
.tpngrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.tpngrid button{display:flex;flex-direction:column;align-items:center;gap:5px;background:#f2f6fb;border:0;padding:12px 4px;color:#14294f;font-size:12px;font-weight:700;cursor:pointer}
.tpngrid .ico{width:26px;height:26px}
.tpnshemb .tpemb{border:0;background:none;padding:0}
.tpncf{align-items:center}.tpncfb{background:#fff;padding:18px;width:min(340px,92vw);display:flex;flex-direction:column;gap:8px;color:#14294f}.tpncfr{display:flex;gap:8px;justify-content:space-between;margin-top:6px}.tpncfr .btn{flex:1;justify-content:center}
@media (max-width:720px){
  .seg.fbseg,.seg.tpseg{display:grid!important;gap:6px;margin-bottom:10px}
  .seg.fbseg{grid-template-columns:repeat(3,1fr)}
  .seg.tpseg{grid-template-columns:repeat(5,1fr)}
  .seg.fbseg>button,.seg.tpseg>button{margin:0;padding:7px 2px;font-size:12px;white-space:nowrap;text-align:center;justify-content:center}
  .seg.tpseg>button{font-size:11px}
  .fblist{gap:8px}
  .fbcard{padding:10px 12px;gap:5px}
  .tplist{gap:6px!important}
  .tprow{padding:9px 10px!important;row-gap:4px!important}
  .tprow .tpw{grid-column:2}
  .tprow .tpw small{font-size:11px}
}
/* 入力状況（UI 見直し 2026-12）：上にグループごとの％（押すとそこへ）、項目は1行（名前・右に％と件数・下に細い棒）、バベルの階層は表をやめてカード（まだの項目を赤い札で） */
.tdsum{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 12px}
.tdst{display:flex;flex-direction:column;gap:3px;align-items:flex-start;background:#fff;border:0;padding:8px 10px;box-shadow:0 2px 8px rgba(20,41,79,.10);cursor:pointer;color:#14294f;text-align:left}
.tdst small{font-size:11.5px;font-weight:700;color:#5b6b82}.tdst b{font-family:var(--display);font-size:20px;line-height:1.1}.tdst .tdbar{width:100%;height:5px}
.tdst.done b{color:var(--good)}
.tdgh{scroll-margin-top:120px}
.tdsubh{font-size:12.5px;color:#14294f;margin:4px 0 6px;font-weight:700}
.tdlist{gap:5px}
.tdrow{padding:9px 12px}
.tdrow .tdhead,.bmx summary{display:grid!important;grid-template-columns:20px minmax(0,1fr) auto!important;gap:4px 10px!important;align-items:center;padding:0}
.bmx summary{grid-template-columns:minmax(0,1fr) auto!important}
.tdrow .tdhead .tdbar,.bmx summary .tdbar{grid-column:2/-1!important;height:5px}
.bmx summary .tdbar{grid-column:1/-1!important}
.tdchk{width:18px;height:18px;border-radius:50%;font-size:11px}
.tdt b{font-size:14px;line-height:1.35}
.tdnum{display:flex;align-items:baseline;gap:6px;white-space:nowrap}.tdnum b{font-family:var(--display);font-size:16px;color:#14294f}.tdnum small{font-size:11.5px;color:var(--muted)}
.tdrow.done .tdnum b{color:var(--good)}
.tdnote{margin:6px 0 0 30px;font-size:12px;color:var(--muted)}
.bmx{padding:9px 12px}
.bmxl{display:grid;gap:4px;margin:10px 0 2px}
.bmxf{display:grid;grid-template-columns:5.2em minmax(0,1fr) auto;gap:8px;align-items:center;background:#f4f7fb;border:0;padding:7px 10px;text-align:left;cursor:pointer;color:#14294f}
.bmxf b{font-size:13px}.bmxf small{font-weight:700;font-size:12px;color:#c08000}
.bmxf.full{opacity:.65}.bmxf.full small{color:var(--good)}
.bmxc{display:flex;flex-wrap:wrap;gap:3px}.bmxc i{font-style:normal;font-size:11px;font-weight:700;color:#c62f3e;background:#fde8ea;padding:1px 6px;border-radius:3px}.bmxc em{font-style:normal;font-size:11.5px;color:var(--good);font-weight:700}
@media (min-width:821px){.tdsum{grid-template-columns:repeat(6,1fr)}}
@media (max-width:820px){.tdfields,.tdmiss,.tdsub,.tdnote{margin-left:0}}
/* お知らせ（UI 見直し 2026-12）：一覧は押すと編集のカード、編集は Tips と同じ白い1枚 */
.nwcard{position:relative;display:flex;flex-direction:column;gap:4px;align-items:flex-start;text-align:left;width:100%;background:#fff;border:0;padding:10px 34px 10px 12px;box-shadow:0 2px 8px rgba(20,41,79,.10);cursor:pointer;color:#14294f}
.nwcard b{font-size:15px;line-height:1.4}.nwcard small{font-size:12px;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.nwc1{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.nwcard .ncat{font-size:11px;font-weight:800;color:#fff;padding:2px 8px;background:#2f7de1}
.ncat.nwcat-important{background:#d93a4f}.ncat.nwcat-update{background:#1f9d55}
.nwpin{display:inline-flex;align-items:center;gap:2px;font-size:11px;font-weight:700;color:#14294f}
.nwgo{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-style:normal;font-size:20px;color:#8aa0bd}
.tpnst.nwcat-info select{background-color:#2f7de1}.tpnst.nwcat-important select{background-color:#d93a4f}.tpnst.nwcat-update select{background-color:#1f9d55}
.nwopts{display:flex;flex-wrap:wrap;gap:6px;padding:2px 0 8px;border-bottom:1px solid #e6edf6}
.nwchip{display:inline-flex;align-items:center;gap:5px;background:#f2f6fb;padding:5px 10px;font-size:12.5px;font-weight:700;color:#14294f;cursor:pointer}
.tpnote .nwchip input{width:auto!important;flex:none}.nwchip input[type=checkbox]{margin:0;width:15px!important;height:15px}.nwchip{white-space:nowrap}
.tpnote .nwchip input[type=date]{width:auto;font-size:12.5px;font-weight:700;color:#14294f}
.nwbarh{font-size:11.5px}
.nwpv .news{border:0;box-shadow:none;margin:0}
/* 画像（UI 見直し 2026-12）：まとめて入れる・設定だけ。種類は等分のボタン、ファイルは1枚ずつのカード、アップロードは下に固定 */
.seg.imseg{display:grid!important;grid-template-columns:repeat(5,1fr);gap:5px;margin:0 0 8px}
.seg.imseg>button{margin:0;padding:7px 2px;font-size:12px;white-space:nowrap;justify-content:center;text-align:center}
.imstat{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#fff;padding:8px 12px;margin:0 0 8px;font-size:13px;color:#14294f;box-shadow:0 2px 8px rgba(20,41,79,.10)}
.imstat .edlink2{margin-left:auto;font-size:12.5px}.imok{margin-left:auto;color:var(--good);font-weight:700;font-size:12.5px}
.imghok{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:12.5px;padding:7px 12px!important}.imghl{display:flex;gap:12px;margin-left:auto}.imghl .edlink2{font-size:12px;padding:0}
.imup{padding:10px!important}
.imdrop{display:flex!important;flex-direction:column;align-items:center;gap:4px;padding:18px 12px!important;text-align:center;cursor:pointer;color:#14294f}
.imdrop input{position:absolute;width:1px;height:1px;opacity:0}
.imdi{width:44px;height:44px;border-radius:50%;background:#14294f;color:#fff;display:grid;place-items:center}.imdi .ico{width:24px;height:24px}
.imdrop b{font-size:15px}.imdrop.small{flex-direction:row;padding:8px 12px!important;gap:10px}.imdrop.small .imdi{width:32px;height:32px}.imdrop.small small{display:none}.imdrop small{font-size:12px;color:var(--muted)}
.imlist{display:grid;gap:6px;margin-top:10px}
.imcard{display:grid;grid-template-columns:64px minmax(0,1fr);gap:10px;align-items:start;background:#f4f7fb;padding:8px;border-left:3px solid transparent}
.imcard.on{border-left-color:var(--accent)}
.imck{position:relative;display:block}.imck img{width:64px;height:64px;object-fit:cover;display:block}.imck input{position:absolute;left:3px;top:3px;width:18px;height:18px;margin:0}
.imb{display:grid;gap:4px;min-width:0}.imr1{display:flex;align-items:center;gap:6px}.imr1 .fname{flex:1;min-width:0;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#5b6b82}
.imb select{width:100%;font-size:13px;padding:6px 8px;border:1px solid var(--line2);background:#fff;color:var(--ink)}
.imb small{font-size:11.5px}
.imnote{margin:8px 0 60px;font-size:12px}
.imbar{gap:8px}.imbar .btn{padding-top:8px;padding-bottom:8px}
/* ガイド・Q&A（UI 見直し 2026-12）：1項目1枚のカード（右に ▲▼）、編集は Tips と同じ白い1枚 */
.seg.gdseg{grid-template-columns:1fr 1fr!important}
.gdcards{display:grid;gap:6px}
.gdcard{display:flex;align-items:stretch;background:#fff;box-shadow:0 2px 8px rgba(20,41,79,.10)}
.gdmain{flex:1;min-width:0;display:flex;gap:10px;align-items:flex-start;text-align:left;background:none;border:0;padding:10px 8px 10px 12px;cursor:pointer;color:#14294f}
.gdno{flex:none;width:26px;height:26px;display:grid;place-items:center;background:#14294f;color:#fff;font-size:12.5px;border-radius:50%}
.gdtx{display:grid;gap:3px;min-width:0}.gdtx b{font-size:14.5px;line-height:1.4}.gdtx small{font-size:12px;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.gdmv{display:flex;flex-direction:column;border-left:1px solid #e6edf6}
.gdmv button{flex:1;width:38px;background:none;border:0;color:#5b7aa6;font-size:11px;cursor:pointer}.gdmv button:disabled{color:#d3dce8;cursor:default}
.gdmv button+button{border-top:1px solid #e6edf6}
.gdpos{font-size:12px;color:#14294f;font-weight:700}
.gdhow{font-size:11.5px}
.gdbarh{font-size:11.5px;white-space:nowrap}.gdbar .btn{white-space:nowrap}.gdbarh b{color:#d93a4f}.gdbar{gap:10px}
.gdpvh{margin:0 0 8px;font-size:18px;color:#14294f}
/* 文章エディタ（UI 見直し 2026-12）：編集画面の欄は公開サイトと同じ見た目で、押すと下から全画面の白い1枚 */
.txf{position:relative;display:block;width:100%;text-align:left;background:#fff;border:0;border-left:3px solid #d4deea;padding:10px 64px 10px 12px;cursor:pointer;color:var(--ink);font:inherit;box-shadow:0 1px 4px rgba(20,41,79,.10);transition:border-color .15s}
.txf:hover{border-left-color:var(--accent)}.txf:not(.empty){border-left-color:var(--accent)}
.txf.empty{background:#f6f9fc;box-shadow:none;border:1px dashed #c3d0e0;padding:12px 64px 12px 12px}.txf.empty .txfb{color:#8b9ab0}
.txfb{font-size:13.5px;line-height:1.7;max-height:12em;overflow:hidden}.txfb *{pointer-events:none}
.txfp{position:absolute;right:8px;top:8px;display:inline-flex;align-items:center;gap:3px;font-size:12px;font-weight:700;color:var(--accent);background:#eef5ff;border-radius:999px;padding:3px 10px;white-space:nowrap}.txfp .ico{width:13px;height:13px}
.txf.empty .txfp{top:50%;transform:translateY(-50%)}
.txt p{margin:0 0 .5em}.txt p:last-child,.txt ul:last-child,.txt ol:last-child{margin-bottom:0}.txt ul,.txt ol{margin:.1em 0 .5em;padding-left:1.3em}.txt b{font-weight:800}
.wvrow .txf{min-height:52px}
dialog#dlgTx{position:fixed;inset:0;width:100%;max-width:760px;height:100%;max-height:none;margin:0 auto;padding:0;border:0;background:#fff;display:flex;flex-direction:column;overflow:hidden}
dialog#dlgTx:not([open]){display:none}
dialog#dlgTx::backdrop{background:rgba(10,20,40,.55)}
.txtop{display:flex;align-items:center;gap:8px;padding:12px 52px 6px 16px;position:relative;flex:none}
.txh{flex:1;min-width:0;display:grid;gap:1px}.txh small{font-size:11.5px;color:#7d8da4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.txh b{font-size:17px;color:#14294f}
.txtop .txx{position:absolute;right:14px;top:14px;background:none;border:0;color:#14294f;font-size:20px;cursor:pointer;transform:none}
.txmode{flex:none;display:flex;gap:0;margin:4px 16px 0;border-bottom:1px solid #e3eaf3}
.txmode button{flex:none;background:none;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;padding:8px 14px;font-size:13.5px;font-weight:700;color:#8b9ab0;cursor:pointer}
.txmode button[aria-pressed="true"]{color:#14294f;border-bottom-color:var(--accent)}
.txscroll{flex:1;overflow:auto;padding:4px 0 76px}
.txpaper{box-shadow:none!important;background:none!important;padding:10px 16px!important;min-height:0}
.txpaper .tpnb{min-height:200px;font-size:16px;line-height:1.8}
.txprev{box-shadow:none!important;background:none!important;padding:14px 16px!important}
.txprev .txt{font-size:15px;line-height:1.8;color:var(--ink)}
.txhow{margin:0 16px;font-size:11.5px;color:#8b9ab0}
dialog#dlgTx .txbar{position:absolute;left:0;right:0;bottom:0;border-top:1px solid #e3eaf3;box-shadow:none}
/* 書いている間の書式の色（hlWire）。写し（.hlm）と textarea（.hlin）は同じ文字・同じ位置 */
.hlw{position:relative}
.hlm{position:absolute;inset:0;pointer-events:none;white-space:pre-wrap;overflow-wrap:break-word;word-break:normal;color:#14294f;overflow:hidden;min-height:0!important;height:auto!important}
.hlin{position:relative;color:transparent!important;-webkit-text-fill-color:transparent;caret-color:#14294f;background:transparent!important;white-space:pre-wrap;overflow-wrap:break-word}
.hlin::placeholder{-webkit-text-fill-color:#a9b4c4;color:#a9b4c4}
.hlin::selection{background:rgba(47,125,225,.25)}
.hlm .hk{color:#b8c4d4}.hlm .hb{text-shadow:.45px 0 0 currentColor,-.45px 0 0 currentColor;color:#0b1a35}
.hlm .hm{color:var(--accent);text-shadow:.4px 0 0 currentColor}
.hlm .he{color:#1f6fd1;background:#e6f0ff;border-radius:4px}
.hlm .hl{color:#1f6fd1;text-decoration:underline}
.hlm .hh{color:#14294f;text-shadow:.5px 0 0 currentColor;background:linear-gradient(transparent 70%,#dbe8ff 70%)}
.txhow{display:flex;justify-content:space-between;gap:10px}#txCnt{flex:none;font-variant-numeric:tabular-nums}
/* 編集画面をそろえる（UI 見直し 2026-12）：Tips・お知らせ・ガイドの編集も文章エディタと同じ白い1枚（地も白・紙の影なし・編集／プレビューはタブ） */
body.pged #admin,body.pged main#adminMain{background:#fff}
.tpntop{background:#fff;margin:0;padding:10px 4px 4px;box-shadow:0 0 0 100vmax #fff;clip-path:inset(0 -100vmax)}
.tpntop .tpnback{background:none;box-shadow:none;border:0;padding:6px 2px;color:#14294f;font-weight:800;transform:none}
.tpntop .tpnback::before,.tpntop .tpnback::after{display:none}
.pgtabs{margin:0 0 0;padding:0 4px;background:#fff;box-shadow:0 0 0 100vmax #fff;clip-path:inset(0 -100vmax)}
.tpnwrap{background:#fff;box-shadow:0 0 0 100vmax #fff;clip-path:inset(0 -100vmax);min-height:70vh}
.tpnwrap .tpnote{box-shadow:none;padding:12px 4px 10px}
/* 白い紙（Tips・お知らせ・ガイドの編集とプレビュー）の中は、サイトがダークモードでもライトモードの色で描く（明るい文字が白い紙に溶けて読めなくなるため。埋め込みのカードも白地に濃い文字になる） */
body[data-tab="admin"] #admin,body[data-tab="admin"] dialog,.tpnwrap,.txpaper{--ink:#0d2346;--muted:#56719b;--sub:#3f5a80;--line:rgba(13,35,70,.13);--line2:rgba(13,35,70,.22);--panel:#fff;--panel2:#f3f8ff;--field:#fff;--stick:#eef6ff;--accent:#1a86ff;--accent-ink:#0b4fb3;--soft:#e8f3ff;--shadow:0 4px 14px rgba(18,78,160,.12);color:var(--ink)}
.tpnwide .tpnote{padding:16px 8px}
.tpnwide .tpnside{border-left:1px solid #e3eaf3;padding-left:16px}
/* 変更履歴（UI 見直し 2026-12） */
.lgsel select{border:1px solid #c9d6e6;background:#fff;color:#14294f;font-weight:700;font-size:13px;padding:6px 26px 6px 10px;border-radius:999px}
.lglist{display:flex;flex-direction:column;gap:6px;padding-bottom:20px}
.lgday{margin:10px 2px 0;font-size:12.5px;font-weight:800;color:#14294f}
.lgc{background:#fff;box-shadow:0 1px 4px rgba(20,41,79,.10)}
.lgh{display:grid;gap:3px;width:100%;text-align:left;background:none;border:0;padding:10px 34px 10px 12px;position:relative;cursor:pointer;color:var(--ink);font:inherit}
.lgr1{display:flex;align-items:center;gap:6px}
.lgh .la{font-size:11px;font-weight:800;padding:1px 8px;border-radius:999px;background:#eef2f7;color:#5b6b82}
.lgh .la.a-create{background:#e3f6ea;color:#1c8a4a}.lgh .la.a-delete{background:#fde8ea;color:#c8323f}.lgh .la.a-update{background:#e6f0ff;color:#1f6fd1}.lgh .la.a-revert{background:#fff2dc;color:#a86500}
.lgk{font-size:11.5px;font-weight:700;color:#5b6b82}
.lgt{font-size:11.5px;color:#8b9ab0;white-space:nowrap}
.lgl{font-size:14.5px;color:#14294f;line-height:1.4}
.lgch{display:flex;flex-wrap:wrap;gap:4px}.lgch i{font-style:normal;font-size:11px;color:#5b6b82;border:1px solid #dbe3ee;padding:0 6px;border-radius:4px}
.lggo{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:10px;color:#8b9ab0}
.lgb{border-top:1px solid #e9eef5;padding:10px 12px 12px;display:grid;gap:10px}
.lgdf{display:grid;gap:3px}.lgdn{margin:0;font-size:12px;font-weight:800;color:#14294f}
.lgo,.lgn{display:flex;gap:8px;font-size:13px;line-height:1.55;padding:5px 8px;white-space:pre-wrap;overflow-wrap:anywhere}
.lgo{background:#fdf1f2;color:#7d3a41}.lgo span{text-decoration:line-through;text-decoration-color:rgba(200,50,63,.35)}
.lgn{background:#eef8f1;color:#1d5a35}
.lgo small,.lgn small{flex:none;font-weight:800;font-size:11px;padding-top:1px}
.lgo em,.lgn em{font-style:normal;color:#8b9ab0}
.lgact{display:flex;justify-content:flex-end}
/* ご意見（UI 見直し 2026-12） */
.fbseg{display:grid!important;grid-template-columns:repeat(3,1fr);gap:4px}
.fbseg button{padding:6px 4px;font-size:13px;display:flex;justify-content:center;align-items:baseline;gap:5px}.fbseg button b{font-size:12px;opacity:.75}
.fbcard{background:#fff;box-shadow:0 1px 4px rgba(20,41,79,.10);border-left-width:3px}
.fbcard header{flex-wrap:nowrap}.fbt{font-size:12px;color:#7d8da4;white-space:nowrap}.fbt i{font-style:normal;margin-left:6px;font-size:11px}
.fbst select{font-size:12px;padding:4px 22px 4px 10px}
.fbst.fs-new select{background-color:#d9434f}.fbst.fs-doing select{background-color:#e08a00}.fbst.fs-done select{background-color:#1f9d55}.fbst.fs-hold select{background-color:#7b889b}
.fbcon{margin:0;font-size:12.5px;color:#5b6b82}.fbcon b{color:#14294f;font-weight:700}
.fbnote{display:block;text-align:left;width:100%;background:#fff8dc;border:0;border-left:3px solid #e8c34a;padding:6px 10px;font-size:13px;color:#4f4423;white-space:pre-wrap;cursor:pointer;font-family:inherit}
.fbnote small{display:block;font-size:11px;font-weight:800;color:#a08420}
.fbcard footer{flex-wrap:nowrap;gap:12px}.fbmeta{font-size:11px;color:#8b9ab0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fbnsh .fbnq{margin:0 0 8px;font-size:12.5px;color:#7d8da4}
.fbnsh textarea{width:100%;min-height:120px;border:1px solid #c9d6e6;padding:10px;font:inherit;font-size:15px;color:#14294f;resize:vertical}
.fbnsh .foot{display:flex;align-items:center;margin-top:10px}
/* メンバー（UI 見直し 2026-12） */
.mbsec{margin:12px 2px 6px;font-size:13px;font-weight:800;color:#14294f;display:flex;align-items:baseline;gap:6px}.mbsec b{font-size:12px;color:#5b6b82}.mbsec small{margin-left:auto;font-size:11px;font-weight:700;color:#5b6b82}
.mbcards{display:grid;gap:6px}@media(min-width:900px){.mbcards{grid-template-columns:1fr 1fr}}
.mbc{display:flex;align-items:center;gap:10px;background:#fff;box-shadow:0 1px 4px rgba(20,41,79,.10);padding:10px 12px}
.mbav{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#e6eef9;color:#14294f;font-weight:900;font-size:16px}.mbav.ow{background:#14294f;color:#fff}
.mbm{flex:1;min-width:0;display:grid;gap:1px}.mbm p{margin:0}
.mbn{display:flex;align-items:center;gap:6px;min-width:0}.mbn b{font-size:14.5px;color:#14294f;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mbn b.mbe{font-size:13px}
.mbno{color:#8b9ab0;font-weight:700}
.mbrole{flex:none;font-size:10.5px;font-weight:800;padding:1px 7px;border-radius:999px;background:#eef2f7;color:#5b6b82}.mbrole.ow{background:#14294f;color:#fff}
.mbs{font-size:11.5px;color:#8b9ab0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mbs.mbe{color:#5b6b82}
.mbon{color:#1f9d55;font-weight:800}
.mbl{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.mbsh .mbf{display:grid;gap:4px;margin:0 0 10px}.mbsh .mbf span{font-size:12px;font-weight:800;color:#14294f}
.mbsh input{width:100%;border:1px solid #c9d6e6;padding:10px;font:inherit;font-size:16px;color:#14294f}
.mbsh .mbhow{margin:0;font-size:12px;color:#7d8da4}.mbsh .mbs{margin:0 0 8px}
.mbsh .foot{display:flex;align-items:center;margin-top:12px}
/* 投稿（UI 見直し 2026-12） */
.pmseg{display:grid!important;grid-template-columns:1fr 1fr;gap:4px}.pmseg button{display:flex;justify-content:center;align-items:baseline;gap:6px;padding:7px 4px}.pmseg button b{font-size:12px;opacity:.75}
.pmq{width:100%;margin:8px 0 0}
.pmlist{display:grid;gap:8px;padding-bottom:20px}@media(min-width:1000px){.pmlist{grid-template-columns:1fr 1fr;align-items:start}}
.pmc{background:#fff;box-shadow:0 1px 4px rgba(20,41,79,.10);padding:10px 12px;display:grid;gap:6px;border-top:3px solid #1f9d55}
.pmc.pm-rep{border-top-color:#e08a00}.pmc.pm-out{border-top-color:#d9434f}.pmc.pm-hide{border-top-color:#7b889b}
.pmc header{display:flex;align-items:center;gap:6px;min-width:0}
.pmst{flex:none;font-size:11px;font-weight:800;color:#fff;background:#1f9d55;padding:1px 8px;border-radius:999px}
.pm-rep .pmst{background:#e08a00}.pm-out .pmst{background:#d9434f}.pm-hide .pmst{background:#7b889b}
.pmf{font-size:12px;font-weight:700;color:#5b6b82;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pmt{flex:none;font-size:11.5px;color:#8b9ab0}
.pmti{font-size:15px;color:#14294f;line-height:1.4}
.pmfaces{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}.pmfaces img,.pmnf{width:100%;aspect-ratio:1;object-fit:cover;background:#eef2f7;display:block}
.pmby{margin:0;display:flex;align-items:center;gap:6px;font-size:12.5px;color:#14294f}
.pmav{width:22px;height:22px;border-radius:50%;background:#e6eef9;display:grid;place-items:center;font-size:11px;font-weight:900}
.pmban{font-size:10.5px;font-weight:800;color:#c8323f;background:#fde8ea;padding:0 6px;border-radius:999px}
.pmn{display:inline-flex;align-items:center;gap:2px;color:#8b9ab0;font-size:12px}.pmn .ico{width:14px;height:14px}
.pmreps{background:#fdf1f2;border-left:3px solid #d9434f;padding:6px 10px;display:grid;gap:3px}.pmreps p{margin:0;font-size:12.5px;color:#7d3a41}.pmreps small{margin-left:6px;color:#b98a90;font-size:11px}
.pmrh{font-weight:800;color:#c8323f!important}
.pmmore summary{font-size:12.5px;font-weight:700;color:var(--accent);cursor:pointer}.pmmore[open] summary{margin-bottom:4px}
.pmmain{display:flex;gap:8px}.pmmain .btn{flex:1;justify-content:center}
.pmc footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-top:1px solid #eef2f7;padding-top:6px}
.pcard .pres{position:absolute;top:6px;right:6px}
.stbl{width:100%}
.stbl tr{cursor:pointer}
.btn.big{font-size:16px;padding:12px 26px}
.nwform select{border:1px solid var(--line2);background:var(--field);padding:5px 8px;font-size:14px;color:var(--ink)}
.ck2{display:flex!important;align-items:center;gap:6px;font-size:13.5px!important;font-weight:500!important;color:var(--ink)!important;min-height:32px}
.ck2 input{width:auto!important;flex:none}
.tierbar{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center}
.tieracts{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-left:auto}
.nwform .formfoot{position:static}
.nwprev{background:var(--panel2);padding:0 12px;border:1px dashed var(--line2)}
.nwprev .news{border:0}
.nwlist{display:flex;flex-direction:column;gap:6px}
.nwrow{background:var(--panel);box-shadow:var(--shadow);padding:0 12px;display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}
.nwrow .news{flex:1;min-width:260px;border:0}
.nwacts{display:flex;gap:6px;align-items:center;padding:9px 0;flex-wrap:wrap}
@media (max-width:700px){.loghead{grid-template-columns:6.5em 1fr;}.loghead .lk,.loghead .lb{display:none}}
`;
  document.head.appendChild(s);
}
