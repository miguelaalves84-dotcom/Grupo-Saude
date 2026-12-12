"""Funções que viviam em ficheiros de «remendo» e continuam a funcionar depois de arrumadas:
1) catálogo de documentos dos contratos (criar, inativar, juntar à checklist, auditoria);
2) reverter uma decisão de ponto a partir da Auditoria (volta a Pendente e tira a marcação aprovada);
3) ponto: dois cliques no mesmo pedido só registam uma marcação;
4) gravar a ficha de um colaborador atualiza a sua área pessoal;
5) dados de demonstração: funções/especialidades e clínicas fictícias antigas corrigidas."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';results=[]
VIDEO=os.environ.get('GS_TEST_VIDEO')
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
S=lambda p:p.evaluate(f"JSON.parse(localStorage.getItem('{K}'))")
with sync_playwright() as pw:
 br=pw.chromium.launch(args=['--no-sandbox'])
 try:
  opts={'viewport':{'width':1280,'height':860}}
  if VIDEO:opts.update(record_video_dir=VIDEO,record_video_size={'width':1280,'height':860})
  ctx=br.new_context(**opts);p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]));p.on('dialog',lambda d:d.accept())
  p.goto(URL);p.wait_for_load_state('networkidle');p.wait_for_timeout(800)
  p.wait_for_function('window.App&&window.GSAttendanceCore&&window.HRReservedAccessLinkV4&&window.GSDemoCatalogFix&&window.AuditDetailV4&&window.ContractTypesV4');p.wait_for_timeout(400)
  p.evaluate(f"()=>{{const s=JSON.parse(localStorage.getItem('{K}'));s.currentUser='u1';delete s.ceoViewingAs;localStorage.setItem('{K}',JSON.stringify(s))}}")
  # 1) catálogo de documentos dos contratos (botão «Tipos de contrato» do RH → ecrã de contratos + catálogo mestre)
  p.evaluate("App.manageContracts()");p.wait_for_timeout(500);m=p.locator('#modal')
  check('contratos: o botão do RH abre «Tipos de contrato» com atalho para o catálogo',m.is_visible() and p.locator('#modalTitle').inner_text()=='Tipos de contrato' and m.locator('[data-ct-catalog]').count()==1)
  p.wait_for_timeout(600);m.locator('[data-ct-catalog]').click();p.wait_for_timeout(400)
  check('contratos: o catálogo de documentos abre e lista os documentos',p.locator('#modalTitle').inner_text()=='Catálogo Mestre de Documentos' and 'Cédula profissional' in m.inner_text())
  p.wait_for_timeout(600);m.locator('[data-catalog-new]').click();p.wait_for_timeout(300);f=m.locator('#documentCatalogForm')
  f.locator('[name=name]').fill('SYN Certificado de vacinação');f.locator('[name=dateRule]').select_option('validade');f.locator('button[type=submit]').click();p.wait_for_timeout(400)
  s=S(p);doc=next((d for d in s['masterDocuments'] if d['name']=='SYN Certificado de vacinação'),None)
  check('contratos: criar documento no catálogo (com regra de datas)',doc and doc['dateRule']=='validade' and doc['active'] and 'SYN Certificado de vacinação' in m.inner_text())
  p.wait_for_timeout(600);m.locator('[data-catalog-contracts]').click();p.wait_for_timeout(400)
  ct=S(p)['contractTypes'][0]['id'];box=m.locator(f'[data-contract="{ct}"]');box.locator('summary').click();p.wait_for_timeout(200)
  box.locator('select').filter(has=p.locator('option',has_text='SYN Certificado de vacinação')).select_option(doc['id']);p.wait_for_timeout(500)
  items=next(c for c in S(p)['contractTypes'] if c['id']==ct)['items']
  check('contratos: juntar documento à checklist do contrato',any(i.get('masterDocumentId')==doc['id'] and i.get('active')!=False and i.get('required') for i in items))
  p.wait_for_timeout(600);p.evaluate("DocumentCatalogV4.open()");p.wait_for_timeout(300)
  m.locator('article',has_text='SYN Certificado de vacinação').locator('[data-catalog-edit]').click();p.wait_for_timeout(300)
  m.locator('#documentCatalogForm [name=active]').uncheck();m.locator('#documentCatalogForm button[type=submit]').click();p.wait_for_timeout(400)
  check('contratos: inativar documento do catálogo',not next(d for d in S(p)['masterDocuments'] if d['id']==doc['id'])['active'] and 'Inativo' in m.locator('article',has_text='SYN Certificado de vacinação').inner_text())
  p.wait_for_timeout(800);p.evaluate("document.getElementById('modal').close()")
  # 2) reverter decisão de ponto a partir da Auditoria (linha exata, pelo núcleo do ponto)
  SEED2="""()=>{const K='%s';let s=JSON.parse(localStorage.getItem(K));s.currentUser='u1';const C=GSAttendanceCore,A=AttendanceBookV4.actor(s),d=new Date(Date.now()-3*864e5).toISOString().slice(0,10),emp='test_tec';
   s.leave=(s.leave||[]).filter(x=>!String(x.employeeId||x.userId||x.user||'').includes(emp));s.timeEntries=(s.timeEntries||[]).filter(x=>!(String(x.user)===emp&&String(x.at).startsWith(d)));
   const mk=(rid,type,time,why)=>{s.timeOccurrences.push({id:rid,user:emp,clinic:'abranfir',type:'Regularização de ponto',proposedType:type,proposedAt:new Date(d+'T'+time+':00Z').toISOString(),requestedAt:new Date().toISOString(),at:new Date().toISOString(),reason:why,status:'Pendente',revision:0,history:[]})};
   s.timeOccurrences=(s.timeOccurrences||[]).filter(x=>!String(x.id).startsWith('occ-syn'));mk('occ-syn-1','Entrada','08:00','SYN primeira');mk('occ-syn-2','Saída','17:00','SYN segunda');
   for(const id of ['occ-syn-1','occ-syn-2'])s=C.command(s,A,'decide',{id,revision:0,status:'Aprovada',reason:'SYN ok',approvedExtraMinutes:0,confirmed:true,requestId:'syn-dec-'+id}).state;
   s.audit=[{id:'log-legacy-1',at:new Date().toISOString(),by:'u1',module:'Ponto',action:'SYN Ocorrência aprovada antiga',detail:'Regularização de ponto; Aprovada'}].concat(s.audit||[]);
   localStorage.setItem(K,JSON.stringify(s));return d}"""%K
  syn_day=p.evaluate(SEED2)
  p.reload();p.wait_for_function('window.App&&window.GSAttendanceCore');p.wait_for_timeout(700);p.evaluate("App.showView('audit')");p.wait_for_timeout(600)
  check('auditoria: decisões do Livro de ponto aparecem com nome legível',p.locator('#auditContent .audit-line',has_text='Decisão de ocorrência').count()>=2)
  p.locator('#auditContent .audit-line[data-audit-id="occ-syn-2:1"]').click();p.wait_for_timeout(500)
  check('auditoria: clicar numa linha abre ESSE registo (2.ª decisão → «SYN segunda»), com Reverter',m.is_visible() and 'SYN segunda' in m.inner_text() and 'SYN primeira' not in m.inner_text() and m.locator('[data-audit-revert]').count()==1)
  p.wait_for_timeout(800)
  m.locator('[data-audit-revert]').click();p.wait_for_timeout(300)
  check('reverter sem motivo é recusado',next(x for x in S(p)['timeOccurrences'] if x['id']=='occ-syn-2')['status']=='Aprovada')
  m.locator('#auditRevertReason').fill('SYN hora errada');m.locator('[data-audit-revert]').click();p.wait_for_timeout(700)
  s=S(p);o2=next(x for x in s['timeOccurrences'] if x['id']=='occ-syn-2');o1=next(x for x in s['timeOccurrences'] if x['id']=='occ-syn-1')
  check('ponto: reverter volta a Pendente, guarda a decisão anterior e tira só a marcação dessa ocorrência',o2['status']=='Pendente' and o2['decisionHistory'][-1]['status']=='Aprovada' and o2['decisionHistory'][-1]['reason']=='SYN hora errada' and not any(e['id']=='occ-syn-2:approved' for e in s['timeEntries']) and o1['status']=='Aprovada' and any(e['id']=='occ-syn-1:approved' for e in s['timeEntries']))
  check('auditoria: a reversão fica registada como «Decisão revertida»',any(a.get('action')=='revert' and a.get('entityId')=='occ-syn-2' for a in s['audit']))
  p.wait_for_timeout(600);p.evaluate("App.showView('audit')");p.wait_for_timeout(400)
  check('auditoria: linha «Decisão revertida» visível',p.locator('#auditContent .audit-line',has_text='Decisão revertida').count()>=1)
  p.locator('#auditContent .audit-line[data-audit-id="log-legacy-1"]').click();p.wait_for_timeout(400)
  check('registo antigo sem ligação segura: mostra o detalhe mas não deixa reverter',m.is_visible() and 'SYN Ocorrência aprovada antiga' in m.inner_text() and m.locator('[data-audit-revert]').count()==0)
  p.evaluate("document.getElementById('modal').open&&document.getElementById('modal').close()")
  r=p.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('%s'));const A=AttendanceBookV4.actor(s);const o=s.timeOccurrences.find(x=>x.id==='occ-syn-1');const out={};try{GSAttendanceCore.command(s,A,'revert',{id:'occ-syn-1',revision:o.revision-1,reason:'x',confirmed:true,requestId:'syn-rev-old'})}catch(e){out.stale=e.message}s.timeEntries.push({id:'syn-later',user:'test_tec',clinic:'abranfir',type:'Saída para almoço',at:s.timeEntries.find(x=>x.id==='occ-syn-1:approved').at.replace('08:00','12:00')});try{GSAttendanceCore.command(s,A,'revert',{id:'occ-syn-1',revision:o.revision,reason:'x',confirmed:true,requestId:'syn-rev-later'})}catch(e){out.later=e.message}const t=JSON.parse(localStorage.getItem('%s'));t.currentUser='test_tec';try{GSAttendanceCore.command(t,AttendanceBookV4.actor(t),'revert',{id:'occ-syn-1',revision:o.revision,reason:'x',confirmed:true,requestId:'syn-rev-tec'})}catch(e){out.denied=e.message}return out}"""%(K,K))
  check('reverter recusa: versão antiga, marcações posteriores no mesmo dia e quem não é CEO/Administração',('alterada' in (r.get('stale') or '')) and ('depois' in (r.get('later') or '')) and bool(r.get('denied')))
  # 3) ponto: o mesmo pedido duas vezes só regista uma marcação
  n=p.evaluate("""()=>{let s=JSON.parse(localStorage.getItem('%s'));const a=GSAttendanceCore.actor?GSAttendanceCore.actor(s,'u1'):null;const emp='test_tec',day=GSAttendanceCore.day(),b={employeeId:emp,clinicId:'abranfir',type:'Entrada',date:day,time:'00:00',reason:'SYN duplo clique',confirmed:true,requestId:'syn-double-click-1'};s.leave=(s.leave||[]).filter(x=>!String(x.employeeId||x.userId||x.user||'').includes(emp));const actor=AttendanceBookV4.actor(s);const r1=GSAttendanceCore.command(s,actor,'manager-entry',b);let again='';try{GSAttendanceCore.command(r1.state,actor,'manager-entry',b)}catch(e){again=e.message}return{n:r1.state.timeEntries.filter(x=>x.requestId==='syn-double-click-1').length,again}}"""%K)
  check('ponto: dois cliques no mesmo pedido = uma só marcação (o segundo é recusado: «Operação repetida»)',n['n']==1 and 'repetida' in n['again'])
  # 4) gravar a ficha atualiza a área pessoal
  p.evaluate(f"""()=>{{const s=JSON.parse(localStorage.getItem('{K}'));s.employees.test_tec.name='SYN Técnico Renomeado';s.employees.test_tec.hr={{...(s.employees.test_tec.hr||{{}}),nif:'999999990'}};localStorage.setItem('{K}',JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:employee-saved'))}}""");p.wait_for_timeout(300)
  u=next(x for x in S(p)['users'] if x['id']=='test_tec')
  check('RH: gravar a ficha atualiza a área pessoal (nome e dados de RH)',u['name']=='SYN Técnico Renomeado' and u['employeeId']=='test_tec' and u['hr'].get('nif')=='999999990')
  p.evaluate(f"""()=>{{const s=JSON.parse(localStorage.getItem('{K}'));s.employees.syn_new={{name:'SYN Nova Pessoa',role:'BASICO'}};localStorage.setItem('{K}',JSON.stringify(s))}}""");p.evaluate("HRReservedAccessLinkV4.sync()")
  check('RH: colaborador novo passa a ter área pessoal',any(x['id']=='syn_new' and x['name']=='SYN Nova Pessoa' for x in S(p)['users']))
  # 5) correção dos dados de demonstração
  r=p.evaluate("""()=>{const s={jobRoles:[{id:'jr1',name:'Psicólogo/a',active:true}],candidates:[{id:'c',name:'SYN',role:'jr1'}],masterSpecialties:[{id:'sp1',name:'Psicologia',active:true}],clinicSpecialties:{abranfir:['sp1']},users:[{id:'x',specialtyIds:['sp1']}],employees:{},clinics:[{id:'abranfir'},{id:'loures'},{id:'lagoa'}],requests:[{clinic:'c1',specialty:'Psicologia'}],days:{'2026-10-01_c2':{clinic:'c2'}}};const changes=GSDemoCatalogFix.fix(s);GSDemoCatalogFix.pilot(s);return{s,changes}}""")
  s=r['s']
  check('demonstração: «Psicólogo/a» inativa, funções do grupo acrescentadas, candidatura passa a Fisioterapeuta',not s['jobRoles'][0]['active'] and any(x['name']=='Fisioterapeuta' for x in s['jobRoles']) and next(x for x in s['jobRoles'] if x['name']=='Fisioterapeuta')['id']==s['candidates'][0]['role'])
  check('demonstração: Psicologia inativa e trocada por Fisiatria (clínicas, pessoas, pedidos)',not s['masterSpecialties'][0]['active'] and s['requests'][0]['specialty']=='Fisiatria' and s['users'][0]['specialtyIds']!=['sp1'] and 'sp1' not in s['clinicSpecialties']['abranfir'])
  check('demonstração: clínicas fictícias antigas c1/c2 passam para Abranfir/Loures; Portimão piloto',s['requests'][0]['clinic']=='abranfir' and '2026-10-01_loures' in s['days'] and any(c['id']=='portimao' and c.get('pilot') for c in s['clinics']))
  check('sem erros na página',not errs)
 finally:
  ctx.close();br.close()
print(json.dumps({'passed':len(results),'scope':'Funções antes em ficheiros de remendo'}))
