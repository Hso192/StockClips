const $=id=>document.getElementById(id);
const status=$('status'),results=$('results');
let clips=[];
$('searchForm').addEventListener('submit',async e=>{
 e.preventDefault(); results.replaceChildren(); clips=[];
 const q=$('query').value.trim(),source=$('source').value,orientation=$('orientation').value;
 const jobs=[];
 if((source==='both'||source==='pexels')&&$('pexelsKey').value.trim()) jobs.push(pexels(q,orientation,$('pexelsKey').value.trim()));
 if((source==='both'||source==='pixabay')&&$('pixabayKey').value.trim()) jobs.push(pixabay(q,orientation,$('pixabayKey').value.trim()));
 if(!jobs.length){status.textContent='أدخل مفتاح Pixabay، واختر Pixabay من قائمة المصدر.';return}
 status.textContent='جاري البحث…';
 const settled=await Promise.allSettled(jobs); let errors=[];
 for(const x of settled){if(x.status==='fulfilled')clips.push(...x.value);else errors.push(x.reason?.message||'تعذّر الاتصال بالمصدر')}
 clips.sort((a,b)=>(parseInt(b.quality)||0)-(parseInt(a.quality)||0));
 if(!clips.length){status.textContent=errors.length?'فشل البحث: '+errors.join(' | '):'لم نجد لقطات. جرّب كلمات إنجليزية مثل nature أو space أو history.';return}
 status.textContent='عثرنا على '+clips.length+' لقطة فيديو. افحص الترخيص قبل الاستخدام.';
 clips.forEach(v=>results.append(card(v)));
 const exportBtn=document.createElement('button');exportBtn.type='button';exportBtn.textContent='تصدير قائمة اللقطات وروابطها';exportBtn.addEventListener('click',exportList);results.prepend(exportBtn);
});
async function request(url,options={}){
 let r;
 try{r=await fetch(url,{...options,signal:AbortSignal.timeout(18000)});}
 catch(e){if(e.name==='TimeoutError')throw Error('انتهت مهلة الاتصال. جرّب شبكة أخرى.');throw Error('تعذّر الاتصال بـ Pixabay من المتصفح (قد يكون حجب شبكة أو CORS). جرّب إيقاف VPN أو تبديل الشبكة.');}
 if(!r.ok){if(r.status===401||r.status===403)throw Error('مفتاح API غير مقبول (HTTP '+r.status+'). انسخ المفتاح من لوحة Pixabay من جديد.');throw Error('Pixabay HTTP '+r.status);}
 return r.json();
}
async function pexels(q,o,key){
 const u=new URL('https://api.pexels.com/videos/search');u.searchParams.set('query',q);u.searchParams.set('per_page','20');if(o!=='all')u.searchParams.set('orientation',o);
 let d;try{const r=await fetch(u,{headers:{Authorization:key},signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Pexels HTTP '+r.status);d=await r.json();}catch(e){throw Error(e.message||'تعذّر الاتصال بـ Pexels');}
 return (d.videos||[]).map(v=>{const f=(v.video_files||[]).filter(x=>x.link).sort((a,b)=>(b.width||0)-(a.width||0))[0];return f?{source:'Pexels',title:'Pexels video',preview:v.image,url:f.link,quality:(f.width||'?')+'×'+(f.height||'?'),page:v.url}:null}).filter(Boolean);
}
async function pixabay(q,o,key){
 const u=new URL('https://pixabay.com/api/videos/');u.searchParams.set('key',key);u.searchParams.set('q',q);u.searchParams.set('per_page','20');u.searchParams.set('safesearch','true');
 const d=await request(u);return (d.hits||[]).map(v=>{const f=v.videos?.large||v.videos?.medium||v.videos?.small;if(!f)return null;const vertical=f.height>f.width;if(o==='vertical'&&!vertical||o==='horizontal'&&vertical)return null;return{source:'Pixabay',title:v.tags||'Pixabay video',preview:'',url:f.url,quality:f.width+'×'+f.height,page:v.pageURL};}).filter(Boolean);
}
function card(v){
 const el=document.createElement('article');el.className='clip';const video=document.createElement('video');video.src=v.url;video.poster=v.preview;video.controls=true;video.preload='none';
 const info=document.createElement('div');info.className='info';const t=document.createElement('b');t.textContent=v.title;const p=document.createElement('p');p.textContent=v.source+' • '+v.quality;
 const a=document.createElement('a');a.href=v.url;a.target='_blank';a.rel='noopener';a.textContent='تحميل / فتح الفيديو';
 const page=document.createElement('a');page.href=v.page;page.target='_blank';page.rel='noopener';page.textContent='صفحة الترخيص والمصدر';
 info.append(t,p,a,page);el.append(video,info);return el;
}
function exportList(){
 const body=clips.map((v,i)=>(i+1)+'. '+v.source+' | '+v.quality+'\n'+v.page+'\n'+v.url).join('\n\n');
 const blob=new Blob(['StockClips - Shot list\n\n'+body],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='stockclips-shot-list.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}