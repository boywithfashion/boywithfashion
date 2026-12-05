// Usage: node contact.cjs out.png t1 t2 ...  → contact sheet of frames (4 per row, 270x480 each)
const {chromium}=require('playwright');const path=require('path');
(async()=>{const [,,out,...ts]=process.argv;const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>console.log('console:',m.text()));
await p.goto('file://'+path.resolve(__dirname,'preview.html'));await p.waitForFunction('window.ready');
const imgs=[];for(const t of ts){const d=await p.evaluate((t)=>{try{RM.render(ctx,t)}catch(e){return 'ERR '+e.stack}return document.getElementById('c').toDataURL('image/jpeg',0.8)},+t);if(d.startsWith('ERR')){console.log(t,d);continue;}imgs.push([t,d]);}
const cols=Math.min(4,imgs.length),W=360,H=640;
await p.setViewportSize({width:cols*W,height:Math.ceil(imgs.length/cols)*(H+30)});
await p.setContent(`<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;width:${cols*W}px">`+imgs.map(([t,d])=>`<div style="width:${W}px;color:#fff;font:20px sans-serif"><img src="${d}" width=${W} height=${H}><div>t=${t}</div></div>`).join('')+'</body>');
await p.screenshot({path:out,fullPage:true});await b.close();})();
