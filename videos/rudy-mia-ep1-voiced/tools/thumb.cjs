// node thumb.cjs <out.jpg> : most dramatic frame (no captions) + 2 lines of huge text
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const [,,out]=process.argv;const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+path.resolve(__dirname,'preview.html'));await p.waitForFunction('window.ready');
const d=await p.evaluate(()=>{const C=RM.CAPTIONS;RM.CAPTIONS=[];RM.render(ctx,29.75);RM.CAPTIONS=C;
RM.label(ctx,'2 AM COOKIE HEIST',540,1450,98,-0.03,1,'#ffe14d');RM.label(ctx,'GONE WRONG!',540,1600,140,-0.03,1,'#fff');
return document.getElementById('c').toDataURL('image/jpeg',0.92)});
fs.writeFileSync(out,Buffer.from(d.split(',')[1],'base64'));await b.close();})();
