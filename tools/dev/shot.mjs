// 画面のスクショを撮る（作業用。公開サイトとは関係なし）
// 使い方: node tools/dev/shot.mjs <出力フォルダ> <pc|phone> <名前=URLのうしろ> ...
//   例: node tools/dev/shot.mjs /tmp/out pc home= chars=?tab=chars a_floor=_a.html?floor=リバースバベル%7C95
//   先に RxRDB のフォルダで `python3 -m http.server 8765` を動かしておく。外のサイトへの通信は止める。
//   みんなの攻略の投稿を見本で出したいときは 環境変数 POSTS=投稿の見本の JSON ファイル（tools/dev/posts-sample.py で作る）
import { chromium, devices } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import fs from "fs";
const [,,out,mode,...items]=process.argv;fs.mkdirSync(out,{recursive:true});
const PJ=process.env.POSTS?fs.readFileSync(process.env.POSTS,"utf8"):null;
const b=await chromium.launch();
const ctx=await b.newContext(mode==="phone"?{...devices["iPhone 13"],deviceScaleFactor:2}:{viewport:{width:1440,height:900}});
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,r=>PJ&&/runQuery/.test(r.request().url())?r.fulfill({body:PJ,contentType:"application/json"}):r.abort());
await ctx.addInitScript(()=>{localStorage.setItem("rxr-moved-in","local");localStorage.setItem("rxr-swipe-guide","1");});
const p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));
for(const it of items){const i=it.indexOf("=");const name=it.slice(0,i),q=it.slice(i+1);
  await p.goto("http://localhost:8765/"+q);await p.waitForTimeout(2200);await p.screenshot({path:`${out}/${name}.png`});console.log(name);}
console.log("errors:",errs.join("|")||"none");await b.close();
