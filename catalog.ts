const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Content-Type':'application/json'};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 try{
 const {source,q,page}=await req.json();
 if(typeof q!=='string'||!q.trim()||q.length>150||!Number.isInteger(page)||page<1||page>100)throw Error();
 const term=encodeURIComponent(q),offset=(page-1)*12;
 if(source==='text'&&/^[1-9][0-9]{0,5}$/.test(q)){
 const r=await fetch('https://www.gutenberg.org/cache/epub/'+q+'/pg'+q+'.txt',{signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error();
 const text=await r.text();if(text.length>6000000||text.trim().startsWith('<'))throw Error();
 return Response.json({text},{headers});
 }
 const urls:Record<string,string>={
 arxiv:'https://export.arxiv.org/api/query?search_query=all:'+term+'&start='+offset+'&max_results=12',
 core:'https://api.core.ac.uk/v3/search/works?q='+term+'&limit=12&offset='+offset,
 semantic:'https://api.semanticscholar.org/graph/v1/paper/search?query='+term+'&offset='+offset+'&limit=12&fields=title,authors,year,openAccessPdf,url',
 google:'https://www.googleapis.com/books/v1/volumes?q='+term+'&startIndex='+offset+'&maxResults=12'
 };
 if(!Object.hasOwn(urls,source))throw Error();
 const r=await fetch(urls[source],{signal:AbortSignal.timeout(11000)});
 if(!r.ok)throw Error();
 if(source==='arxiv')return Response.json({xml:await r.text()},{headers});
 const d=await r.json();
 if(source==='core')return Response.json({total:d.totalHits,items:d.results.map((x:any)=>({id:x.id,title:x.title,authors:x.authors,year:x.yearPublished,pdf:x.downloadUrl}))},{headers});
 return Response.json(d,{headers});
 }catch{return Response.json({unavailable:true},{headers})}
})
