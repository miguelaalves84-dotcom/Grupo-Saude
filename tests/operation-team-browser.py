"""Operação diária: «Mudar equipa» durante o dia (juntar quem chegou com os números da abertura, retirar quem saiu com
motivo e hora, números guardados para o fecho) e vagas dos técnicos só na Abertura e no Fecho (quadro no fecho)."""
import os,json,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
SRC=open(os.path.join(os.path.dirname(__file__),'opening-composition-browser.py')).read().split('with sync_playwright()')[0]
exec(SRC)  # ajudantes e dados sintéticos do teste de composição da abertura (setup, team, numbers, save, day, phase)
OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/operation-team'));OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('phone',390,844)]:
   scope={'device':device}
   ctx=b.new_context(viewport={'width':w,'height':h},has_touch=device!='desktop',is_mobile=device!='desktop',service_workers='block');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   page=ctx.new_page();page.clock.install(time=datetime.datetime.combine(datetime.date.today(),datetime.time(9,0),tzinfo=datetime.timezone.utc));page.set_default_timeout(10000);page.on('dialog',lambda d:d.accept());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   setup(page,'test_adm','light')
   page.evaluate('()=>{const k="grupo_saude_v4_demo_2",s=JSON.parse(localStorage.getItem(k));s.opDate="2026-10-21";s.opPhase="open";localStorage.setItem(k,JSON.stringify(s));App.renderAll();App.showView("operation")}')
   team(page,['test_med'],[]);numbers(page);save(page);page.wait_for_timeout(500)
   check(device+': opening saved with the doctor only',day(page).get('open',{}).get('saved'))
   phase(page,'live');page.wait_for_timeout(400)
   check(device+': «Mudar equipa» available to whoever can open the clinic',page.locator('#opTeamChange').count()==1)
   page.locator('#opTeamChange').click();expect=page.locator('#modal[open]');check(device+': team modal opens',expect.count()==1)
   page.select_option('#tcPerson','test_tec');page.wait_for_timeout(150)
   check(device+': technician asked the same as in the opening',all(page.locator(s).count()==1 for s in ['#tc_capacity','#tc_freeToday','#tc_slotsTomorrow']))
   page.fill('#tc_capacity','12');page.fill('#tc_freeToday','5');page.fill('#tc_slotsTomorrow','3');page.locator('#tcJoin').click();page.wait_for_timeout(400)
   t=next(p for p in day(page)['open']['professionals'] if p['rowId']=='test_tec:treatments')
   check(device+': technician joined with fixed opening numbers',t['selected'] is not False and t['capacity']==12 and t['currentBooked']==7 and t['openingBooked']==7 and t['openingLocked'] and t['slotsTomorrow']==3 and t.get('joinedAt'))
   check(device+': joiner gets a period card, without vacancies during the day',page.locator('.op-periods [data-op-professional="test_tec"]').count()==1 and page.locator('.op-periods [data-op-field]').count()==0 and 'Vagas' not in page.locator('.op-periods').inner_text())
   check(device+': change written in the day line',' entrou às ' in page.locator('.op-team-log').inner_text())
   page.locator('[data-op-professional="test_tec"] [data-period-row]').first.locator('[data-period-field=done]').fill('2');page.locator('#opSavePeriod').click();page.wait_for_timeout(300)
   page.locator('#opTeamChange').click();row=page.locator('#modal [data-tc-leave="test_tec"]')
   row.locator('[data-tc-go]').click();page.wait_for_timeout(200);check(device+': leaving needs a reason',page.locator('#modal[open]').count()==1 and not (day(page).get('workEnded') or {}).get('test_tec'))
   row.locator('[data-tc-reason]').select_option('Outro');row.locator('[data-tc-go]').click();page.wait_for_timeout(200);check(device+': «Outro» needs a note',not (day(page).get('workEnded') or {}).get('test_tec'))
   row.locator('[data-tc-reason]').select_option('Doença');row.locator('[data-tc-note]').fill('Febre');row.locator('[data-tc-go]').click();page.wait_for_timeout(400)
   e=(day(page).get('workEnded') or {}).get('test_tec') or {}
   check(device+': technician left with reason, note and time',e.get('left') and e.get('reason')=='Doença' and e.get('note')=='Febre' and e.get('at'))
   check(device+': left person leaves the live cards and shows why',page.locator('.op-periods [data-op-professional="test_tec"]').count()==0 and 'saiu às' in page.locator('.op-ended').text_content())
   check(device+': history records both changes',[h['action'] for h in day(page)['history'] if 'equipa' in h['action']]==['Entrou na equipa — '+t['name'],'Saiu da equipa — '+t['name']+' (Doença: Febre)'])
   phase(page,'close');page.wait_for_timeout(500)
   check(device+': closing shows who left, when and why',page.locator('[data-op-professional="test_tec"] .pill').filter(has_text='Saiu às').count()==1 and 'Doença' in page.locator('[data-op-professional="test_tec"] header').inner_text() and page.locator('[data-op-professional="test_tec"] .pill').filter(has_text='Entrou às').count()==1)
   check(device+': numbers registered before leaving come back in the closing',page.locator('[data-op-professional="test_tec"] [data-op-result=done]').first.input_value()=='2')
   check(device+': closing has the technicians vacancy board',page.locator('#opVacancies [data-vac-row="test_tec:treatments"]').count()==1 and page.locator('#opVacancies [data-vac-field=freeToday]').first.input_value()=='5')
   v=page.locator('#opVacancies [data-vac-row="test_tec:treatments"]');v.locator('[data-vac-field=freeToday]').fill('1');v.locator('[data-vac-field=slotsTomorrow]').fill('6')
   page.locator('#opSaveAll').click();page.wait_for_timeout(500)
   t=next(p for p in day(page)['open']['professionals'] if p['rowId']=='test_tec:treatments')
   check(device+': closing vacancies saved (today and tomorrow) without changing capacity',t['capacity']==12 and t['capacity']-t['currentBooked']==1 and t['slotsTomorrow']==6)
   page.screenshot(path=str(OUT/f'{device}-close.png'),full_page=False)
   check(device+': no page errors',not errors);ctx.close()
 finally:b.close()
print(json.dumps({'passed':sum(c['passed'] for c in cases),'total':len(cases)}))
assert all(c['passed'] for c in cases),[c for c in cases if not c['passed']]
