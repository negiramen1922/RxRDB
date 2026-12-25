# A（今）/ B（案）の画像を横に並べて1枚にする（作業用）
# 使い方: python3 tools/dev/ab.py 出力.png "A 今" a.png "B 案" b.png [ "見出し" c.png ...]   ※2枚ずつ横に並べる
import sys
from PIL import Image,ImageDraw,ImageFont
out,args=sys.argv[1],sys.argv[2:];pairs=list(zip(args[0::2],args[1::2]))
f=ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf',26)
ims=[Image.open(p).convert('RGB') for _,p in pairs];W=960;H=max(int(im.height*W/im.width) for im in ims)
rows=(len(pairs)+1)//2;c=Image.new('RGB',(2*W+20,rows*(H+50)),'white');d=ImageDraw.Draw(c)
for i,((t,_),im) in enumerate(zip(pairs,ims)):
  x=(i%2)*(W+20);y=(i//2)*(H+50);c.paste(im.resize((W,int(im.height*W/im.width))),(x,y+45));d.text((x+8,y+8),t,font=f,fill='black')
c.save(out)
