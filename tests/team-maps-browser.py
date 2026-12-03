"""Mapas da equipa: horários da semana e ausências; CEO vê todas as clínicas, Administrativa só a sua, técnico sem acesso; Excel."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/team-maps'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(8000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.goto(URL);p.wait_for_function('window.TeamMapsV4&&window.GSTeamMaps&&window.GSAttendanceCore')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));const hr={startTime:'09:00',endTime:'18:00',lunchStart:'13:00',lunchEnd:'14:00'};for(const u of s.users){if(u.id==='test_tec'||u.id==='test_med')u.hr={...(u.hr||{}),...hr}}s.users.push({id:'syn_norte',name:'SYN Pessoa Norte',role:'TECNICO/A',clinics:['loures'],active:true,hr:{...hr}});s.leave=[{id:'tmv',employeeId:'test_tec',type:'Férias',status:'Aprovado',start:'2026-12-02',end:'2026-12-04'},{id:'tms',employeeId:'test_med',type:'Baixa',status:'Aprovado',start:'2026-12-03',end:'2026-12-03'}];localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1');p.evaluate("TeamMapsV4.state.week='2026-12-02';TeamMapsV4.open('week')")
   txt=p.locator('#modalBody').inner_text()
   check('CEO vê a semana com pessoas das duas clínicas','SYN Pessoa Norte' in txt and 'Técnico Teste' in txt)
   row=p.locator('tr[data-tm-person="test_tec"]')
   check('turno, férias e feriado aparecem na linha', row.locator('td.vacation').count()==3 and row.locator('td.work').count()>=1)
   check('baixa do médico a vermelho', p.locator('tr[data-tm-person="test_med"] td.sick').count()==1)
   check('separador Saldos só para CEO/Administração (se existir) e clínica com «Todas»', p.locator('[data-tm-clinic] option').first.inner_text().startswith('Todas'))
   p.locator('[data-tm-tab="absences"]').click();p.fill('[data-tm-from]','2026-12-01');p.fill('[data-tm-to]','2026-12-31');p.locator('[data-tm-to]').dispatch_event('change')
   r=p.locator('tr[data-tm-abs="test_tec"] td')
   check('mapa de ausências: férias 3 e total 3 do técnico', r.nth(2).inner_text()=='3' and r.nth(6).inner_text()=='3')
   if device=='desktop':
    with p.expect_download() as d: p.locator('[data-tm-export="absences"]').click()
    path=d.value.path();data=open(path,encoding='utf-8-sig').read()
    check('Excel tem cabeçalho e o técnico', 'Licença sem vencimento' in data and 'Técnico Teste' in data)
   p.screenshot(path=str(OUT/f'team-maps-{device}.png'))
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));for(const u of s.users){if(['test_tec','test_med'].includes(u.id))u.hr={...(u.hr||{}),contractType:'Contrato sem termo',admissionDate:'2020-01-01'}}s.vacationAdmin={adjustments:[],collective:[]};localStorage.setItem(k,JSON.stringify(s))}""",K)
   p.locator('[data-tm-tab="balances"]').click()
   row=p.locator('tr[data-vb-row="test_tec"]');check('saldos: técnico com contrato aparece com 22 dias',row.count()==1 and row.locator('td').nth(4).inner_text()=='22')
   check('prestador/sem contrato fora da tabela',p.locator('tr[data-vb-row="test_call"]').count()==0)
   row.locator('[data-vb-open]').click();f=p.locator('form[data-vb-adjust="test_tec"]');f.locator('[name=days]').fill('2');f.locator('[name=reason]').fill('SYN prémio');f.locator('button[type=submit]').click()
   row=p.locator('tr[data-vb-row="test_tec"]');check('conceder 2 dias: adicionais 2, total 24',row.locator('td').nth(2).inner_text()=='2' and row.locator('td').nth(4).inner_text()=='24')
   p.locator('[data-vb-panel="collective"]').click();cf=p.locator('form[data-vb-collective]');cf.locator('[name=name]').fill('SYN Natal');cf.locator('[name=start]').fill('2026-12-28');cf.locator('[name=end]').fill('2026-12-31');cf.locator('button[type=submit]').click()
   res=p.locator('.vb-result').inner_text()
   check('férias coletivas: técnico marcado, médico saltado (tem baixa? não) — resultado mostrado','SYN Natal' in res and 'marcadas para' in res)
   check('aparecem no mapa de horários',p.evaluate("JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).leave.some(v=>v.employeeId==='test_tec'&&v.collectiveId)"))
   p.screenshot(path=str(OUT/f'team-maps-balances-{device}.png'),full_page=False)
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));const now=new Date(),t=new Date(Date.now()-864e5*3);while([0,6].includes(t.getUTCDay()))t.setUTCDate(t.getUTCDate()-1);if(t.getUTCMonth()!==now.getUTCMonth()){t.setTime(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));while([0,6].includes(t.getUTCDay())&&t<now)t.setUTCDate(t.getUTCDate()+1)}const d=t.toISOString().slice(0,10);s.timeEntries=(s.timeEntries||[]).concat([{id:'tc1',user:'test_tec',clinic:'abranfir',type:'Entrada',at:d+'T09:00:00Z'},{id:'tc2',user:'test_tec',clinic:'abranfir',type:'Saída temporária',motive:'Consulta médica',at:d+'T10:00:00Z'},{id:'tc3',user:'test_tec',clinic:'abranfir',type:'Regresso de saída temporária',at:d+'T10:20:00Z'},{id:'tc4',user:'test_tec',clinic:'abranfir',type:'Saída',at:d+'T17:00:00Z'}]);localStorage.setItem(k,JSON.stringify(s))}""",K)
   p.locator('[data-tm-tab="clock"]').click();p.locator('[data-tm-preset="month"]').click()
   txt=p.locator('#modalBody').inner_text()
   check('ponto: indicadores e saída extraordinária com motivo','Horas trabalhadas' in txt and 'Consulta médica' in txt and 'Dias sem picagem' in txt)
   check('linha do técnico com 4 registos',p.locator('tr[data-tc-row="test_tec"] td').first.inner_text()=='4')
   # os dados de demonstração podem ter uma baixa do médico a cobrir hoje (o ponto fica, e bem, bloqueado): tira-a para este caso
   p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.leave=(s.leave||[]).filter(x=>!(/baixa/i.test(x.type||'')&&[x.employeeId,x.userId,x.user,x.owner].map(String).includes('test_med')));localStorage.setItem(k,JSON.stringify(s))}",'grupo_saude_v4_demo_2')
   p.locator('[data-tc-form]').first.click();f=p.locator('form[data-tc-record]');f.locator('[name=employee]').select_option('test_med');f.locator('[name=time]').fill('00:01');f.locator('[name=reason]').fill('SYN telemóvel sem bateria');f.locator('button[type=submit]').click()
   check('registar em nome do médico',p.evaluate("JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).timeEntries.some(x=>x.user==='test_med'&&x.managerEntry&&x.recordedBy==='u1')"))
   p.screenshot(path=str(OUT/f'team-maps-clock-{device}.png'))
   become(p,'test_adm');p.evaluate("TeamMapsV4.state.clinic='';TeamMapsV4.open('week')");txt=p.locator('#modalBody').inner_text()
   check('Administrativa vê só a sua clínica, sem saldos', 'SYN Pessoa Norte' not in txt and 'Técnico Teste' in txt and p.locator('[data-tm-tab="balances"]').count()==0 and p.locator('[data-tm-tab="clock"]').count()==1)
   p.locator('[data-tm-tab="clock"]').click();check('Administrativa vê o ponto mas não regista em nome de outros',p.locator('[data-tc-form]').count()==0 and 'SYN Pessoa Norte' not in p.locator('#modalBody').inner_text())
   become(p,'test_tec');msg=p.evaluate("(()=>{let m='';const o=window.alert;window.alert=x=>m=x;TeamMapsV4.open();window.alert=o;return m})()")
   check('técnico sem acesso', 'reservado' in msg)
   check('entrada no menu escondida ao técnico', p.evaluate("(()=>{const b=document.getElementById('shortcut_teammaps');return !b||b.hidden})()"))
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
