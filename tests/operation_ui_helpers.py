"""Use actual controls to finish mandatory daily checks in regression scenarios."""
def complete_daily(page):
 if not page.evaluate("()=>{const s=JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2'));return !!s.days[s.opDate+'_'+s.opClinic]?.workflowChecks?.ending}"):
  page.evaluate('App.setPhase("open")');page.locator('#opSaveOpening').click()
 page.evaluate('App.setPhase("live")')
 ins=page.locator('#opWorkflow_insurance');sel=ins.locator('[data-work-option=answer]')
 if sel.is_disabled():
  for r in ins.locator('[data-work-row]').all():
   if 'Por rever hoje' in r.inner_text():r.locator('[data-work-field=skipToday]').check()
 else:sel.select_option('false')
 page.locator('#opWorkflow_sgtd [data-work-option=answer]').select_option('true')
 for blk in page.locator('#opWorkflow_absence [data-absence-target]').all():blk.locator('[data-absence-field=missed]').fill('0')
 page.locator('#opSaveAll').click()
def answer_private(page,value='false'):
 """Fecho: pergunta obrigatória da sessão particular de fisioterapia extra horário (Não por omissão)."""
 sel=page.locator('#privateSessionsPanel [data-private-answer]')
 if sel.count() and not sel.input_value():sel.select_option(value)
def answer_emails(page,value='true'):
 """Fecho: pergunta obrigatória «Todos os emails lidos e resolvidos?» (Sim por omissão)."""
 sel=page.locator('#emailsPanel [data-emails-answer]')
 if sel.count() and not sel.input_value():sel.select_option(value)
 answer_doctor_message(page)
def answer_doctor_message(page,value='true'):
 """Fecho: pergunta obrigatória «Mensagem enviada aos médicos que amanhã dão consultas?» (Sim por omissão)."""
 sel=page.locator('#doctorMessagePanel [data-doctor-message-answer]')
 if sel.count() and not sel.input_value():sel.select_option(value)
