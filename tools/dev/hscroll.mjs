// ページが横にはみ出す・横スクロールする所を探す（スマホの幅・作業用）。使い方: node tools/dev/hscroll.mjs（8765 番でサーバーを動かしておく）
import { chromium, devices } from "/opt/node22/lib/node_modules/playwright/index.mjs";
const b=await chromium.launch();const errs=[];
const p=await (await b.newContext({...devices["iPhone 13"]})).newPage();p.on("pageerror",e=>errs.push(e.message));await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort());await p.addInitScript(()=>{localStorage.setItem("rxr-moved-in","local");localStorage.setItem("rxr-swipe-guide","1");});
const Q=["","?tab=chars","?char=カノン_DEFAULT","?tab=ctier","?tab=own","?tab=rank","?tab=knights","?tab=scripts","?tab=sown","?tab=swords","?tab=babel","?tab=sum","?tab=feed","?floor=リバースバベル|95","?tab=events","?tab=tips","?tab=search&q=カノン","?tab=guide","?tab=faq","?tab=updates"];
for(const q of Q){await p.goto("http://localhost:8765/"+q);await p.waitForTimeout(1800);
 const r=await p.evaluate(()=>{const out=[];document.querySelectorAll("body *").forEach(e=>{if(!e.offsetParent&&getComputedStyle(e).position!=="fixed")return;const cs=getComputedStyle(e);if(!/(auto|scroll)/.test(cs.overflowX))return;if(e.scrollWidth<=e.clientWidth+4)return;out.push((e.id?"#"+e.id:"")+"."+[...e.classList].join(".")+" "+e.scrollWidth+"/"+e.clientWidth+" ["+e.innerText.replace(/\s+/g," ").slice(0,40)+"]");});return out;});
 console.log(q||"home",r.length?"\n  "+r.join("\n  "):"-");}
console.log("errors:",errs.join("\n")||"none");await b.close();
