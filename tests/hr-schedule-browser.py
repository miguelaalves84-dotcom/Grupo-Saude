"""Ficha do colaborador › Horário: mostra o que o ponto usa (dias da semana, sem pausa), grava as mudanças e não inventa horas a quem não tem horário."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/hr-schedule'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={};ID='test_tec'
def check(label,value,detail=''):
 results.append({**scope,'case':label,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,f'{label} {detail}'
DIA=dict(startTime='08:00',endTime='16:00',lunchStart='',lunchEnd='');SEMANA={'0':{'off':True},'6':{'off':True},**{str(d):DIA for d in range(1,6)}}
def hr(p):return p.evaluate('([k,id])=>JSON.parse(localStorage.getItem(k)).employees[id].hr',[K,ID])
def plano(p,d):return p.evaluate('([k,id,d])=>{const s=JSON.parse(localStorage.getItem(k));try{const v=GSAttendanceCore.schedule({},s.employees[id],s.employees[id].clinics?.[0]||"",d);return v.off?"folga":[v.startTime,v.lunchStart,v.lunchEnd,v.endTime].join(" ")}catch(e){return "sem horário"}}',[K,ID,d])
def abrir(b,horario,w=1366,h=1000):
 c=b.new_context(viewport={'width':w,'height':h},has_touch=w<800,is_mobile=w<800,service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN) or r.request.url.startswith(('data:','blob:')) else r.abort());p=c.new_page();p.avisos=[];p.on('dialog',lambda d:(p.avisos.append(d.message),d.accept()));p.goto(URL);p.wait_for_function('window.HRMasterV4&&window.GSAttendanceCore')
 p.evaluate('''([k,id,h])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;s.employees||={};const u=s.users.find(x=>x.id===id);u.email||='syn@example.test';const limpo={...(u.hr||{}),...(s.employees[id]?.hr||{})};for(const c of ['startTime','endTime','lunchStart','lunchEnd','schedule','lunchSchedule','weeklySchedule'])delete limpo[c];u.hr={...limpo,phone:'910000000',...h};s.employees[id]={...(s.employees[id]||{}),...u};localStorage.setItem(k,JSON.stringify(s))}''',[K,ID,horario]);p.reload();p.wait_for_function('window.HRMasterV4&&window.GSAttendanceCore');ficha(p);return c,p
def ficha(p):
 p.evaluate('id=>HRMasterV4.open(id)',ID);p.wait_for_selector('#hrStartTime',state='attached')
 abre(p,'#hrStartTime')
def abre(p,campo):p.locator(campo).evaluate("x=>{const d=x.closest('details');if(d)d.open=true}")
def telefone(p,n):abre(p,'#hrPhone');p.locator('#hrPhone').fill(n)
def guardar(p):p.locator('[data-gs-action="HRMasterV4.save"]').first.click();p.wait_for_timeout(500)
def valor(p,i):return p.locator('#'+i).input_value()
def aviso(p):return ' '.join(p.avisos)+' '+' '.join(p.locator('dialog[open], [role=alertdialog], .gs-field-error, [role=alert]').all_inner_texts())
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  scope={'ecra':'sem pausa'};c,p=abrir(b,{**DIA,'weeklySchedule':SEMANA})
  check('horário igual ao que o ponto usa',[valor(p,x) for x in('hrStartTime','hrEndTime','hrLunchStart','hrLunchEnd')]==['08:00','16:00','',''],[valor(p,x) for x in('hrStartTime','hrEndTime','hrLunchStart','hrLunchEnd')])
  check('fim de semana aparece como folga',[valor(p,f'hrDay{d}') for d in(0,1,6)]==['off','base','off'])
  check('sem pausa aparece como horário corrido e esconde o almoço',valor(p,'hrScheduleKind')=='corrido' and not p.locator('#hrLunchStart').is_visible())
  check('total da semana',"40 horas" in p.locator('#hrWeekTotal').inner_text())
  antes=hr(p);telefone(p,'911111111');guardar(p);depois=hr(p)
  check('mudar só o telefone não mexe no horário',depois['phone']=='911111111' and depois['weeklySchedule']==antes['weeklySchedule'] and depois.get('lunchStart')=='')
  ficha(p);p.select_option('#hrScheduleKind','turnos');check('por turnos mostra a pausa',p.locator('#hrLunchStart').is_visible() and p.locator('#hrLunchEnd').is_visible())
  p.locator('#hrEndTime').fill('17:00');p.locator('#hrLunchStart').fill('12:00');p.locator('#hrLunchEnd').fill('13:00');p.select_option('#hrDay3','off');p.select_option('#hrDay5','other');p.locator('#hrDay5Start').fill('09:00');p.locator('#hrDay5End').fill('13:00')
  check('total muda com os dias',"28 horas" in p.locator('#hrWeekTotal').inner_text(),p.locator('#hrWeekTotal').inner_text())
  p.locator('[data-hr-schedule]').screenshot(path=str(OUT/'horario.png'));guardar(p)
  check('o ponto passa a usar o que se escreveu',[plano(p,'2027-01-0'+str(d)) for d in(4,6,8,9)]==['08:00 12:00 13:00 17:00','folga','09:00   13:00','folga'],[plano(p,'2027-01-0'+str(d)) for d in(4,6,8,9)])
  ficha(p);check('ao reabrir mostra o dia diferente',valor(p,'hrDay5')=='other' and valor(p,'hrDay5Start')=='09:00' and valor(p,'hrDay3')=='off')
  p.locator('#hrLunchEnd').fill('');guardar(p);check('avisa quando falta uma hora do almoço','almoço' in aviso(p),aviso(p));check('e não grava',plano(p,'2027-01-04')=='08:00 12:00 13:00 17:00')
  ficha(p);check('com pausa aparece por turnos',valor(p,'hrScheduleKind')=='turnos');p.select_option('#hrScheduleKind','corrido');guardar(p);check('passar a corrido tira a pausa',plano(p,'2027-01-04')=='08:00   17:00',plano(p,'2027-01-04'));c.close()
  scope={'ecra':'sem horário'};c,p=abrir(b,{})
  check('não mostra horas inventadas',valor(p,'hrStartTime')=='' and valor(p,'hrLunchStart')=='')
  check('diz que falta o horário','Sem horário' in p.locator('[data-hr-schedule]').inner_text())
  telefone(p,'922222222');guardar(p)
  check('guardar a ficha não inventa um horário',hr(p)['phone']=='922222222' and plano(p,'2027-01-04')=='sem horário',plano(p,'2027-01-04'));c.close()
  scope={'ecra':'isento'};c,p=abrir(b,{**DIA,'weeklySchedule':SEMANA});p.select_option('#hrScheduleKind','isento')
  check('isento esconde as horas e os dias',not p.locator('#hrStartTime').is_visible() and not p.locator('#hrDay1').is_visible())
  check('explica o que é','a qualquer hora' in p.locator('[data-hr-schedule]').inner_text() and 'Isento de horário' in p.locator('#hrWeekTotal').inner_text());p.locator('[data-hr-schedule]').screenshot(path=str(OUT/'isento.png'));guardar(p)
  check('grava isento e tira as horas antigas',hr(p).get('scheduleExempt') is True and not hr(p).get('startTime') and not hr(p).get('weeklySchedule') and plano(p,'2027-01-04')=='sem horário')
  ficha(p);check('ao reabrir continua isento',valor(p,'hrScheduleKind')=='isento');telefone(p,'933333333');guardar(p);check('mudar o telefone não tira a isenção',hr(p)['phone']=='933333333' and hr(p).get('scheduleExempt') is True)
  estado=lambda:p.evaluate("([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.timeEntries=(s.timeEntries||[]).filter(x=>String(x.user||x.userId)!==id);localStorage.setItem(k,JSON.stringify(s));App.showView('clock');AttendanceV4.render();const c=[...document.querySelectorAll('#clockContent .card .row')].find(x=>x.textContent.includes(s.users.find(u=>u.id===id).name));return c?.querySelector('.pill')?.textContent}",[K,ID])
  check('no livro de ponto aparece como isento e não «Sem entrada»',estado()=='Isento de horário',estado())
  p.evaluate("()=>document.querySelector('dialog[open]')?.close()");ficha(p);p.select_option('#hrScheduleKind','corrido');p.locator('#hrStartTime').fill('09:00');p.locator('#hrEndTime').fill('13:00');guardar(p)
  check('voltar a ter horário tira a isenção',not hr(p).get('scheduleExempt') and plano(p,'2027-01-04')=='09:00   13:00',plano(p,'2027-01-04'));c.close()
  scope={'ecra':'telemóvel'};c,p=abrir(b,{**DIA,'weeklySchedule':SEMANA},390,844);p.select_option('#hrDay2','other')
  check('sem largura a mais',p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'));check('campos do dia visíveis',p.locator('#hrDay2Start').is_visible() and not p.locator('#hrDay4Start').is_visible());p.locator('[data-hr-schedule]').screenshot(path=str(OUT/'horario-telemovel.png'));c.close()
 finally:
  (OUT/'hr-schedule-results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False));b.close()
print('hr-schedule-browser: OK',len(results))
