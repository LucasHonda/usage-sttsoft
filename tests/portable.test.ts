import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {portableOptions,parsePortableConfig,isSupportedNode,portableTransport} from '../apps/collector/src/portable.ts';
test('portable collector supports the notebook Node version and collects Claude only',()=>{
 assert.equal(isSupportedNode('24.18.0'),true);assert.equal(isSupportedNode('22.19.0'),true);assert.equal(isSupportedNode('20.19.0'),false);
 const config=parsePortableConfig({key:'fake-test-key-123456',name:'NOTEBOOK-CLAUDE'});const options=portableOptions(config,'C:/portable-state','C:/test-claude');assert.equal(options.url,'https://usage.sttsoft.com.br');assert.equal(options.roots.length,1);assert.equal(options.roots[0].provider,'claude');assert.ok(options.roots[0].path.endsWith('projects'));assert.equal(JSON.stringify(options).includes('codex'),false);
});
test('portable configuration rejects provider credentials and unexpected metadata',()=>{
 assert.throws(()=>parsePortableConfig({key:'x',name:'NOTEBOOK'}));assert.throws(()=>parsePortableConfig({key:'fake-test-key-123456',name:'NOTEBOOK',anthropicKey:'private'}));assert.throws(()=>parsePortableConfig({key:'fake-test-key-123456',name:'NOTEBOOK',url:'https://other.test'}));
});
test('portable cancellation aborts a blocked network request',async()=>{
 let received!:()=>void;const incoming=new Promise<void>(r=>received=r);const server=createServer(()=>received());await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address() as {port:number};const controller=new AbortController();
 try{const request=portableTransport('fake-test-key',controller.signal)(`http://127.0.0.1:${address.port}`,{});await incoming;controller.abort();await assert.rejects(request,{name:'AbortError'});}finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
});
