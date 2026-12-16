try{
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
 env.allowLocalModels=false;
 const generator=await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{dtype:'q4',device:'webgpu',progress_callback:x=>{if(x.status==='progress')postMessage('Loading AI · '+Math.floor(x.progress)+'%')}});
 self.onmessage=async e=>{
 try{
 postMessage('Generating…');
 const output=await generator([{role:'user',content:e.data}],{max_new_tokens:300,do_sample:false});
 postMessage(output[0].generated_text.at(-1).content)
 }catch{postMessage('Generation unavailable. Use the instant tools.')}
 };
 postMessage('ready')
}catch{postMessage('Local AI unavailable. Use the instant tools or try another device.')}
