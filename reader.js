const dbReady=new Promise((resolve,reject)=>{
 const op=indexedDB.open('folio-documents',1);
 op.onupgradeneeded=()=>op.result.createObjectStore('documents',{keyPath:'id'});
 op.onsuccess=()=>resolve(op.result);op.onerror=()=>reject(op.error);
});
async function records(action,arg){
 const db=await dbReady;return new Promise((ok,bad)=>{
 const tx=db.transaction('documents','readwrite'),r=tx.objectStore('documents')[action](arg);
 tx.oncomplete=()=>ok(r.result);tx.onabort=()=>bad(tx.error)
 });
}
const mime={pdf:'application/pdf',epub:'application/epub+zip',txt:'text/plain'};
const typeFor=name=>name.toLowerCase().split('.').pop();
async function readClassic(b){
 const waiting=el('p','','Getting the book from Project Gutenberg…');pop(b.title,waiting);
 try{
 const data=await fetchJSON(endpoint+'/functions/v1/folio-catalog',AbortSignal.timeout(24000),{method:'POST',headers:{Authorization:'Bearer '+catalogJWT,'Content-Type':'application/json'},body:JSON.stringify({source:'text',q:String(b.pg),page:1})});
 if(!data.text)throw Error();
 if(waiting.isConnected&&panel.open)openFile(new File([data.text],b.title+'.txt',{type:'text/plain'}));
 }catch{waiting.textContent='Text unavailable. Open the EPUB in Reader instead.';waiting.append(epub(b))}
}
async function libraryFiles(){
 const input=el('input');input.type='file';input.accept='.pdf,.epub,.txt';input.ariaLabel='Open file';
 input.onchange=()=>{if(input.files[0])openFile(input.files[0])};
 const local=el('section','stack'),remote=el('section','stack');
 pop('Reader',el('p','','Open a PDF, EPUB or TXT file. Files stay on your device unless you choose private upload.'),input,local,remote);
 local.append(el('h3','','Offline books'));
 try{
 const items=await records('getAll');
 if(!items.length)local.append(el('p','','Open a file and choose Save offline to keep it here.'));
 for(const item of items){
 const row=el('div','row');row.append(el('strong','',item.name),button('Read',()=>openFile(item.blob),'solid'),button('Remove',async()=>{await records('delete',item.id);row.remove()},'outline'));local.append(row)
 }
 }catch{local.append('Offline storage unavailable.')}
 if(!account){remote.append(button('Sign in for private files',profile,'outline'));return}
 const owner=account.id,bucket=client.storage.from('reading');
 remote.append(el('h3','','Private cloud files'));
 const {error,data}=await bucket.list(owner,{limit:100});
 if(error){remote.append('Could not load private files.');return}
 if(owner!==account?.id||!remote.isConnected)return;
 if(!data.length)remote.append('No private files saved.');
 for(const entry of data){
 const path=owner+'/'+entry.name,row=el('div','row'),name=entry.name.slice(37);
 row.append(el('strong','',name),button('Read',async()=>{
 const {data,error}=await bucket.download(path);if(error){row.append('Could not open this file.');return}
 openFile(new File([data],name,{type:data.type}))
 },'solid'),button('Delete',async e=>{
 if(e.target.textContent!=='Confirm delete'){e.target.textContent='Confirm delete';return}
 const r=await bucket.remove([path]);if(!r.error)row.remove();else row.append('Delete failed.')
 },'outline'));remote.append(row)
 }
}
$('#readerBtn').onclick=$('#local').onclick=libraryFiles;
function epubChapters(buffer){
 const decoder=new TextDecoder(),xml=new DOMParser();let bytes=0;
 const files=FolioKit.unzipSync(new Uint8Array(buffer),{filter:f=>{
 if(!/\.(xml|opf|html?|xhtml)$/i.test(f.name))return false;
 bytes+=f.originalSize;if(bytes>36000000)throw Error();return true
 }});
 const parse=name=>xml.parseFromString(decoder.decode(files[name]),'application/xml');
 const root=parse('META-INF/container.xml').querySelector('rootfile').getAttribute('full-path'),pkg=parse(root);
 const paths=new Map([...pkg.querySelectorAll('manifest item')].map(n=>[n.id||n.getAttribute('id'),n.getAttribute('href')]));
 return [...pkg.querySelectorAll('spine itemref')].map(ref=>{
 const href=paths.get(ref.getAttribute('idref'));if(!href)return '';
 const key=decodeURIComponent(new URL(href,'https://book.local/'+root).pathname.slice(1));
 if(!files[key])return '';
 const doc=parse(key);doc.querySelectorAll('script,style,svg').forEach(n=>n.remove());
 doc.querySelectorAll('p,div,h1,h2,h3,li,br').forEach(n=>n.append('\n'));
 return doc.querySelector('body')?.textContent.trim()||''
 }).filter(Boolean)
}
function excerpts(t){
 const parts=t.replace(/\s+/g,' ').match(/[^.!?؟。]+[.!?؟。]?/gu)||[];
 return parts.filter(x=>x.trim().length>15).map(x=>x.trim());
}
function terms(t){return t.toLowerCase().match(/[\p{L}]{4,}/gu)?.filter(x=>!['this','that','from','what','with','have','were','which','there','when','some','into','about','their','they','these','where','does','will','more','than','them','also','your','very','been','would','other','could','should','those','each','such','only','most','then','well','first','over','upon','said'].includes(x))||[]}
function rank(t,q=''){
 const freq=new Map();
 for(const w of terms(q||t))freq.set(w,(freq.get(w)||0)+1);
 return excerpts(t).map((s,i)=>({s,i,score:[...new Set(terms(s))].reduce((n,w)=>n+(freq.get(w)||0),0)/Math.sqrt(s.length)})).sort((a,b)=>b.score-a.score)
}
function study(t,answer,task,q){
 answer.replaceChildren();
 const ranked=rank(t,q);
 if(task==='Summary'||task==='Ask'){
 const results=ranked.filter(x=>!q||x.score>0).slice(0,q?3:5).sort((a,b)=>a.i-b.i);
 answer.textContent=results.length?(q?'Relevant passages':'Key sentences')+'\n\n'+results.map(r=>r.s).join('\n\n'):'No matching passages. Try a different phrase or more text.';return
 }
 const words=[...new Set(terms(t))].slice(0,1200).sort((a,b)=>b.length-a.length);
 let count=0;const used=new Set();
 for(const {s} of ranked){
 const word=words.find(w=>!used.has(w)&&terms(s).includes(w));if(!word)continue;
 used.add(word);const card=el('section','stack'),feedback=el('strong');
 const prompt=s.replace(new RegExp('(?<![\\p{L}])'+word+'(?![\\p{L}])','giu'),'_____');
 card.append(el('p','',prompt));
 if(task==='Flashcards')card.append(button('Reveal answer',()=>feedback.textContent=word,'outline'));
 else{
 const opts=[word,...words.filter(w=>!terms(s).includes(w)).slice(0,3)];
 if(opts.length<2)continue;
 for(const x of opts.sort(()=>Math.random()-.5))card.append(button(x,()=>feedback.textContent=x===word?'Correct ✓':'Try again','outline'))
 }
 card.append(feedback);answer.append(card);if(++count===5)break;
 }
 if(!count)answer.textContent='Select a longer passage with several sentences.'
}
let modelWorker;
function localAI(prompt,answer){
 if(!navigator.gpu){answer.textContent='This browser has no WebGPU. Use the instant study tools below.';return}
 modelWorker?.terminate();modelWorker=new Worker('model.js',{type:'module'});
 modelWorker.onmessage=e=>{if(e.data==='ready')modelWorker.postMessage(prompt);else answer.textContent=e.data};
 modelWorker.onerror=()=>answer.textContent='Model could not load. Try instant tools.';
 answer.textContent='Loading local model…'
}
async function openFile(file){
 const status=el('p','','Opening…');pop(file.name,status);
 try{
 const type=typeFor(file.name);if(!mime[type]||file.size>150*1024*1024)throw Error();
 let pdf,chapters=[],i=0,task=0,completeText='';
 if(type==='pdf'){
 if(!Promise.withResolvers)Promise.withResolvers=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {resolve,reject,promise}};
 const mod=await import('./pdf.min.mjs');mod.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs';
 pdf=await mod.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,disableAutoFetch:true}).promise;
 }else if(type==='epub')chapters=epubChapters(await file.arrayBuffer());
 else chapters=(await file.text()).match(/[\s\S]{1,7500}(?:\s|$)|[\s\S]{1,7500}/g)||[];
 const count=pdf?pdf.numPages:chapters.length;if(!count)throw Error();
 if(!status.isConnected||!panel.open){pdf?.destroy();return}
 const progress='position:'+file.name+':'+file.size;
 i=Math.max(0,Math.min(count-1,Number(readKey(progress,0))||0));
 const actions=el('div','rail'),paper=el('div'),index=el('input'),text=el('textarea'),answer=el('div'),question=el('input'),studyBox=el('section','stack'),tools=el('div','rail'),note=el('p');
 index.type='number';index.min=1;index.max=count;index.ariaLabel='Page';index.style.width='88px';
 paper.id='paper';paper.dir='auto';answer.id='answer';answer.dir='auto';text.dir='auto';text.placeholder='Page text or pasted passage';text.ariaLabel='Study text';question.placeholder='Ask about the text';question.ariaLabel='Ask a question';
 panel.className='reading';inside.replaceChildren(actions,note,paper,studyBox);
 stop=()=>{modelWorker?.terminate();pdf?.destroy()};
 async function pageAt(n){
 i=Math.max(0,Math.min(count-1,n));index.value=i+1;writeKey(progress,i);
 const current=++task;paper.replaceChildren();paper.scrollTop=0;text.value='';answer.replaceChildren();
 try{
 if(pdf){
 const page=await pdf.getPage(i+1);if(current!==task)return;
 const v=page.getViewport({scale:1}),scale=Math.min(2.2,1700/v.width,2200/v.height),vp=page.getViewport({scale}),canvas=el('canvas');
 canvas.width=vp.width;canvas.height=vp.height;paper.append(canvas);
 await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
 const words=await page.getTextContent();if(current!==task)return;
 completeText=words.items.map(x=>x.str).join(' ');
 }else{completeText=chapters[i];paper.textContent=completeText}
 text.value=completeText;
 if(!completeText.trim())text.placeholder='No extractable text. Paste text to study.';
 }catch{note.textContent='Could not render this page.'}
 }
 index.onchange=()=>pageAt(Math.floor(Number(index.value)||1)-1);
 actions.append(button('←',()=>pageAt(i-1),'outline'),index,el('span','','/ '+count),button('→',()=>pageAt(i+1),'outline'),button('Save offline',async()=>{
 try{await records('put',{id:progress,name:file.name,blob:file});note.textContent='Saved on this device.'}catch{note.textContent='Could not save. Check device storage.'}
 },'outline'),button('Private upload',async e=>{
 if(!account){note.textContent='Sign in before uploading.';return}
 if(file.size>26214400){note.textContent='Private upload limit is 25 MB.';return}
 e.target.disabled=true;note.textContent='Uploading…';
 const name=file.name.replace(/[^a-zA-Z0-9._ -]/g,'_').slice(-120);
 const {error}=await client.storage.from('reading').upload(account.id+'/'+crypto.randomUUID()+'-'+name,file,{contentType:mime[type]});
 note.textContent=error?error.message:'Saved in your private account.';e.target.disabled=false;
 },'outline'));
 const ask=()=>study(text.value,answer,'Ask',question.value.trim());
 const questionRow=el('div','rail');questionRow.append(question,button('Ask',ask,'solid'));question.onkeydown=e=>{if(e.key==='Enter')ask()};
 for(const action of ['Summary','Flashcards','Quiz'])tools.append(button(action,()=>study(text.value,answer,action,''),'outline'));
 const lang=el('select');for(const [v,t] of [['ckb','کوردی'],['ar','العربية'],['en','English']])lang.add(new Option(t,v));
 lang.ariaLabel='Translation language';
 const translate=el('div','rail');translate.append(lang,button('Translate ↗',()=>{
 const t=text.value.substring(text.selectionStart,text.selectionEnd)||text.value;
 if(!t.trim())return;
 answer.replaceChildren(el('p','','Only follow the link if you want to share the selected text with Google Translate (up to 1,500 characters).'),external('Open Google Translate ↗','https://translate.google.com/?sl=auto&tl='+lang.value+'&text='+enc(t.slice(0,1500))+'&op=translate','solid'));
 },'outline'));
 const range=el('div','rail'),first=el('input'),last=el('input');
 for(const n of [first,last]){n.type='number';n.min=1;n.max=count;n.style.width='84px'}
 first.ariaLabel='Study from';last.ariaLabel='Study through';first.value=1;last.value=Math.min(count,10);
 range.append(el('span','','Study range'),first,el('span','','–'),last,button('Load text',async e=>{
 const start=Number(first.value),end=Number(last.value);
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end>count||end<start||end-start>=100){answer.textContent='Choose 1 to 100 consecutive pages or sections.';return}
 const n=task;e.target.disabled=true;
 try{
 const parts=[];
 for(let j=start;j<=end;j++){
 if(!panel.open||n!==task)return;
 answer.textContent='Reading section '+j+'…';
 parts.push(pdf?(await (await pdf.getPage(j)).getTextContent()).items.map(x=>x.str).join(' '):chapters[j-1]);
 if(parts.join(' ').length>350000)throw Error()
 }
 text.value=parts.join('\n\n');answer.textContent='Loaded sections '+start+'–'+end+'.';
 }catch{answer.textContent='Try a shorter range.'}finally{e.target.disabled=false}
 },'outline'));
 const ai=el('details');ai.append(el('summary','','AI study assistant · optional'),el('p','','Runs locally on compatible WebGPU devices. First use downloads a model of about 500 MB from Hugging Face and software from jsDelivr. Check answers against the book.'));
 const aiButtons=el('div','rail');
 for(const [label,instruction] of [['AI summary','Summarize the passage briefly.'],['AI chat','Answer only from the passage.'],['AI translation','Translate this passage.'],['AI quiz','Create two multiple choice questions with answers.'],['AI cards','Create three question and answer flashcards.']]){
 aiButtons.append(button(label,()=>{
 const t=text.value.substring(text.selectionStart,text.selectionEnd)||text.value;
 if(!t.trim()){answer.textContent='Add text first.';return}
 const items=label==='AI chat'?rank(t,question.value).slice(0,6).map(r=>r.s).join(' '):label!=='AI translation'&&t.length>3000?rank(t).slice(0,18).sort((a,b)=>a.i-b.i).map(r=>r.s).join(' '):t;
 localAI(instruction+(label==='AI translation'?' Target language: '+({ar:'Arabic',ckb:'Sorani Kurdish',en:'English'})[lang.value]:'')+(label==='AI chat'?' Question: '+question.value:'')+'\nPassage:\n'+items.slice(0,3000),answer);
 },'outline'))
 }
 ai.append(aiButtons);
 studyBox.append(el('h3','','Study tools'),el('p','','Use the current page or chapter, or paste text. Instant tools work offline. AI uses up to 3,000 characters.'),range,text,questionRow,tools,translate,ai,answer);
 await pageAt(i);
 }catch{status.textContent='Unable to open this document. Choose an unprotected PDF, text EPUB or TXT file up to 150 MB.'}
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
