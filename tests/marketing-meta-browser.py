"""Marketing simplificado + Meta preparada: resumo, «Por aprovar» (1 clique / pedir alteração), páginas por clínica, contacto de anúncio → Pedidos, mensagens → Call Center, fila de publicação só aprovada, campanha no pedido."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/mkmeta'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def state(p,expr):return p.evaluate("(k=>{const s=JSON.parse(localStorage.getItem(k));return "+expr+"})('"+K+"')")
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid])
SEED="""k=>{const s=JSON.parse(localStorage.getItem(k));const m=s.marketing=s.marketing||{};m.posts=(m.posts||[]).filter(x=>!String(x.id).startsWith('syn-'));m.campaigns=(m.campaigns||[]).filter(x=>!String(x.id).startsWith('syn-'));s.metaSettings={};s.metaInbox=[];s.metaPublishQueue=[];const c=(s.clinics||[]).find(x=>x.active!==false&&!x.virtual&&x.id!=='administracao');const d=new Date().toISOString().slice(0,10);
m.posts.push({id:'syn-p1',title:'SYN Dor lombar',body:'Texto <b>SYN</b>',platform:'Facebook',clinicIds:[c.id],specialty:'',date:d,owner:'u1',status:'Em revisão',revision:0,history:[]});
m.campaigns.push({id:'syn-c1',title:'SYN Fisio Dezembro',objective:'Marcações',clinicIds:[c.id],channel:'Facebook',start:d,end:d,budgetCents:30000,owner:'u1',status:'Pendente de aprovação',revision:0,history:[]});
m.campaigns.push({id:'syn-c2',title:'SYN Ativa',objective:'Marcações',clinicIds:[c.id],channel:'Facebook',start:d,end:d,budgetCents:10000,owner:'u1',status:'Ativa',revision:0,history:[]});localStorage.setItem(k,JSON.stringify(s));return c.id}"""
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for w,h in [(1280,800),(390,844)]:
   scope={'width':w};c=b.new_context(viewport={'width':w,'height':h});p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept('SYN mudar imagem'))
   p.goto(URL);p.wait_for_function('window.MarketingMetaV4&&window.MarketingUIV4&&window.GSMeta');cid=p.evaluate(SEED,K);p.reload();p.wait_for_function('window.MarketingUIV4');p.wait_for_timeout(300)
   p.evaluate('App.showView("marketing");MarketingUIV4.selectTab("dashboard")');p.wait_for_selector('.mk-summary')
   check('resumo no topo com por aprovar',p.locator('.mk-summary [data-mk-goto=approvals] b').text_content()=='2')
   check('quatro indicadores à vista e restantes recolhidos',p.locator('.marketing-kpis>.card').count()==4 and p.locator('details.mk-more').count()==1)
   p.locator('.mk-summary [data-mk-goto=approvals]').click();p.wait_for_selector('.mk-appr-list')
   check('texto da publicação mostrado sem executar HTML',p.locator('.mk-appr-body').first.text_content().startswith('Texto <b>SYN</b>'))
   p.locator('[data-gs-cl-key="mk-post-syn-p1"] [data-gs-cl-open]').click();p.wait_for_timeout(150)
   p.locator('[data-mk-approve="post:syn-p1"]').click();p.wait_for_timeout(300)
   check('aprovar em 1 clique',state(p,"s.marketing.posts.find(x=>x.id==='syn-p1').status")=='Aprovado')
   p.locator('[data-gs-cl-key="mk-campaign-syn-c1"] [data-gs-cl-open]').click();p.wait_for_timeout(150)
   p.locator('[data-mk-changes="campaign:syn-c1"]').click();p.wait_for_timeout(300)
   check('pedir alteração guarda a nota e volta a rascunho',state(p,"(c=>[c.status,c.reviewNote])(s.marketing.campaigns.find(x=>x.id==='syn-c1'))")==['Rascunho','SYN mudar imagem'])
   p.evaluate('MarketingUIV4.selectTab("integrations")');p.wait_for_selector('[data-meta-panel]')
   p.locator(f'[data-meta-edit="{cid}"]').click();row=p.locator('[data-meta-row]');row.locator('[data-meta-f=pageName]').fill('SYN Página');row.locator('[data-meta-f=pageId]').fill('1234567890');row.locator('[data-meta-f=adAccountId]').fill('act_555');row.locator('[data-meta-save]').click();p.wait_for_timeout(300)
   check('página e conta de anúncios por clínica',state(p,f"s.metaSettings.pages['{cid}'].adAccountId")=='555')
   p.locator('[data-meta-sub=camps] summary').click();p.locator('[data-meta-camp="syn-c2"]').fill('777');p.locator('[data-meta-camp="syn-c2"]').dispatch_event('change')
   # Espera que a ligação da campanha fique gravada antes de simular o contacto (no CI um tempo fixo não chegava).
   p.wait_for_function("k=>(JSON.parse(localStorage.getItem(k)).marketing.campaigns.find(c=>c.id==='syn-c2')||{}).metaCampaignId==='777'",arg=K,timeout=10000)
   p.locator('[data-meta-sub=demo] summary').click();p.locator('[data-meta-demo=lead]').click()
   p.wait_for_function("k=>(JSON.parse(localStorage.getItem(k)).requests||[]).some(r=>r.meta&&r.meta.leadgenId)",arg=K,timeout=10000)
   check('contacto de anúncio → pedido Por marcar com campanha',state(p,"(r=>r&&[r.stage,r.source,r.marketing.campaignId])(s.requests.find(r=>r.meta&&r.meta.leadgenId))")==['Novo pedido','Facebook','syn-c2'])
   p.locator('[data-meta-demo=message]').click();p.wait_for_timeout(300)
   if p.locator('[data-meta-sub=publish]').get_attribute('open') is None:p.locator('[data-meta-sub=publish] summary').click()
   p.locator('[data-meta-publish="syn-p1"]').click();p.wait_for_timeout(300)
   check('publicar aprovada fica na fila sem sair',state(p,"s.metaPublishQueue[0].status")=='Aguarda ligação à Meta')
   p.evaluate('App.showView("callcenter")');p.wait_for_selector('[data-meta-inbox]');p.locator('[data-meta-thread]').first.click();p.locator('form[data-meta-reply] textarea').fill('SYN resposta');p.locator('form[data-meta-reply] [type=submit]').click();p.wait_for_timeout(300)
   check('Call Center responde à mensagem (guardada até ligar)',state(p,"s.metaInbox.filter(m=>m.direction==='out').length")==1 and 'Por enviar' in state(p,"s.metaInbox.find(m=>m.direction==='out').status"))
   p.evaluate('App.showView("wait")');p.wait_for_timeout(300);p.evaluate('App.openRequestForm?App.openRequestForm():null');
   check('sem deslocação horizontal',not p.evaluate('document.documentElement.scrollWidth>innerWidth'))
   become(p,'test_med');p.wait_for_timeout(300);p.evaluate('App.showView("callcenter")');p.wait_for_timeout(300)
   check('médico não vê mensagens',p.locator('[data-meta-inbox]').count()==0)
   check('sem erros na página',not errs)
   c.close()
 finally:
  (OUT/'marketing-meta-browser.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));b.close()
