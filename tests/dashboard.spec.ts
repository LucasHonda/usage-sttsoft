import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/');await page.getByLabel('Senha do painel').fill('test-password-123');await page.getByRole('button',{name:'Entrar'}).click();await expect(page.getByText('TOKENS HOJE',{exact:true})).toBeVisible();});
for(const size of [{width:360,height:840},{width:390,height:844},{width:768,height:1024},{width:1440,height:1000}])test(`telemetry instrument fits ${size.width}x${size.height}`,async({page})=>{
 await page.setViewportSize(size);await expect(page.getByText('CODEX',{exact:true}).first()).toBeVisible();await expect(page.getByText('CLAUDE CODE',{exact:true}).first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();if(size.height===840)expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBeTruthy();
 await page.screenshot({path:`test-results/dashboard-${size.width}.png`,fullPage:true});
});
test('every ambient pixel-shift position stays inside the 21:9 viewport',async({page})=>{
 await page.setViewportSize({width:360,height:840});for(let minute=0;minute<4;minute++){await page.clock.setFixedTime(new Date(Date.UTC(2026,10,29,12,minute)));const x=minute===1?1:minute===3?-1:0,y=minute===2?1:0;await expect.poll(()=>page.locator('main').getAttribute('style')).toContain(`--shift-x: ${x}px`);await expect.poll(()=>page.locator('main').getAttribute('style')).toContain(`--shift-y: ${y}px`);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+2)).toBeTruthy();}
});
for(const size of [{width:840,height:360},{width:840,height:280},{width:760,height:300},{width:720,height:280}])test(`landscape monitor fits ${size.width}x${size.height}`,async({page})=>{
 await page.route('**/v1/usage/summary*',async route=>{const response=await route.fetch();const s=await response.json();s.today.total=12500420;s.providers.codex.total=12500420;s.limits=[{provider:'codex',kind:'primary',at:new Date().toISOString(),percent:36,windowMinutes:300,resetsAt:new Date(Date.now()+7200000).toISOString(),source:'local-log'},{provider:'codex',kind:'secondary',at:new Date().toISOString(),percent:4,windowMinutes:10080,resetsAt:new Date(Date.now()+500000000).toISOString(),source:'local-log'}];await route.fulfill({response,json:s});});
 await page.setViewportSize(size);await page.reload();await expect(page.locator('.dial-number').first()).toContainText('36');await expect.poll(()=>page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}))).toEqual({width:size.width,height:size.height});
 for(const selector of ['.dials','.total-section','.history-section','.limits-section','footer']){const box=await page.locator(selector).boundingBox();expect(box!.y).toBeGreaterThanOrEqual(0);expect(box!.y+box!.height).toBeLessThanOrEqual(size.height);}
 const limits=await page.locator('.limits-section').boundingBox();const lastLimit=await page.locator('.unavailable').last().boundingBox();expect(lastLimit!.y+lastLimit!.height).toBeLessThanOrEqual(limits!.y+limits!.height);await expect(page.locator('.total-number')).toHaveText('12.500.420');
 await page.getByRole('button',{name:'Configurações'}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'Fechar configurações'}).click();await page.screenshot({path:`test-results/landscape-${size.width}-${size.height}.png`,fullPage:true});
});
test('settings, goals and periods remain usable; unavailable metrics are explicit',async({page})=>{
 await expect(page.getByText('Assinatura indisponível').first()).toBeVisible();await page.getByRole('button',{name:'Configurações'}).click();await page.getByLabel('Meta diária Codex').fill('1000');await page.getByRole('button',{name:'Salvar configurações'}).click();await expect(page.getByText('Meta pessoal diária').first()).toBeVisible();
 await page.getByRole('button',{name:'7 dias',exact:true}).click();await expect(page.getByText('7 DIAS',{exact:true})).toBeVisible();
});
test('cached data is clearly stale offline and recovers when connection returns',async({page,context})=>{
 await context.setOffline(true);await page.reload();await expect(page.getByText(/DADOS DESATUALIZADOS/)).toBeVisible();await context.setOffline(false);await expect(page.getByText('CONECTADO',{exact:true})).toBeVisible({timeout:20000});
});
test('logout revokes access and clears cached snapshots',async({page})=>{
 await page.getByRole('button',{name:'Configurações'}).click();await page.getByRole('button',{name:'Sair do painel'}).click();await expect(page.getByLabel('Senha do painel')).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('stt-usage-cache'))).toBeNull();
});
test('offline cache is removed as soon as its login authorization expires',async({page,context})=>{
 await context.setOffline(true);await page.evaluate(()=>localStorage.setItem('stt-usage-auth-until',String(Date.now()-1)));await expect(page.getByLabel('Senha do painel')).toBeVisible({timeout:4000});expect(await page.evaluate(()=>localStorage.getItem('stt-usage-cache'))).toBeNull();
});
test('slow requests and a temporary API failure retain marked snapshots and recover',async({page})=>{
 await page.route('**/v1/usage/summary*',async route=>{await new Promise(r=>setTimeout(r,500));await route.continue();});await page.reload();await expect(page.getByText('TOKENS HOJE',{exact:true})).toBeVisible();
 await page.route('**/v1/usage/summary*',route=>route.abort());await page.reload();await expect(page.getByText('DADOS DESATUALIZADOS',{exact:true})).toBeVisible();await page.unroute('**/v1/usage/summary*');await page.reload();await expect(page.getByText('CONECTADO',{exact:true})).toBeVisible();
});
test('new telemetry updates the dashboard through the real SSE connection',async({page})=>{
 const before=Number((await page.locator('.total-number').innerText()).replace(/\D/g,''));const key=await page.request.post('/v1/agents',{headers:{origin:'http://127.0.0.1:3202'},data:{name:'TESTE SSE'}});const agent=await key.json();
 await page.request.post('/v1/telemetry/batch',{headers:{authorization:'Bearer '+agent.key},data:{events:[{id:'fixture-sse',provider:'claude',at:new Date().toISOString(),model:'fixture-sse-test',input:7770,output:7,cacheRead:0,cacheWrite:0,reasoning:null,total:7777,source:'message'}],limits:[]}});await expect(page.locator('.total-number')).toHaveText(new Intl.NumberFormat('pt-BR').format(before+7777),{timeout:5000});
});
test('collector state identifies the Claude notebook independently of the first computer',async({page})=>{
 await page.route('**/v1/usage/summary*',async route=>{const response=await route.fetch(),s=await response.json();s.agents=[{id:'pc',name:'HONDA-PC',lastSeen:'2020-01-01T00:00:00Z',queue:0,status:[{provider:'codex',files:1,events:0,errors:0,available:true}],revoked:false},{id:'notebook',name:'NOTEBOOK-CLAUDE',lastSeen:new Date().toISOString(),queue:0,status:[{provider:'claude',files:34,events:0,errors:0,available:true}],revoked:false}];await route.fulfill({response,json:s});});await page.reload();await expect(page.locator('.dial.claude .provider-collector-state')).toContainText('COLETOR ONLINE');await expect(page.locator('.dial.codex .provider-collector-state')).toContainText('SEM SINAL');await expect(page.locator('footer')).toContainText('NOTEBOOK-CLAUDE: online');await page.getByRole('button',{name:'Configurações'}).click();await expect(page.locator('.agent-item').filter({hasText:'NOTEBOOK-CLAUDE'})).toContainText('Online');
});
test('portrait fits collector names and provider windows together',async({page})=>{
 await page.route('**/v1/usage/summary*',async route=>{const response=await route.fetch(),s=await response.json();const at=new Date().toISOString();s.agents=[{id:'pc',name:'HONDA-PC',lastSeen:at,queue:0,status:[{provider:'codex',files:9,events:0,errors:0,available:true}],revoked:false},{id:'notebook',name:'NOTEBOOK-CLAUDE',lastSeen:at,queue:0,status:[{provider:'claude',files:34,events:0,errors:0,available:true}],revoked:false}];s.limits=['primary','secondary'].map((kind,i)=>({provider:'codex',kind,at,percent:20,windowMinutes:i?10080:300,resetsAt:new Date(Date.now()+7200000).toISOString(),source:'local-log'}));await route.fulfill({response,json:s});});await page.setViewportSize({width:360,height:840});await page.reload();await expect(page.locator('footer')).toContainText('NOTEBOOK-CLAUDE: online');await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollHeight)).toBe(840);
});
