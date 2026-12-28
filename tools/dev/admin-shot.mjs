// 管理画面のスクショ（Firebase は tools/dev/fbmock.js の偽物＝ログイン済みのオーナー。データは data/*.json）
// 使い方: node tools/dev/admin-shot.mjs <出力フォルダ> <pc|phone> [ファイル名=index.html]
//   データ編集の各表の一覧と、最初の行の編集画面を撮る。8765 番でサーバーを動かしておく。
import { chromium, devices } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import fs from "fs";
const [,,out,mode,file="index.html"]=process.argv;fs.mkdirSync(out,{recursive:true});
const MOCK=fs.readFileSync(new URL("fbmock.js",import.meta.url),"utf8");
const b=await chromium.launch();
const ctx=await b.newContext(mode==="phone"?{...devices["iPhone 13"]}:{viewport:{width:1440,height:900}});
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort());
await ctx.route(/\/js\/fb\.js/,r=>r.fulfill({contentType:"text/javascript",body:MOCK}));
await ctx.addInitScript(()=>{localStorage.setItem("rxr-moved-in","local");});
const p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));
await p.goto(`http://localhost:8765/${file}#admin`);await p.waitForTimeout(3500);
await p.evaluate(()=>document.querySelector('#adminTabs [data-tab="edit"],[data-atab="edit"],[data-atgo="edit"]')?.click());await p.waitForTimeout(1200);
const tbls=await p.evaluate(()=>[...document.querySelectorAll("[data-edk]")].map(e=>e.dataset.edk));
console.log("tables",[...new Set(tbls)].join(","));
for(const t of [...new Set(tbls)]){
  await p.locator(`[data-edk="${t}"]`).first().click();await p.waitForTimeout(1200);await p.evaluate(()=>scrollTo(0,0));
  await p.screenshot({path:`${out}/list-${t}.png`});
  const r=p.locator("[data-adrow]:visible,[data-detail]:visible,[data-floor]:visible").first();
  if(await r.count()){await r.click();await p.waitForTimeout(1300);await p.screenshot({path:`${out}/edit-${t}.png`});
    await p.keyboard.press("Escape");await p.waitForTimeout(500);}
  console.log(t);
}
console.log("errors:",errs.join("|")||"none");await b.close();
