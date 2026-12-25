// 青い地の上で読みにくい文字（コントラストが低い）を探す（スマホの幅・作業用）。使い方: node tools/dev/lowcontrast.mjs（8765 番でサーバーを動かしておく）
import { chromium, devices } from "/opt/node22/lib/node_modules/playwright/index.mjs";
const b=await chromium.launch();const ctx=await b.newContext({...devices["iPhone 13"]});
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort());
await ctx.addInitScript(()=>{localStorage.setItem("rxr-moved-in","local");localStorage.setItem("rxr-swipe-guide","1");});
const p=await ctx.newPage();
for(const q of ["?tab=chars","?tab=ctier","?tab=own","?tab=rank","?tab=knights","?tab=scripts","?tab=sown","?tab=swords","?tab=babel","?tab=sum","?tab=feed","?tab=events","?tab=tips","?tab=search&q=カノン","?tab=guide","?tab=faq","?tab=updates","?tab=credits","?floor=リバースバベル|95","?char=カノン_DEFAULT"]){
 await p.goto("http://localhost:8765/"+q);await p.waitForTimeout(1800);
 const r=await p.evaluate(()=>{const out=[];for(const e of document.querySelectorAll("main *")){if(!e.offsetParent||!e.childNodes.length)continue;const own=[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim());if(!own)continue;const cs=getComputedStyle(e);const m=cs.color.match(/\d+/g).map(Number);const L=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};const lu=x=>.2126*L(x[0])+.7152*L(x[1])+.0722*L(x[2]);const bgc=[40,140,240];const a1=lu(m),a2=lu(bgc);const cr=(Math.max(a1,a2)+.05)/(Math.min(a1,a2)+.05);if(cr>=3.2)continue;
  let a=e,bg=null;while(a&&a!==document.body){const c=getComputedStyle(a);if(c.backgroundColor!=="rgba(0, 0, 0, 0)"&&c.backgroundColor!=="transparent"||c.backgroundImage!=="none"){bg=a;break;}a=a.parentElement;}
  const onPage=!bg||bg.tagName==="MAIN"||bg.id==="main";if(!onPage)continue;{let q=e,ch=[];while(q&&q.tagName!=="MAIN"){ch.unshift(q.tagName.toLowerCase()+(q.className&&typeof q.className=="string"?"."+q.className.split(" ")[0]:""));q=q.parentElement;}out.push(ch.join(">")+" "+cr.toFixed(1)+" ["+cs.color+"] "+e.textContent.trim().slice(0,30));}}return [...new Set(out)].slice(0,8);});
 if(r.length)console.log(q,"\n  "+r.join("\n  "));}
await b.close();
