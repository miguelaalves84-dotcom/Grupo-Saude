"""Painel do CEO: uma página com todas as clínicas — abertura/fecho (com hora), números do dia (realizados, faltas,
desmarcações, lista de espera, suspensos), caixas em falta nos últimos 7 dias e documentos por classificar.
Só o CEO vê o menu e a linha no Hoje; outro perfil não consegue abrir."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';results=[]
VIDEO=os.environ.get('GS_TEST_VIDEO')
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
SEED="""()=>{const K='%s',s=JSON.parse(localStorage.getItem(K));s.authMode='real';s.currentUser='u1';delete s.ceoViewingAs;
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}),today=fmt.format(new Date()),y=new Date(Date.now()-2*864e5),prev=fmt.format(y);
 const cl=(s.clinics||[]).filter(c=>c.active!==false&&c.id!=='administracao');const [a,b,c]=cl;s.days||={};
 const prof=(id,cat)=>({rowId:id+':'+cat,employeeId:id,name:'P '+id,category:cat,selected:true});
 for(const k of Object.keys(s.days))if(k.startsWith(today+'_')||k.startsWith(prev+'_'))delete s.days[k];
 s.days[today+'_'+a.id]={date:today,clinic:a.id,closed:true,closedAt:today+'T18:40:00Z',cash:{total:100},open:{saved:true,at:today+'T08:05:00Z',professionals:[prof('e1','consultations'),prof('e2','treatments')]},close:{saved:true,professionals:[{rowId:'e1:consultations',done:9,missed:2,cancelled:1},{rowId:'e2:treatments',done:14,missed:1,cancelled:0}]},indicators:{waitClicloud:{current:12},suspended:{current:3}}};
 s.days[today+'_'+b.id]={date:today,clinic:b.id,closed:false,open:{saved:true,at:today+'T08:30:00Z',professionals:[prof('e3','techniques')]},close:{saved:false,professionals:[]},periods:[{entries:[{rowId:'e3:techniques',done:4,missed:1,cancelled:2}]}],indicators:{waitClicloud:{current:5},suspended:{current:1}}};
 s.days[prev+'_'+a.id]={date:prev,clinic:a.id,closed:true,open:{saved:true,professionals:[]},close:{saved:true,professionals:[]}};
 s.cash=(Array.isArray(s.cash)?s.cash:[]).filter(r=>!(r.date===prev&&String(r.clinicId??r.clinic)===String(a.id)));
 localStorage.setItem(K,JSON.stringify(s));return {a:a.name||a.id,b:b.name||b.id,c:c?(c.name||c.id):null,today,prev}}"""%K
with sync_playwright() as pw:
 br=pw.chromium.launch(args=['--no-sandbox'])
 try:
  opts={'viewport':{'width':1280,'height':860}}
  if VIDEO:opts.update(record_video_dir=VIDEO,record_video_size={'width':1280,'height':860})
  ctx=br.new_context(**opts);p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]))
  p.route('**/api/v4-extensions?resource=findoc-queue*',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps({'items':[{'id':'findoc-mail-1','queue':True,'name':'x.pdf'},{'id':'findoc-mail-2','queue':True,'name':'y.pdf'},{'id':'findoc-mail-3','queue':True,'name':'z.pdf'}]})))
  p.goto(URL);p.wait_for_load_state('networkidle');p.wait_for_timeout(800)
  p.wait_for_function('window.CeoPanelV4&&window.RoleAccessAdminV4&&window.GSOperationCore');p.wait_for_timeout(300)
  info=p.evaluate(SEED);p.evaluate("App.renderAll?.();App.showView('today')");p.wait_for_timeout(600)
  check('CEO: menu «Painel do CEO» na Gestão',p.evaluate("(()=>{const b=document.getElementById('shortcut_ceoPanel');return !!b&&!b.hidden&&b.closest('[data-nav-group]')?.dataset.navGroup==='Gestão'})()"))
  check('CEO: linha «Painel do CEO» no Hoje',p.locator('[data-today-ceo]').count()==1)
  p.wait_for_timeout(800)
  p.locator('[data-today-ceo]').first.click();p.wait_for_timeout(900);d=p.locator('#ceoPanel')
  check('abre o painel',d.is_visible() and 'Painel do CEO' in d.inner_text())
  t=d.inner_text()
  check('clínica fechada mostra «Fechada» com hora; aberta mostra «Aberta» com hora; a outra «Por abrir»','Fechada · ' in t and 'Aberta · ' in t and (info['c'] is None or 'Por abrir' in t))
  rowA=d.locator('tbody tr',has_text=info['a']).first.inner_text();rowB=d.locator('tbody tr',has_text=info['b']).first.inner_text()
  check('números do fecho gravado (consultas 9/2, tratamentos 14/1, desmarcações 1, espera 12, suspensos 3)','9 / 2' in rowA and '14 / 1' in rowA and '12' in rowA and '3' in rowA)
  check('clínica ainda aberta usa as atualizações do dia (técnicas 4/1, desmarcações 2)','4 / 1' in rowB and '2' in rowB)
  check('caixa: entregue na fechada, em falta na aberta','Entregue' in rowA and 'Em falta' in rowB)
  check('total do dia: 27 realizados (9+14+4)',p.evaluate("(()=>{const m=CeoPanelV4.model(JSON.parse(localStorage.getItem('%s')),'%s');return m.tot.consultations.done+m.tot.treatments.done+m.tot.techniques.done})()"%(K,info['today']))==27)
  miss=d.locator('h3:has-text(\"Folhas de caixa em falta\") + ul').inner_text()
  check('caixas em falta nos últimos 7 dias inclui o dia anterior sem caixa',info['prev'].split('-')[2] in miss and info['a'] in miss)
  check('documentos por classificar: 3 (do servidor)','3 documentos chegaram' in d.inner_text())
  p.wait_for_timeout(1200)
  p.locator('#ceoPanel input[data-cp=day]').fill(info['prev']);p.locator('#ceoPanel input[data-cp=day]').dispatch_event('change');p.wait_for_timeout(500)
  check('mudar o dia mostra esse dia',info['prev'].split('-')[2]+'/' in d.locator('h3').first.inner_text())
  p.wait_for_timeout(800)
  d.locator('[data-cp-op]').first.click();p.wait_for_timeout(700)
  check('«Ver» leva à Operação dessa clínica',not d.is_visible() and p.evaluate("document.querySelector('[data-view=operation].active,#operation:not([hidden])')!==null||location.hash.includes('operation')||document.getElementById('opClinic')!==null"))
  # outro perfil
  other=p.evaluate(f"""()=>{{const s=JSON.parse(localStorage.getItem('{K}'));const u=(s.users||[]).find(u=>u.active!==false&&!/^CEO$/i.test(u.role||'')&&String(u.id)!=='u1');if(!u)return null;s.currentUser=u.id;localStorage.setItem('{K}',JSON.stringify(s));return u.role}}""")
  p.evaluate("App.renderAll?.();App.showView('today')");p.wait_for_timeout(600)
  check('outro perfil ('+str(other)+'): sem menu, sem linha no Hoje e não abre',other is not None and p.evaluate("(()=>{const b=document.getElementById('shortcut_ceoPanel');return(!b||b.hidden)&&!document.querySelector('[data-today-ceo]')})()") and (p.evaluate("CeoPanelV4.open().then(()=>!document.getElementById('ceoPanel')?.open)")))
  check('sem erros na página',not errs)
 finally:
  ctx.close();br.close()
print(json.dumps({'passed':len(results),'scope':'Painel do CEO'}))
