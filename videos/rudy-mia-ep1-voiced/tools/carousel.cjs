// node carousel.cjs <outdir> : "Meet Rudy & Mia" Instagram carousel, 1080x1350 (4:5)
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
await p.goto('file://'+path.resolve(__dirname,'preview.html'));await p.waitForFunction('window.ready');
const slides=await p.evaluate(()=>{
 const cv=document.createElement('canvas');cv.width=1080;cv.height=1350;const g=cv.getContext('2d');
 const L=(...a)=>RM.label(g,...a), T=1.3, D=(c)=>RM.drawChar(g,Object.assign({talk:0,blink:0},c),T);
 function bg(c1,c2,seed){const gr=g.createLinearGradient(0,0,0,1350);gr.addColorStop(0,c1);gr.addColorStop(1,c2);g.fillStyle=gr;g.fillRect(0,0,1080,1350);
   RM.speedLines(g,540,760,0.35,seed,'rgba(255,255,255,0.22)');g.globalAlpha=0.5;g.drawImage(RM.grain(),0,0,1080,1350);g.globalAlpha=1;}
 function floor(){g.fillStyle='rgba(0,0,0,0.18)';g.beginPath();g.ellipse(540,1240,520,70,0,0,7);g.fill();}
 function body(text,y,col='#fff',size=54){L(text,540,y,size,0,1,col);}
 function swipe(){g.save();g.translate(980,1290);RM.poly(g,[[-26,-26],[26,0],[-26,26]]);RM.blob(g,'#ffe14d',6);g.restore();}
 const res=[];const snap=()=>res.push(cv.toDataURL('image/jpeg',0.93));
 // 1 cover
 bg('#2b1857','#6a2fa8',3);floor();
 L('MEET',540,150,110,-0.04,1,'#ffe14d');L('RUDY & MIA',540,285,150,-0.04,1);
 D({kind:'rudy',x:330,y:1230,s:1.55,expr:'grin',armL:RM.ARMS.hips.L,armR:[2.4,2.9]});
 D({kind:'mia',x:780,y:1230,s:1.6,expr:'smug',armL:RM.ARMS.cross.L,armR:RM.ARMS.cross.R,look:[-0.7,0]});
 RM.burst(g,900,470,120,0.15,'NEW!','#ffe14d','#ff4b3a');swipe();snap();
 // 2 Rudy
 bg('#ff9a3c','#e0560c',5);floor();
 L('RUDY, 12',540,140,120,-0.03,1,'#ffe14d');body('Big brother. Always has a plan.',255);body('(It never works.)',330,'#fff',48);
 D({kind:'rudy',x:540,y:1240,s:1.75,expr:'evil',armL:RM.ARMS.rub.L,armR:RM.ARMS.rub.R});
 RM.bulb(g,820,520,80,1);swipe();snap();
 // 3 Mia
 bg('#a35ce8','#5e2a99',7);floor();
 L('MIA, 6',540,140,120,-0.03,1,'#ffe14d');body('Tiny genius.',255);body('Always one step ahead.',330);
 D({kind:'mia',x:540,y:1240,s:2.0,expr:'wink',armR:[0.75,2.5],holdR:(c)=>RM.cookie(c,6,-12,34,2),armL:RM.ARMS.hips.L});
 RM.star(g,800,560,40,'#fff7a8',4,0.3);RM.star(g,860,650,22,'#fff7a8',4,0);swipe();snap();
 // 4 Mom
 bg('#2fc2bb','#137a75',9);floor();
 L('MOM',540,140,120,-0.03,1,'#ffe14d');body('Loving. Strict.',255);body('Hears EVERYTHING.',330);
 D({kind:'mom',x:540,y:1250,s:1.45,expr:'angry',armL:RM.ARMS.hips.L,armR:RM.ARMS.hips.R});
 RM.burst(g,850,560,130,0.18,'!!','#ff4b3a','#ffe14d');swipe();snap();
 // 5 score + follow
 bg('#1d1240','#3b1d72',11);
 RM.rect(g,90,330,900,560,'#8a5a2b',10,30);RM.rect(g,125,365,830,490,'#2f5d46',8,18);
 g.save();g.translate(330,690);D({kind:'mia',x:0,y:0,s:0.95,expr:'smug',noLegs:true,noShadow:true});g.restore();
 g.save();g.translate(750,720);D({kind:'rudy',x:0,y:0,s:0.85,expr:'cry',noLegs:true,noShadow:true});g.restore();
 L('MIA 1  –  RUDY 0',540,790,104,0,1,'#ffe14d');
 L('WHO WINS NEXT?',540,180,96,-0.03,1);
 body('Episode 2 is coming...',1010);L('FOLLOW SO YOU DON\'T MISS IT',540,1100,64,0,1,'#ffe14d');
 snap();
 return res;});
slides.forEach((d,i)=>fs.writeFileSync(path.join(out,`carousel_${i+1}.jpg`),Buffer.from(d.split(',')[1],'base64')));
await b.close();})();
