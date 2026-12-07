// node still.cjs <t> <out.jpg> : render one full-size frame
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const [,,t,out]=process.argv;const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+path.resolve(__dirname,'preview.html'));await p.waitForFunction('window.ready');
const d=await p.evaluate((t)=>{RM.render(ctx,t);return document.getElementById('c').toDataURL('image/jpeg',0.92)},+t);
fs.writeFileSync(out,Buffer.from(d.split(',')[1],'base64'));await b.close();})();
