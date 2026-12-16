const $=s=>document.querySelector(s);
const classics=[
[1342,'Pride and Prejudice','Jane Austen',1813],
[84,'Frankenstein','Mary Shelley',1818],
[11,'Alice’s Adventures in Wonderland','Lewis Carroll',1865],
[2701,'Moby Dick','Herman Melville',1851],
[1661,'The Adventures of Sherlock Holmes','Arthur Conan Doyle',1892],
[174,'The Picture of Dorian Gray','Oscar Wilde',1890],
[345,'Dracula','Bram Stoker',1897],
[1260,'Jane Eyre','Charlotte Brontë',1847],
[98,'A Tale of Two Cities','Charles Dickens',1859],
[74,'The Adventures of Tom Sawyer','Mark Twain',1876],
[2814,'Dubliners','James Joyce',1914],
[120,'Treasure Island','Robert Louis Stevenson',1883]
].map(([id,title,author,year])=>({id:'pg'+id,pg:id,title,author,year}));
let shelf=[],view='home',page=1,request,query='',mode='q';
try{shelf=JSON.parse(localStorage.getItem('folio:shelf')||'[]').filter(b=>/^(ia:|doi:)|^pg\d+$|^OL\d+W$/.test(b.id))}catch{}
const grid=$('#grid'),notice=$('#notice'),pages=$('#pages'),modal=$('dialog');
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
function button(label,fn,cls=''){
 const n=el('button',cls,label);n.onclick=fn;return n;
}
function external(label,url,cls=''){
 const n=el('a',cls,label);n.href=url;n.target='_blank';n.rel='noopener noreferrer';return n;
}
const saved=b=>shelf.some(x=>x.id===b.id);
function toggle(b){
 shelf=saved(b)?shelf.filter(x=>x.id!==b.id):[b,...shelf];
 try{localStorage.setItem('folio:shelf',JSON.stringify(shelf))}
 catch{notice.textContent='Storage unavailable. Changes apply only until you reload.'}
 if(view==='shelf')show('shelf');else update();
}
function update(){
 $('#shelf b').textContent=shelf.length;
 document.querySelectorAll('.mark').forEach(n=>{
 const active=saved(n.dataset);
 n.setAttribute('aria-pressed',active);
 n.setAttribute('aria-label',(active?'Remove from shelf: ':'Save to shelf: ')+n.dataset.title);
 n.title=active?'Remove from shelf':'Save to shelf';
 });
}
function cover(b){
 const frame=el('div','frame'),book=el('div','cover');
 book.style.setProperty('--tone',['#963f30','#25574c','#224969','#70547e','#835321'][b.title.length%5]);
 book.append(el('span','',b.title));frame.append(book);
 if(b.cover||b.pg||b.source==="ia"){
 const img=new Image();img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
 img.onerror=()=>img.remove();img.onload=()=>{if(img.naturalWidth<10)img.remove();else book.firstChild.remove()};
 img.src=b.source==='ia'?'https://archive.org/services/img/'+encodeURIComponent(b.ia):b.pg?'https://www.gutenberg.org/cache/epub/'+b.pg+'/pg'+b.pg+'.cover.medium.jpg':'https://covers.openlibrary.org/b/id/'+b.cover+'-M.jpg?default=false';
 book.append(img);
 }
 return frame;
}
const fileCache=new Map();
function epub(b){
 return external('↓ Download EPUB','https://www.gutenberg.org/ebooks/'+b.pg+'.epub3.images','fileLink');
}
async function archiveFiles(id){
 if(!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(id))return [];
 if(fileCache.has(id))return fileCache.get(id);
 const r=await fetch('https://archive.org/metadata/'+id,{signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Archive unavailable');
 const {metadata,files}=await r.json();
 if(!metadata||metadata.identifier!==id||!Array.isArray(files))throw Error('Missing record');
 if(['true','1'].includes(String(metadata['access-restricted-item']).toLowerCase()))return [];
 const found=[];
 for(const type of ['pdf','epub']){
  const f=files.find(x=>!x.private && !/encrypted|restricted|lcpdf|_bw\.pdf/i.test(x.name+' '+x.format)
   && !x.name.includes('/') && x.name.toLowerCase().endsWith('.'+type) && Number(x.size)>0);
  if(f)found.push({label:'↓ Download '+type.toUpperCase()+' · '+(Number(f.size)/1048576).toFixed(1)+' MB',
   url:'https://archive.org/download/'+id+'/'+encodeURIComponent(f.name)+'?download=1'});
 }
 fileCache.set(id,found);
 return found;
}
async function downloads(b,box){
 box.textContent='Checking available downloads…';
 const ids=[...new Set([b.ia,...(b.alternates||[])])].filter(Boolean).slice(0,3);
 let failed=false;
 for(const id of ids){
  try{
   const files=await archiveFiles(id);
   if(!box.isConnected)return;
   if(!files.length)continue;
   box.replaceChildren(el('small','','INTERNET ARCHIVE'));
   for(const file of files)box.append(external(file.label,file.url,'fileLink'));
   box.append(external('View this edition ↗','https://archive.org/details/'+encodeURIComponent(id)));
   box.append(el('div','','If a PDF opens in your browser, use Save or Share to keep a copy.'));
   return;
  }catch{failed=true}
 }
 box.textContent=failed?'Could not check all downloads. ':'No public PDF or EPUB found in the editions checked.';
 if(failed)box.append(button('Try again',()=>downloads(b,box),'outline'));
}
function render(books){
 grid.replaceChildren();
 for(const b of books){
 const card=el('article'),open=button('',()=>details(b),'open'),mark=button('',()=>toggle(b),'mark');
 open.setAttribute('aria-label','Details: '+b.title);
 open.append(cover(b),el('span','title',b.title),el('span','author',b.author));
 mark.dataset.id=b.id;mark.dataset.title=b.title;
 mark.innerHTML='<svg width="18" height="20" viewBox="0 0 20 22" aria-hidden="true"><path d="M4 2H16V20L10 16 4 20Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
 card.append(open,mark);
 if(b.pg)card.append(epub(b));
 else if(b.ia)card.append(button('↓ Check downloads',()=>details(b),'checkFiles'));
 grid.append(card);
 }
 update();
}
function details(b){
 const info=el('div'),actions=el('div','actions');
 info.append(el('small','',b.pg?'PROJECT GUTENBERG':names[b.source||'ol'].toUpperCase()),el('h3','',b.title),el('p','',b.author),
 el('p','',[b.year&&(b.source?'Year ':'First published ')+b.year,b.count&&b.count+(b.count===1?' edition':' editions'),b.access].filter(Boolean).join(' · ')));
 if(b.pg){
 const url='https://www.gutenberg.org/ebooks/'+b.pg;
 actions.append(external('Read online ↗',url+'.html.images','solid'),epub(b));
 }else if(b.source==='cr'){
 actions.append(external('Open publisher ↗','https://doi.org/'+encodeURI(b.doi).replaceAll('#','%23'),'solid'));
 }else if(b.source==='ia'){
 actions.append(external('View on Archive ↗','https://archive.org/details/'+encodeURIComponent(b.ia),'solid'));
 }else{
 actions.append(external('View editions ↗','https://openlibrary.org/works/'+b.id,'solid'));
 if(b.ia)actions.append(external('Read on Archive ↗','https://archive.org/details/'+encodeURIComponent(b.ia),'outline'));
 }
 const save=button(saved(b)?'Remove from shelf':'Save to shelf',()=>{toggle(b);save.textContent=saved(b)?'Remove from shelf':'Save to shelf'},'outline');
 actions.append(save);info.append(actions);
 if(b.ia){
  const box=el('div','files');box.setAttribute('role','status');info.append(box);downloads(b,box);
 }else if(!b.pg)info.append(el('p','',b.doi?'Access depends on the publisher.':'Reading and borrowing options vary by edition.'));
 $('#details').replaceChildren(cover(b),info);modal.showModal();
}
$('#close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close()};
function show(next){
 request?.abort();view=next;
 $('#home').classList.toggle('active',next==='home');
 $('#shelf').classList.toggle('active',next==='shelf');
 $('#hero').hidden=next==='shelf';$('#filters').hidden=next!=='search';
 $('#other').replaceChildren();pages.replaceChildren();notice.replaceChildren();grid.replaceChildren();
 $('#source').textContent=next==='home'?'FREE TO READ':next==='shelf'?'SAVED IN THIS BROWSER':'OPEN LIBRARY';
 $('h2').textContent=next==='home'?'Classic essentials':next==='shelf'?'My shelf':'Results for “'+query+'”';
 if(next==='home')render(classics);
 if(next==='shelf'){
 render(shelf);
 if(!shelf.length)notice.append('Your shelf is empty. Use a bookmark to save a book. ',button('Browse books',()=>show('home'),'outline'));
 }
}
const library=$('#library');
const names={ol:'Open Library',ia:'Internet Archive',cr:'Crossref Books'};
function sourceOptions(){
 const source=library.value;
 for(const option of $('#mode').options)option.disabled=source==='cr'&&option.value==='subject';
 if($('#mode').selectedOptions[0].disabled)$('#mode').value='q';
 $('#filters').hidden=source!=='ol'||view!=='search';
 $('#other').replaceChildren();
}
function elsewhere(){
 const q=encodeURIComponent(query);
 const box=$('#other');
 box.replaceChildren('Also search');
 for(const [name,url] of [['Google Books','https://books.google.com/books?q='],['WorldCat','https://search.worldcat.org/search?q='],['Project Gutenberg','https://www.gutenberg.org/ebooks/search/?query=']]){
  box.append(external(name+' ↗',url+q));
 }
}
async function catalog(source,p,signal){
 const start=(p-1)*24;
 if(source==='ia'){
  const field={title:'title:',author:'creator:',subject:'subject:',isbn:'isbn:',q:''}[mode];
  const term=query.replace(/["\\]/g,' ').trim();
  const params=new URLSearchParams({q:field+'"'+term+'" AND mediatype:texts','fl[]':'identifier,title,creator,year',rows:24,page:p,output:'json'});
  const r=await fetch('https://archive.org/advancedsearch.php?'+params,{signal});
  if(!r.ok)throw Error();
  const {response}=await r.json();
  return {total:response.numFound,books:response.docs.map(d=>({
   id:'ia:'+d.identifier,source,ia:d.identifier,title:String(d.title||'Untitled'),
   author:[d.creator].flat().filter(Boolean).join(', ')||'Unknown author',year:d.year
  }))};
 }
 const field={title:'query.title',author:'query.author',q:'query',subject:'query'}[mode];
 const params=new URLSearchParams({rows:24,offset:start,filter:'type:book'});
 if(mode==='isbn')params.set('filter','type:book,isbn:'+query);
 else params.set(field,query);
 const r=await fetch('https://api.crossref.org/works?'+params,{signal});
 if(!r.ok)throw Error();
 const {message}=await r.json();
 return {total:message['total-results'],books:message.items.map(d=>({
  id:'doi:'+d.DOI,source,doi:d.DOI,title:d.title?.[0]||'Untitled',
  author:d.author?.slice(0,3).map(a=>a.name||[a.given,a.family].filter(Boolean).join(' ')).join(', ')||d.publisher||'Unknown author',
  year:d.published?.['date-parts']?.[0]?.[0]
 }))};
}
library.onchange=()=>{
 sourceOptions();
 if(view==='search'&&$('#term').value.trim())$('#search').requestSubmit();
};
async function search(p=1){
 show('search');page=p;
 const source=library.value;
 $('#source').textContent=names[source].toUpperCase();
 $('#filters').hidden=source!=='ol';
 elsewhere();
 const controller=request=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),18000);
 const args=new URLSearchParams({[mode]:query,limit:24,page:p,fields:'key,title,author_name,cover_i,first_publish_year,edition_count,ebook_access,ia,public_scan_b'});
 if($('#language').value)args.set('language',$('#language').value);
 if($('#sort').value)args.set('sort',$('#sort').value);
 if($('#free').checked)args.set('public_scan_b','true');
 notice.textContent='Searching '+names[source]+'…';
 try{
 let books,total;
 if(source!=='ol'){
 ({books,total}=await catalog(source,p,controller.signal));
 }else{
 const r=await fetch('https://openlibrary.org/search.json?'+args,{signal:controller.signal});
 if(!r.ok)throw Error(r.status);
 const data=await r.json();
 if(request!==controller||view!=='search')return;
 total=data.numFound;books=data.docs.filter(d=>/^\/works\/OL\d+W$/.test(d.key)).map(d=>({
 id:d.key.split('/').pop(),title:d.title||'Untitled',author:d.author_name?.slice(0,3).join(', ')||'Unknown author',
 year:d.first_publish_year,count:d.edition_count,cover:d.cover_i,
 access:({public:'Free to read',borrowable:'Borrowing available',printdisabled:'Restricted access'})[d.ebook_access],
 ia:d.ebook_access==='public'||d.public_scan_b===true?d.ia?.[0]:null,alternates:d.ia?.slice(1,3)}));
 }
 if(request!==controller||view!=='search')return;
 render(books);
 notice.textContent=books.length?total.toLocaleString()+' matches · Page '+p:'No matches. Try fewer words or remove a filter.';
 if(p>1)pages.append(button('← Previous',()=>go(p-1)));
 if(p*24<total && (source!=="cr"||p<416))pages.append(button('Next page →',()=>go(p+1)));
 }catch(err){
 if(request!==controller||view!=='search')return;
 notice.replaceChildren('The catalog is unavailable. ',button('Retry',()=>search(p),'outline'),' ',external('Search on Open Library ↗','https://openlibrary.org/search?'+args));
 }finally{clearTimeout(timeout)}
}
function go(p){search(p);$('#catalog').scrollIntoView()}
$('#search').onsubmit=e=>{
 e.preventDefault();query=$('#term').value.trim();mode=$('#mode').value;
 if(!query)return;
 const code=query.replace(/[\s-]/g,'');
 if(mode==='isbn'||(mode==='q'&&/^(\d{9}[\dXx]|\d{13})$/.test(code))){query=code;mode='isbn'}
 search();
};
document.querySelectorAll('.chips button').forEach(n=>n.onclick=()=>{
 $('#term').value=n.textContent;$('#mode').value=library.value==='cr'?'q':'subject';$('#search').requestSubmit()
});
$('#home').onclick=()=>{$('#search').reset();$('#free').checked=false;$('#sort').value=$('#language').value='';show('home')};
$('#shelf').onclick=()=>show('shelf');
$('#filters').onchange=()=>search();
show('home');
