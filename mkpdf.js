/* mali PDF generator (Helvetica, hrvatski znakovi) */
window.mkPdf=function(FD,doc){
 const W=595,H=842,M=40;
 const enc=s=>{let o='';for(const ch of String(s??'').replace(/[\u00a0\u202f]/g,' ')){let c=FD.map[ch];if(c==null){const b=ch.normalize('NFD')[0];c=FD.map[b];if(c==null)c=63}o+=String.fromCharCode(c)}return o.replace(/[\\()]/g,m=>'\\'+m)};
 const tw=(s,sz,b)=>{let w=0;for(const ch of String(s??'').replace(/[\u00a0\u202f]/g,' ')){w+=(FD.w[b?1:0][ch]||FD.w[b?1:0][ch.normalize('NFD')[0]]||556)}return w*sz/1000};
 const wrap=(s,max,sz,b)=>{const words=String(s??'').split(/\s+/);const out=[];let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(tw(t,sz,b)<=max||!cur)cur=t;else{out.push(cur);cur=w}}if(cur)out.push(cur);return out.length?out:['']};
 const pages=[];let ops=[];let y=H-M;
 const newPage=()=>{if(ops.length)pages.push(ops);ops=[];y=H-M};
 const text=(x,yy,s,sz,b,align)=>{let xx=x;if(align==='r')xx=x-tw(s,sz,b);ops.push(`BT /${b?'F2':'F1'} ${sz} Tf ${xx.toFixed(2)} ${yy.toFixed(2)} Td (${enc(s)}) Tj ET`)};
 const line=(x1,y1,x2,y2,g)=>ops.push(`${g??0.75} G 0.6 w ${x1} ${y1.toFixed(2)} m ${x2} ${y2.toFixed(2)} l S`);
 const rect=(x,yy,w,h,g)=>ops.push(`${g} g ${x} ${yy.toFixed(2)} ${w} ${h} re f 0 g`);
 // zaglavlje
 let logo=null;
 if(doc.logo&&doc.logo.length>4){const b=doc.logo;let i=2;while(i<b.length-9){if(b[i]!==0xFF){i++;continue}const mk=b[i+1];const len=(b[i+2]<<8)|b[i+3];if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC){logo={h:(b[i+5]<<8)|b[i+6],w:(b[i+7]<<8)|b[i+8],c:b[i+9],d:b}; break}i+=2+len}}
 const head=()=>{
  let x0=M;
  if(logo){const lh=48,lw=Math.min(150,logo.w*lh/logo.h),lh2=lw*logo.h/logo.w;ops.push(`q ${lw.toFixed(2)} 0 0 ${lh2.toFixed(2)} ${M} ${(y-lh2).toFixed(2)} cm /Im1 Do Q`);x0=M+lw+12}
  text(x0,y-14,doc.firma[0],14,true);let yy=y-14;for(const l of doc.firma.slice(1)){yy-=13;text(x0,yy,l,9.5,false)}if(logo)yy=Math.min(yy,y-52);
  let ry=y-14;for(const l of doc.desno||[]){text(W-M,ry,l,9.5,false,'r');ry-=13}
  y=Math.min(yy,ry)-30;
 };
 head();
 text(M,y,doc.naslov,17,true);y-=24;
 for(const [k,v] of doc.meta||[]){if(!v)continue;text(M,y,k,10,true);for(const [i,l] of wrap(v,W-2*M-80,10,false).entries()){text(M+80,y,l,10,false);if(i)y-=0;y-=i?0:0}y-=14}
 y-=6;
 const cols=doc.cols;const tot=cols.reduce((s,c)=>s+c.w,0);const sc=(W-2*M)/tot;cols.forEach(c=>c.pw=c.w*sc);
 const hdr=()=>{rect(M,y-16,W-2*M,20,0.92);let x=M;for(const c of cols){if(c.a==='r')text(x+c.pw-4,y-10,c.h,9,true,'r');else text(x+4,y-10,c.h,9,true);x+=c.pw}y-=22};
 hdr();
 for(const r of doc.rows){
  const cells=cols.map((c,i)=>c.a==='r'?[String(r[i]??'')]:wrap(r[i],c.pw-8,9.5,false));
  const nl=Math.max(...cells.map(c=>c.length));const h=nl*12+6;
  if(y-h<M+40){newPage();hdr()}
  let x=M;cols.forEach((c,i)=>{cells[i].forEach((l,j)=>{if(c.a==='r')text(x+c.pw-4,y-9-j*12,l,9.5,false,'r');else text(x+4,y-9-j*12,l,9.5,false)});x+=c.pw});
  y-=h;line(M,y+2,W-M,y+2,0.85);
 }
 y-=8;
 for(const [k,v,b] of doc.tot||[]){if(y<M+40){newPage()}text(W-M-110,y-10,k,b?11:10,!!b,'r');text(W-M,y-10,v,b?11:10,!!b,'r');y-=b?18:15}
 if(doc.napomena){y-=14;for(const l of wrap(doc.napomena,W-2*M,9,false)){if(y<M+20)newPage();text(M,y,l,9,false);y-=12}}
 pages.push(ops);
 // sastavljanje
 const objs=[];const add=s=>{objs.push(s);return objs.length};
 const encD='<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [129 /ccaron 141 /Ccaron 143 /cacute 144 /Cacute 157 /dcroat 160 /Dcroat] >>';
 const cat=add(''),pg=add('');const f1=add(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding ${encD} >>`),f2=add(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding ${encD} >>`);
 const kids=[];let im='';
 if(logo){let bin='';for(let i=0;i<logo.d.length;i++)bin+=String.fromCharCode(logo.d[i]);const io=add(`<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /${logo.c===1?'DeviceGray':logo.c===4?'DeviceCMYK':'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${bin.length} >>\nstream\n${bin}\nendstream`);im=` /XObject << /Im1 ${io} 0 R >>`}
 pages.forEach((o,i)=>{o.push(`BT /F1 8 Tf ${(W-M-tw(`${i+1} / ${pages.length}`,8)).toFixed(2)} 22 Td (${enc(`${i+1} / ${pages.length}`)}) Tj ET`);const s=o.join('\n');const c=add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);kids.push(add(`<< /Type /Page /Parent ${pg} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${im} >> /Contents ${c} 0 R >>`))});
 objs[cat-1]=`<< /Type /Catalog /Pages ${pg} 0 R >>`;objs[pg-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+' 0 R').join(' ')}] /Count ${kids.length} >>`;
 let out='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';const off=[];
 objs.forEach((o,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
 const xr=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R >>\nstartxref\n${xr}\n%%EOF`;
 const u=new Uint8Array(out.length);for(let i=0;i<out.length;i++)u[i]=out.charCodeAt(i)&255;return u;
};
/* ponuda u Minimax stilu */
window.mkPonuda=function(FD,d){
 const W=595,H=842,M=36;
 const clean=s=>String(s??'').replace(/[  ]/g,' ');
 const enc=s=>{let o='';for(const ch of clean(s)){let c=FD.map[ch];if(c==null){c=FD.map[ch.normalize('NFD')[0]];if(c==null)c=63}o+=String.fromCharCode(c)}return o.replace(/[\\()]/g,m=>'\\'+m)};
 const tw=(s,sz,b)=>{let w=0;for(const ch of clean(s))w+=(FD.w[b?1:0][ch]||FD.w[b?1:0][ch.normalize('NFD')[0]]||556);return w*sz/1000};
 const wrap=(s,max,sz,b)=>{const out=[];for(const para of clean(s).split('\n')){const words=para.split(/\s+/);let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(tw(t,sz,b)<=max||!cur)cur=t;else{out.push(cur);cur=w}}out.push(cur)}return out};
 const pages=[];let ops=[];
 const T=(x,y,s,sz,f,al)=>{if(s==null||s==='')return;const b=f==='b';let xx=x;if(al==='r')xx=x-tw(s,sz,b);else if(al==='c')xx=x-tw(s,sz,b)/2;ops.push(`BT /${f==='b'?'F2':f==='i'?'F3':'F1'} ${sz} Tf ${xx.toFixed(2)} ${y.toFixed(2)} Td (${enc(s)}) Tj ET`)};
 const L=(x1,y1,x2,y2,w,g)=>ops.push(`${g??0} G ${w??0.5} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
 let logo=null;
 if(d.logo&&d.logo.length>4){const b=d.logo;let i=2;while(i<b.length-9){if(b[i]!==0xFF){i++;continue}const mk=b[i+1];const len=(b[i+2]<<8)|b[i+3];if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC){logo={h:(b[i+5]<<8)|b[i+6],w:(b[i+7]<<8)|b[i+8],c:b[i+9],d:b};break}i+=2+len}}
 let y=H-M;
 // zaglavlje firme
 if(logo){const lw=150,lh=lw*logo.h/logo.w;ops.push(`q ${lw} 0 0 ${lh.toFixed(2)} ${M+4} ${(y-lh-6).toFixed(2)} cm /Im1 Do Q`)}
 let fy=y-14;const fx=M+215;
 for(const l of wrap(d.firma[0],W-M-fx,13,false)){T(fx,fy,l,13,'n');fy-=16}
 for(const l of d.firma.slice(1)){T(fx,fy,l,10,'n');fy-=13}
 y=Math.min(fy,y-100)-10;
 // kupac + naslov
 let ky=y;for(const l of d.kupac.filter(Boolean)){T(M,ky,l,9.5,'n');ky-=12}
 const rx=M+340;T(rx,y-10,d.naslov,20,'n');
 let iy=y-34;for(const [k,v,b] of d.info){T(rx,iy,k,8.5,b?'b':'n');if(v)T(rx+95,iy,v,8.5,'n');iy-=13}
 y=Math.min(ky,iy)-24;
 // tablica
 const C=[{h:'Vrsta robe odnosno usluga',w:178},{h:'Količina',w:52,a:'r'},{h:'Cijena',w:52,a:'r'},{h:'PDV',w:72,a:'r'},{h:'Cijena s PDV',w:58,a:'r'},{h:'Popust',w:50,a:'r'},{h:'Vrijednost EUR',w:61,a:'r'}];
 const tot=C.reduce((s,c)=>s+c.w,0);const sc=(W-2*M)/tot;C.forEach(c=>c.pw=c.w*sc);
 const hdr=()=>{L(M,y,W-M,y,0.8);let x=M;const hh=[];C.forEach(c=>{const ls=wrap(c.h,c.pw-8,8.5,true);hh.push(ls.length);ls.forEach((l,j)=>c.a==='r'?T(x+c.pw-4,y-11-j*10,l,8.5,'b','r'):T(x+4,y-11-j*10,l,8.5,'b'));x+=c.pw});y-=Math.max(...hh)*10+8;L(M,y,W-M,y,0.8)};
 const newPage=()=>{pages.push(ops);ops=[];y=H-M};
 hdr();
 for(const r of d.rows){
  const nl=wrap(r.naziv,C[0].pw-8,8.5,false);const ol=r.opis?wrap(r.opis,C[0].pw-8,7,false):[];
  const h=nl.length*10.5+ol.length*8.5+10;
  if(y-h<M+120){newPage();hdr()}
  let ty=y-11;nl.forEach(l=>{T(M+4,ty,l,8.5,'n');ty-=10.5});ol.forEach(l=>{T(M+4,ty+1,l,7,'i');ty-=8.5});
  let x=M+C[0].pw;r.cells.forEach((v,i)=>{const c=C[i+1];T(x+c.pw-4,y-11,v,8.5,'n','r');x+=c.pw});
  y-=h;L(M,y,W-M,y,0.3,0.8);
 }
 L(M,y,W-M,y,0.8);y-=4;
 if(y<M+110)newPage();
 for(const [k,mid,v,b] of d.tot){y-=14;T(M+C[0].pw+C[1].pw+C[2].pw+C[3].pw,y,k,8.5,b?'b':'n','r');if(mid)T(W-M-C[6].pw-4,y,mid,8.5,'n','r');T(W-M-4,y,v,8.5,b?'b':'n','r')}
 y-=6;L(M,y,W-M,y,0.8);y-=18;
 for(const l of wrap(d.napomena||'',W-2*M,8.5,false)){if(y<M+20){newPage()}T(M,y,l,8.5,'n');y-=11}
 y-=24;T(M,y,'Potpis:',8.5,'n');
 pages.push(ops);
 const objs=[];const add=s=>{objs.push(s);return objs.length};
 const encD='<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [129 /ccaron 141 /Ccaron 143 /cacute 144 /Cacute 157 /dcroat 160 /Dcroat] >>';
 const cat=add(''),pg=add('');
 const f1=add(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding ${encD} >>`),f2=add(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding ${encD} >>`),f3=add(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding ${encD} >>`);
 let im='';if(logo){let bin='';for(let i=0;i<logo.d.length;i++)bin+=String.fromCharCode(logo.d[i]);const io=add(`<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /${logo.c===1?'DeviceGray':logo.c===4?'DeviceCMYK':'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${bin.length} >>\nstream\n${bin}\nendstream`);im=` /XObject << /Im1 ${io} 0 R >>`}
 const kids=[];
 pages.forEach((o,i)=>{if(pages.length>1)o.push(`BT /F1 8 Tf ${W-M-30} 20 Td (${enc(`${i+1} / ${pages.length}`)}) Tj ET`);const s=o.join('\n');const c=add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);kids.push(add(`<< /Type /Page /Parent ${pg} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >>${im} >> /Contents ${c} 0 R >>`))});
 objs[cat-1]=`<< /Type /Catalog /Pages ${pg} 0 R >>`;objs[pg-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+' 0 R').join(' ')}] /Count ${kids.length} >>`;
 let out='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';const off=[];objs.forEach((o,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
 const xr=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R >>\nstartxref\n${xr}\n%%EOF`;
 const u=new Uint8Array(out.length);for(let i=0;i<out.length;i++)u[i]=out.charCodeAt(i)&255;return u;
};
