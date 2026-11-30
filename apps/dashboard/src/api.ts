export async function api<T>(url:string,options:RequestInit={}):Promise<T>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{const r=await fetch(url,{...options,credentials:'same-origin',headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers},signal:controller.signal});if(!r.ok){const e=new Error(r.status===401?'unauthorized':'request-failed');throw e;}return await r.json();}finally{clearTimeout(timer);}
}
