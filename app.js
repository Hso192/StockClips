const $=id=>document.getElementById(id);
const status=$('status'),results=$('results');
let clips=[];
$('searchForm').addEventListener('submit',async e=>{
 e.preventDefault();results.replaceChildren();clips=[];
 const q=$('query').value.trim(),source=$('source').value,orientation=$('orientation').value,key=$('pixabayKey').value.trim(),pk=$('pexelsKey').value.trim();
 const jobs=[];
 if(source==='commons'||source==='all')jobs.push(commons(q,orientation));
 if((source==='pixabay'||source==='all')&&key)jobs.push(pixabay(q,orientation,key));
 if((source==='pexels'||source==='all')&&pk)jobs.push(pexels(q,orientation,pk));
 if(!jobs.length){status.textContent='اختر Wikimedia Commons للبحث المجاني دون مفتاح، أو أدخل مفتاح Pixabay.';return}
 status.textContent='جاري البحث…';
 const settled=await Promise.allSettled(jobs);let errors=[];
 for(const x of settled){if(x.status==='fulfilled')clips.push(...x.value);else errors.push(x.reason?.message||'تعذّر الاتصال بالمصدر')}
 clips.sort((a,b)=>(parseInt(b.quality)||0)-(parseInt(a.quality)||0));
 if(!clips.length){status.textContent=errors.length?'فشل البحث: '+errors.join(' | '):'لم نجد لقطات فيديو مطابقة. جرّب كلمات إنجليزية مثل nature أو space أو history.';return}
 status.textContent='عثرنا على '+clips.length+' لقطة. افحص الترخيص وصفحة المصدر قبل الاستخدام.';
 clips.forEach(v=>results.append(card(v)));
 const exportBtn=document.createElement('button');exportBtn.type='button';exportBtn.textContent='تصدير قائمة اللقطات وروابطها';exportBtn.addEventListener('click',exportList);results.prepend(exportBtn);
});
async function getJson(url,label){
 let r;try{r=await fetch(url,{signal:AbortSignal.timeout(20000)});}
 catch(e){if(e.name==='TimeoutError')throw Error(label+': انتهت مهلة الاتصال.');throw Error(label+': تعذّر الاتصال من المتصفح (تحقق من الشبكة أو إعدادات المتصفح).');}
 if(!r.ok)throw Error(label+' HTTP '+r.status);
 return r.json();
}
async function pixabay(q,o,key){
 const u=new URL('https://pixabay.com/api/videos/');u.searchParams.set('key',key);u.searchParams.set('q',q);u.searchParams.set('per_page','20');u.searchParams.set('safesearch','true');
 const d=await getJson(u,'Pixabay');
 return (d.hits||[]).map(v=>{const f=v.videos?.large||v.videos?.medium||v.videos?.small;if(!f)return null;const vertical=f.height>f.width;if(o==='vertical'&&!vertical||o==='horizontal'&&vertical)return null;return{source:'Pixabay',title:v.tags||'Pixabay video',preview:'',url:f.url,quality:f.width+'×'+f.height,page:v.pageURL,license:'راجع ترخيص Pixabay'};}).filter(Boolean);
}
async function commons(q,o){
 const base=new URL('https://commons.wikimedia.org/w/api.php');
 for(const term of ['filetype:video '+q,q]){
  const u=new URL(base);u.searchParams.set('action','query');u.searchParams.set('generator','search');u.searchParams.set('gsrsearch',term);u.searchParams.set('gsrnamespace','6');u.searchParams.set('gsrlimit','50');u.searchParams.set('prop','imageinfo');u.searchParams.set('iiprop','url|extmetadata|size|mime');u.searchParams.set('iiurlwidth','640');u.searchParams.set('format','json');u.searchParams.set('origin','*');
  const d=await getJson(u,'Wikimedia Commons');const pages=Object.values(d.query?.pages||{});
  const found=pages.map(v=>{
   const ii=v.imageinfo?.[0];if(!ii?.url)return null;
   const url=ii.url,mime=(ii.mime||'').toLowerCase();
   if(!(mime.startsWith('video/')||/\.(mp4|webm|ogv|ogg|mov)(\?|$)/i.test(url)))return null;
   const w=ii.width||0,h=ii.height||0,vertical=h>w;
   if(o==='vertical'&&!vertical||o==='horizontal'&&vertical)return null;
   const meta=ii.extmetadata||{},value=k=>(meta[k]?.value||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').trim();
   const license=value('LicenseShortName')||'تحقق من الترخيص';
   return{source:'Wikimedia Commons',title:v.title.replace(/^File:/,''),preview:ii.thumburl||'',url,quality:w&&h?w+'×'+h:'غير محدد',page:'https://commons.wikimedia.org/wiki/'+encodeURIComponent(v.title.replace(/ /g,'_')),license,author:value('Artist'),credit:value('Credit')};
  }).filter(Boolean);
  if(found.length)return found;
 }
 return [];
}
async function pexels(q,o,key){
 const u=new URL('https://api.pexels.com/videos/search');u.searchParams.set('query',q);u.searchParams.set('per_page','20');if(o!=='all')u.searchParams.set('orientation',o);
 let r;try{r=await fetch(u,{headers:{Authorization:key},signal:AbortSignal.timeout(20000)});}catch(e){throw Error('Pexels: تعذّر الاتصال (تحقق من الشبكة).');}
 if(!r.ok)throw Error('Pexels HTTP '+r.status+' — تحقق من المفتاح.');const d=await r.json();
 return (d.videos||[]).map(v=>{const f=(v.video_files||[]).filter(x=>x.link).sort((a,b)=>(b.width||0)-(a.width||0))[0];return f?{source:'Pexels',title:'Pexels video',preview:v.image,url:f.link,quality:(f.width||'?')+'×'+(f.height||'?'),page:v.url,license:'راجع ترخيص Pexels'}:null}).filter(Boolean);
}
function card(v){
 const el=document.createElement('article');el.className='clip';const video=document.createElement('video');video.src=v.url;if(v.preview)video.poster=v.preview;video.controls=true;video.preload='none';video.playsInline=true;
 const info=document.createElement('div');info.className='info';const t=document.createElement('b');t.textContent=v.title;const p=document.createElement('p');p.textContent=v.source+' • '+v.quality+(v.license?' • '+v.license:'');
 const a=document.createElement('a');a.href=v.url;a.target='_blank';a.rel='noopener';a.textContent='تحميل / فتح الفيديو';
 const page=document.createElement('a');page.href=v.page;page.target='_blank';page.rel='noopener';page.textContent='صفحة الترخيص والمصدر';
 info.append(t,p);
 if(v.author){const by=document.createElement('p');by.textContent='المنشئ: '+v.author;info.append(by);}
 info.append(a,page);el.append(video,info);return el;
}
function exportList(){
 const body=clips.map((v,i)=>(i+1)+'. '+v.source+' | '+v.quality+'\n'+v.title+'\n'+(v.license||'')+'\n'+(v.author?'المنشئ: '+v.author+'\n':'')+v.page+'\n'+v.url).join('\n\n');
 const blob=new Blob(['StockClips - Shot list\n\n'+body],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='stockclips-shot-list.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}