const panel=$('#panel'),inside=$('#inside');
let stop=()=>{},timer;
function toast(text){clearTimeout(timer);$('#toast').textContent=text;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,4500)}
function pop(title,...nodes){
 stop();stop=()=>{};panel.className='';$('#heading').textContent=title;inside.replaceChildren(...nodes);if(!panel.open)panel.showModal();panel.scrollTop=0;
}
$('#dismiss').onclick=()=>panel.close();
panel.onclose=()=>{stop();stop=()=>{}};
function readKey(key,fallback=[]){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function writeKey(key,val){try{localStorage.setItem(key,JSON.stringify(val))}catch{toast('Device storage unavailable')}}
function setTheme(on){document.documentElement.classList.toggle('dark',on);$('#night').textContent=on?'☀':'☾';writeKey('night',on)}
setTheme(readKey('night',matchMedia('(prefers-color-scheme:dark)').matches));$('#night').onclick=()=>setTheme(!document.documentElement.classList.contains('dark'));
const client=FolioKit.createClient(endpoint,publishable,{auth:{detectSessionInUrl:true}});
let account=null,revision=0;
async function syncUser(user,force=false){
 if(!force&&user?.id===account?.id)return;
 account=user;window.folioAccount=!!user;const cycle=++revision;
 $('#profile').textContent=user?'Account':'Sign in';shelf=user?[]:readKey('folio:shelf');update();
 if(user){
 const {data,error}=await client.from('shelf').select('book').order('saved_at',{ascending:false});
 if(cycle!==revision)return;
 if(error)toast('Shelf sync failed. Try syncing again.');
 else shelf=data.map(x=>x.book).filter(b=>typeof b?.title==='string'&&typeof b.id==='string');
 }
 if(view==='shelf')show('shelf');else update();
}
client.auth.onAuthStateChange((event,session)=>{setTimeout(()=>syncUser(session?.user||null),0)});
window.addEventListener('focus',()=>{if(account)syncUser(account,true)});
async function persistShelf(b){
 if(!account){writeKey('folio:shelf',shelf);return}
 const owner=account.id,added=saved(b);
 const {error}=await (added?client.from('shelf').upsert({owner,book_id:b.id,book:b}):client.from('shelf').delete().eq('owner',owner).eq('book_id',b.id));
 if(error&&owner===account?.id){toast('Could not save changes to the cloud.');await syncUser(account,true)}
}
function profile(){
 const msg=el('p');msg.role='status';
 if(account){
 pop('Account',el('strong','',account.email),el('p','','Your private shelf syncs across devices. Local files and history remain on this device.'),button('Refresh shelf',async()=>{await syncUser(account,true);msg.textContent='Shelf refreshed.'},'solid'),button('Sign out',async()=>{await client.auth.signOut({scope:'local'});await syncUser(null);panel.close()},'outline'),msg);return;
 }
 const locale=$('#locale').value, tr=(en,ku,ar)=>locale==='ku'?ku:locale==='ar'?ar:en;
 const login=tr('Sign in','چوونەژوورەوە','تسجيل الدخول'),create=tr('Create account','دروستکردنی هەژمار','إنشاء حساب');
 const box=el('div','authShell');
 box.innerHTML=`<div class="authArt" aria-hidden="true"><span dir="ltr"><img src="folio.png" alt="" width="38" height="38">Folio</span></div>
 <form class="authForm">
 <div class="authIntro"><h3 id="authTitle"></h3><p id="authSub"></p></div>
 <div class="authField"><label for="loginEmail">${tr('Email address','ناونیشانی ئیمەیڵ','البريد الإلكتروني')}</label>
 <div class="authInput"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="m3 6 9 7 9-7"/></svg>
 <input type="email" id="loginEmail" name="email" placeholder="name@example.com" dir="ltr" required autocomplete="username" autocapitalize="none" spellcheck="false"></div></div>
 <div class="authField"><label for="loginPassword">${tr('Password','وشەی نهێنی','كلمة المرور')}</label>
 <div class="authInput"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>
 <input id="loginPassword" name="password" type="password" required dir="auto" autocomplete="current-password" aria-describedby="authHint">
 <button type="button" id="reveal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path id="slash" d="M3 3 21 21"/></svg></button></div><p id="authHint"></p></div>
 <p id="authStatus" role="status" aria-live="polite"></p>
 <button class="solid" id="authSubmit" type="submit"></button>
 <div class="authSwitch"><span></span> <button id="authMode" type="button"></button></div>
 </form>`;
 pop(login,box);panel.className='authentication';panel.setAttribute('aria-labelledby','authTitle');
 const form=box.querySelector('form'),email=$('#loginEmail'),pw=$('#loginPassword'),reveal=$('#reveal'),submit=$('#authSubmit'),change=$('#authMode'),status=$('#authStatus');
 let signup=false;
 function visibility(show){
 pw.type=show?'text':'password';
 reveal.setAttribute('aria-label',show?tr('Hide password','شاردنەوەی وشەی نهێنی','إخفاء كلمة المرور'):tr('Show password','پیشاندانی وشەی نهێنی','إظهار كلمة المرور'));
 $('#slash').style.display=show?'':'none';
 }
 function draw(){
 visibility(false);pw.value='';pw.minLength=signup?8:1;pw.autocomplete=signup?'new-password':'current-password';
 pw.placeholder=signup?tr('Choose a password','وشەیەکی نهێنی هەڵبژێرە','اختر كلمة مرور'):tr('Enter your password','وشەی نهێنی بنووسە','أدخل كلمة المرور');
 $('#authHint').textContent=signup?tr('Use at least 8 characters.','لانیکەم ٨ پیت بەکاربهێنە.','استخدم ٨ أحرف على الأقل.'):'';
 $('#authTitle').textContent=signup?tr('Join Folio','ببە بە ئەندامی فۆلیۆ','انضم إلى فوليو'):tr('Welcome back','بەخێربێیتەوە','أهلاً بعودتك');
 $('#authSub').textContent=signup?tr('Create your private shelf and access it from any device.','ڕەفێکی تایبەت دروست بکە و لە هەر ئامێرێکەوە بەکاری بهێنە.','أنشئ رفّك الخاص وافتحه من أي جهاز.'):tr('Sign in to access your shelf and private books.','بچۆ ژوورەوە بۆ بینینی ڕەف و کتێبە تایبەتەکانت.','سجّل الدخول لفتح رفّك وكتبك الخاصة.');
 submit.textContent=signup?create:login;
 $('.authSwitch span').textContent=signup?tr('Already a member?','هەژمارت هەیە؟','لديك حساب؟'):tr('New to Folio?','تازەیت لە فۆلیۆ؟','جديد على فوليو؟');
 change.textContent=signup?login:create;status.textContent='';
 }
 reveal.onclick=()=>visibility(pw.type==='password');
 change.onclick=()=>{signup=!signup;draw();(email.value?pw:email).focus()};
 form.oninput=()=>status.textContent='';
 form.onsubmit=async e=>{
 e.preventDefault();if(submit.disabled)return;
 const busy=flag=>{for(const c of [submit,change,email,pw,reveal])c.disabled=flag;form.setAttribute('aria-busy',String(flag));submit.textContent=flag?tr('Please wait…','تکایە چاوەڕێ بکە…','يرجى الانتظار…'):signup?create:login};
 visibility(false);busy(true);status.textContent='';status.className='';
 try{
 const credentials={email:email.value.trim(),password:pw.value};
 const {data,error}=signup?await client.auth.signUp({...credentials,options:{emailRedirectTo:location.origin+location.pathname}}):await client.auth.signInWithPassword(credentials);
 if(!box.isConnected||!panel.open)return;
 if(error){
 status.textContent=error.code==='invalid_credentials'?tr('Check your email and password and try again.','ئیمەیڵ و وشەی نهێنی بپشکنە و دووبارە هەوڵ بدەوە.','تحقق من بريدك وكلمة المرور وحاول مجدداً.'):error.message;
 return;
 }
 if(!data.session){signup=false;draw();status.className='success';status.textContent=tr('Check your email to confirm your account, then sign in here.','ئیمەیڵەکەت بپشکنە و هەژمارەکەت پشتڕاست بکەوە، پاشان بچۆ ژوورەوە.','تحقق من بريدك لتأكيد الحساب ثم سجّل الدخول هنا.');return}
 await syncUser(data.user);if(box.isConnected)panel.close();toast(tr('Signed in','چوویتە ژوورەوە','تم تسجيل الدخول'));
 }catch{status.textContent=tr('Connection failed. Please try again.','پەیوەندی سەرکەوتوو نەبوو. دووبارە هەوڵ بدەوە.','تعذر الاتصال. حاول مجدداً.')}
 finally{busy(false)}
 };
 draw();stop=()=>{pw.value='';panel.setAttribute('aria-labelledby','heading');panel.classList.remove('authentication');if(location.hash==='#signin')history.replaceState(null,'',location.pathname+location.search)};
 if(matchMedia('(min-width:700px)').matches)email.focus();
}
$('#profile').onclick=profile;
async function reviews(b,info){
 const section=el('section','stack'),list=el('div'),note=el('p');
 section.append(el('h3','','Ratings & reviews'),list);info.append(section);
 async function refresh(){
 const {data,error}=await client.from('reviews').select('stars,body,created_at').eq('book_id',b.id).order('created_at',{ascending:false}).limit(30);
 list.replaceChildren();
 if(error){list.textContent='Reviews unavailable';return}
 list.append(el('strong','',data.length?(data.reduce((s,x)=>s+x.stars,0)/data.length).toFixed(1)+' ★ · Latest '+data.length:'No reviews yet'));
 data.forEach(r=>list.append(el('p','row','★'.repeat(r.stars)+' '+r.body)));
 }
 refresh();
 if(!account){section.append(button('Sign in to review',()=>{modal.close();profile()},'outline'));return}
 const stars=el('select'),body=el('textarea');stars.ariaLabel='Rating';body.placeholder='Write a public review';body.maxLength=1200;
 for(let i=5;i;i--)stars.add(new Option('★'.repeat(i),i));
 section.append(stars,body,el('p','','Your rating and text will be public. Leave out personal details.'),
 button('Publish review',async()=>{if(!account)return;const {error}=await client.from('reviews').upsert({owner:account.id,book_id:b.id,body:body.value.trim(),stars:+stars.value,created_at:new Date().toISOString()});note.textContent=error?error.message:'Review published';refresh()},'solid'),
 button('Remove my review',async()=>{if(!account)return;const {error}=await client.from('reviews').delete().eq('owner',account.id).eq('book_id',b.id);note.textContent=error?error.message:'Review removed';refresh()},'outline'),note)
}
function remember(b,label,url){
 writeKey('folio:history',[{title:b.title,label,url,date:Date.now()},...readKey('folio:history').filter(x=>x.url!==url)].slice(0,75));
}
function fileLink(b,label,url){const a=external(label,url,'fileLink');a.onclick=()=>remember(b,label,url);return a}
$('#historyBtn').onclick=()=>{
 const items=readKey('folio:history');
 pop('Download history',el('p','','Links opened on this device. Your browser manages completed downloads.'));
 for(const entry of items){
 const r=el('div','row');r.append(el('strong','',entry.title),el('span','',new Date(entry.date).toLocaleDateString()),external(entry.label,entry.url,'outline'));inside.append(r)
 }
 if(!items.length)inside.append(el('p','','No download links opened yet.'));
 else inside.append(button('Clear history',()=>{writeKey('folio:history',[]);panel.close()},'outline'));
};
Object.assign(names,{all:'All libraries',pg:'Gutenberg',google:'Google Books',pm:'PubMed',europe:'Europe PMC',alex:'OpenAlex',doab:'DOAB',oapen:'OAPEN',arxiv:'arXiv',core:'CORE',semantic:'Semantic Scholar'});
for(const key of Object.keys(names).slice(4))library.add(new Option(names[key],key));
const moreLinks={
 google:'https://books.google.com/books?q=',semantic:'https://www.semanticscholar.org/search?q=',core:'https://core.ac.uk/search?q=',doab:'https://directory.doabooks.org/discover?query=',oapen:'https://library.oapen.org/discover?query=',arxiv:'https://arxiv.org/search/?searchtype=all&query=',pm:'https://pubmed.ncbi.nlm.nih.gov/?term=',alex:'https://openalex.org/works?search=',europe:'https://europepmc.org/search?query=',pg:'https://www.gutenberg.org/ebooks/search/?query=',ia:'https://archive.org/search?query=',cr:'https://search.crossref.org/?q=',ol:'https://openlibrary.org/search?q='};
const enc=encodeURIComponent;
function smart(q){
 const by=q.match(/^(?:find |show me )?(?:books? |novels? )?by (.+)$/i);
 if(by){mode='author';return by[1]}
 return q.replace(/^(?:(?:can you |please )?(?:find|show|recommend|give)(?: me)? )?(?:some )?(?:books?|research papers?|articles?) (?:about|on|for) /i,'').trim()||q;
}
const plainAuthors=a=>a?.slice(0,4).map(x=>x.name).join(', ');
const urlsOnly=s=>typeof s==='string'&&s.startsWith('https://')?s:null;
async function fetchJSON(url,signal,options={}){
 const r=await fetch(url,{...options,signal});if(!r.ok)throw Error('Unavailable');return r.json();
}
async function provider(source,p,signal){
 if(source==='ol')return openSearch(p,signal);
 if(['ia','cr'].includes(source))return catalog(source,p,signal);
 const term=enc(query),limit=12;
 let rows=[],total=0;
 if(source==='pg'){
 let d;
 try{d=await fetchJSON('https://gutendex.com/books/?search='+term+'&page='+p,AbortSignal.any([signal,AbortSignal.timeout(8500)]))}catch{
 const found=classics.filter(x=>(x.title+' '+x.author).toLowerCase().includes(query.toLowerCase()));
 if(!found.length)throw Error();return {books:p===1?found:[],total:found.length,local:true}
 }
 return {total:d.count,size:32,books:d.results.map(x=>({source,id:'pg'+x.id,pg:x.id,title:x.title,author:plainAuthors(x.authors)||'Unknown author'}))};
 }
 if(['alex','doab','oapen'].includes(source)){
 const filter=source==='alex'?'':'&filter=locations.source.id:'+(source==='doab'?'S4306400539':'S4306402535');
 const d=await fetchJSON('https://api.openalex.org/works?search='+term+'&page='+p+'&per_page=12'+filter,signal);
 total=d.meta.count;rows=d.results.map(x=>[x.id,x.title,x.authorships.slice(0,3).map(a=>a.author.display_name).join(', '),x.publication_year,x.doi||x.id,x.best_oa_location?.pdf_url]);
 }else if(source==='pm'||source==='europe'){
 const d=await fetchJSON('https://www.ebi.ac.uk/europepmc/webservices/rest/search?query='+enc(source==='pm'?'('+query+') AND SRC:MED':query)+'&format=json&pageSize=12&page='+p,signal);
 total=d.hitCount;rows=d.resultList.result.map(x=>[x.source+x.id,x.title,x.authorString,x.pubYear,source==='pm'?'https://pubmed.ncbi.nlm.nih.gov/'+x.id+'/':'https://europepmc.org/article/'+x.source+'/'+x.id,x.isOpenAccess==='Y'&&x.hasPDF==='Y'&&x.pmcid?'https://europepmc.org/articles/'+x.pmcid+'?pdf=render':null]);
 }else{
 let d=await fetchJSON(endpoint+'/functions/v1/folio-catalog',signal,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+catalogJWT},body:JSON.stringify({source,q:query,page:p})});
 if(d.unavailable&&source==='google')d=await fetchJSON('https://www.googleapis.com/books/v1/volumes?q='+term+'&startIndex='+((p-1)*12)+'&maxResults=12',signal);
 if(d.unavailable)throw Error();
 if(source==='arxiv'){
 const xml=new DOMParser().parseFromString(d.xml,'application/xml');
 total=Number(xml.getElementsByTagNameNS('*','totalResults')[0]?.textContent||0);
 rows=[...xml.querySelectorAll('entry')].map(x=>{const id=x.querySelector('id').textContent.split('/abs/').pop();return [id,x.querySelector('title').textContent.trim(),[...x.querySelectorAll('author name')].slice(0,3).map(a=>a.textContent).join(', '),x.querySelector('published')?.textContent.slice(0,4),'https://arxiv.org/abs/'+id,'https://arxiv.org/pdf/'+id]});
 }else if(source==='google'){
 total=d.totalItems;rows=(d.items||[]).map(x=>[x.id,x.volumeInfo.title,x.volumeInfo.authors?.join(', '),x.volumeInfo.publishedDate,'https://books.google.com/books?id='+enc(x.id),x.accessInfo?.pdf?.downloadLink]);
 }else{
 total=d.total;rows=(d.items||d.data).map(x=>[x.id||x.paperId,x.title,plainAuthors(x.authors),x.year,x.url||'https://core.ac.uk/works/'+x.id,x.pdf||x.openAccessPdf?.url]);
 }
 }
 return {total,size:limit,books:rows.filter(x=>x[1]&&urlsOnly(x[4])).map(([id,title,author,year,url,pdf])=>({source,id:source+':'+id,title,author:author||'Unknown author',year,url,pdf:urlsOnly(pdf)}))};
}
let pendingChecks=0;const checkQueue=[];
function drain(){
 while(pendingChecks<2&&checkQueue.length){
 const [card,b]=checkQueue.shift();
 if(!card.isConnected)continue;
 pendingChecks++;
 archiveFiles(b.ia).then(files=>{
 if(files.length&&card.isConnected){
 const f=files[0];card.querySelector('.checkFiles')?.replaceWith(fileLink(b,f.label,f.url));card.hidden=false;
 }
 }).catch(()=>{}).finally(()=>{pendingChecks--;drain()})
 }
}
const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);checkQueue.push([e.target,e.target.book]);drain()}},{rootMargin:'180px'});
function observeCard(card,b){card.book=b;observer.observe(card)}
$('#filesOnly').onchange=()=>{
 for(const c of grid.children){
 c.hidden=$('#filesOnly').checked&&!c.querySelector('.fileLink');
 if(c.hidden&&c.book){observer.unobserve(c);checkQueue.push([c,c.book])}
 }
 drain();
};
async function search(p=1){
 show('search');page=p;const source=library.value;
 $('#source').textContent=names[source];$('#filters').hidden=source!=='ol';elsewhere();
 const controller=request=new AbortController(),all=source==='all';
 const keys=all?Object.keys(names).filter(x=>x!=='all'):[source];
 if(all)for(const key of ['semantic','core','doab','oapen'])$('#other').append(external(names[key]+' ↗',moreLinks[key]+enc(query)));
 else $('#other').append(external(names[source]+' ↗',moreLinks[source]+enc(query)));
 notice.textContent='Searching…';const pool=new Map();let done=0,next=false;
 let refreshTimer;let firstPaint=true;
 function paint(){
 if(controller!==request||controller.signal.aborted)return;
 const list=[],seen=new Set();
 for(let i=0;i<32;i++)for(const k of keys){
 const b=pool.get(k)?.[i];if(!b)continue;
 const id=b.id;if(seen.has(id))continue;seen.add(id);list.push(b)
 }
 if(firstPaint){observer.disconnect();render(list);firstPaint=false}
 else{
 const previous=new Map([...grid.children].map(c=>[c.dataset.id,c]));
 const fragment=document.createDocumentFragment();for(const c of [...grid.children])fragment.append(c);
 render(list.filter(b=>!previous.has(b.id)));
 grid.prepend(fragment);
 }
 if($('#filesOnly').checked)$('#filesOnly').onchange();
 notice.textContent=list.length?list.length+' results · Page '+p+(done<keys.length?' · Searching…':''):done<keys.length?'Searching…':'No results returned. Try another source or fewer words.';
 pages.replaceChildren();if(p>1)pages.append(button('← Previous',()=>go(p-1)));if(next&&p<100)pages.append(button('Next page →',()=>go(p+1)));
 }
 await Promise.all(keys.map(async key=>{
 const badge=el('span','',names[key]+' …');$('#health').append(badge);
 try{
 const r=await provider(key,p,AbortSignal.any([controller.signal,AbortSignal.timeout(18000)]));
 if(controller.signal.aborted)return;
 pool.set(key,r.books);next ||= p*(r.size||24)<r.total;
 badge.textContent=names[key]+(r.local?' · classics only · ':' · ')+Number(r.total).toLocaleString();
 }catch{badge.textContent=names[key]+' · unavailable';badge.className='miss'}
 finally{done++;clearTimeout(refreshTimer);refreshTimer=setTimeout(paint,done===keys.length?0:220)}
 }));
}
function runTopic(q,s='all'){
 panel.close();library.value=s;sourceOptions();$('#mode').value='q';$('#term').value=q;$('#search').requestSubmit();$('#catalog').scrollIntoView();
}
$('#vetBtn').onclick=()=>{
 pop('Veterinary library',el('p','','Choose a subject to search across catalogs.'));
 for(const topic of ['Animal anatomy','Veterinary pathology','Veterinary pharmacology','Veterinary microbiology','Animal physiology','Veterinary surgery','Veterinary research']){
 const row=el('div','row');row.append(el('strong','',topic),button('All libraries',()=>runTopic(topic),'outline'),button('PubMed',()=>runTopic(topic,'pm'),'outline'));inside.append(row)
 }
};
$('#recommend').onclick=()=>{
 const scores=new Map();
 for(const b of shelf){
 for(const word of b.title.toLowerCase().match(/[\p{L}]{5,}/gu)||[])if(!['their','which','about','these','edition','volume'].includes(word))scores.set(word,(scores.get(word)||0)+1);
 }
 pop('For you',el('p','',shelf.length?'Suggestions from titles and authors on your shelf.':'Save books for personalized suggestions. Try these topics first.'));
 const picks=[...scores].sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x[0]);
 if(!picks.length)picks.push('Animal anatomy','Literature','Computer science');
 for(const q of picks)inside.append(button(q,()=>runTopic(q),'outline'));
 for(const a of new Set(shelf.slice(0,4).map(b=>b.author.split(',')[0])))inside.append(button('More by '+a,()=>runTopic('books by '+a,'ol'),'outline'))
};
$('#scan').onclick=()=>{
 const video=el('video'),file=el('input'),msg=el('p'),decoder=new FolioKit.BrowserMultiFormatReader();
 file.type='file';file.accept='image/*';video.playsInline=true;video.muted=true;
 let closed=false,controls;
 function found(r){const code=r?.getText();if(!/^97[89]\d{10}$/.test(code))return false;runTopic(code,'ol');return true}
 file.onchange=async()=>{if(!file.files[0])return;const url=URL.createObjectURL(file.files[0]);try{if(!found(await decoder.decodeFromImageUrl(url)))throw Error()}catch{msg.textContent='No ISBN found. Try a clearer image.'}finally{URL.revokeObjectURL(url)}};
 pop('Scan ISBN',el('p','','Use a photo of the barcode or start the camera.'),file,button('Start camera',async e=>{
 e.target.disabled=true;try{controls=await decoder.decodeFromVideoDevice(undefined,video,r=>{if(!closed&&r)found(r)});if(closed)controls.stop()}catch{msg.textContent='Camera unavailable. Upload a barcode photo.'}
 },'solid'),video,msg);
 stop=()=>{closed=true;controls?.stop();video.srcObject?.getTracks().forEach(t=>t.stop())};
};
show('home');

function openSignInLink(){
 if(location.hash==='#signin'&&!panel.open)profile();
}
window.addEventListener('hashchange',openSignInLink);
window.addEventListener('DOMContentLoaded',openSignInLink);
