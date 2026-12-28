# みんなの攻略の投稿の見本（Firestore REST の runQuery の返事の形）を作る（作業用）
# 使い方: python3 tools/dev/posts-sample.py /tmp/posts.json  → POSTS=/tmp/posts.json node tools/dev/shot.mjs ...
import json,sys,time
all=json.load(open("data/all.json"))
h=all["chars"]["headers"];ids=[r[h.index("ID")] for r in all["chars"]["rows"]]
bh=all["babel"]["headers"];fl=[r[bh.index("バベル種類")]+"|"+str(r[bh.index("階層")]) for r in all["babel"]["rows"]][:8]
T=["DEEP110 ほぼ無課金で突破","ブレイドライン統一で安定周回","回復なしでいける編成","初見クリア：WAVE3 の立ち回り","SS 以上だけで組んだ編成","スクリプト3凸でも勝てる","速攻型 3分クリア","耐久型：ヒーラー2枚"]
now=int(time.time()*1000);docs=[]
for i,t in enumerate(T):
  f={"uid":"u","name":["A","B","C","D"][i%4],"f":fl[i%len(fl)],"title":t,"m":json.dumps([[x,"5","13","9","",""] for x in ids[i*6+3:i*6+9]],ensure_ascii=False),"w":json.dumps(["a"] if i%2 else []),"v":"" if i%3 else "x","tl":"[]"}
  fields={k:{"stringValue":v} for k,v in f.items()}
  for k,v in {"likes":12-i,"views":300-i*20,"at":now-i*3600000,"t":now-i*3600000}.items():fields[k]={"integerValue":str(v)}
  docs.append({"document":{"name":"projects/x/databases/(default)/documents/posts/p%d"%i,"fields":fields}})
json.dump(docs,open(sys.argv[1],"w"),ensure_ascii=False)
