'use strict';
/* «Enviar email de acesso» na ficha do colaborador (só CEO e Administração), sempre pela caixa «não responder». Ao criar um colaborador segue sozinho, uma vez (welcome).
   - o destino é sempre o email da conta de acesso guardada no servidor (nunca o que o navegador envia);
   - só para contas ativas; no máximo 5 envios por pessoa em 24 h; cada envio fica na auditoria. */
const A=require('./authorization-service'),Mail=require('./rh-mailbox-service'),P=require('./access-provision');
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().trim();
const LIMIT=5;
const fail=(m,status)=>Object.assign(Error(m),{status});
function originOf(env,req){const o=String(env.GS_PUBLIC_ORIGIN||'').trim();if(/^https:\/\/[a-z0-9.-]+$/i.test(o))return o;const h=String(req?.headers?.['x-forwarded-host']||req?.headers?.host||'').split(',')[0].trim().toLowerCase();if(/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h))return'https://'+h;throw fail('Endereço do programa por configurar.',503)}
function compose({name,email,role,clinics,origin,welcome=false}){const first=String(name||'').trim().split(/\s+/)[0]||'';
 const gmail=/@(gmail|googlemail)\.com$/i.test(email),manager=['CEO','ADMINISTRACAO'].includes(norm(role));
 return{subject:welcome?'Bem-vindo/a ao Grupo Saúde: a sua ficha foi criada':'Acesso ao programa do Grupo Saúde',text:`Olá ${first},

${welcome?'A sua ficha foi criada no programa do Grupo Saúde e já tem acesso.':'Já tem acesso ao programa do Grupo Saúde.'}

Para entrar:
1. Abra ${origin}
${gmail?`2. Carregue em «Entrar com Google».
3. Escolha a conta ${email}.`:`2. Em «Entrar com código por email», escreva ${email} e carregue em «Enviar código».
3. Abra o seu email e copie o código de 6 dígitos. Se não o vir, procure no spam.
4. Escreva o código no programa e carregue em «Entrar».

O código vale 10 minutos. Sempre que entrar, peça um código novo.${manager?`

Por ser da Administração, há mais um passo: na primeira vez, tem de ligar uma aplicação de autenticação no telemóvel (por exemplo, Google Authenticator ou Microsoft Authenticator). Depois disso, pede sempre um código dessa aplicação.`:''}`}

A sua função: ${role}.${clinics.length?`\nClínicas: ${clinics.join(', ')}.`:''}
${welcome?'\nNa primeira entrada, o programa mostra os dados que faltam na sua ficha. Preencha o que souber; pode carregar em «Mais tarde» e acabar noutro dia.\n':''}
Se tiver dúvidas, escreva para os Recursos Humanos (contactos no fim deste email).

Recursos Humanos — Grupo Saúde`}}
async function send(s,actor,env,{employeeId,welcome=false,req}={},deps={}){
 if(!['CEO','ADMINISTRACAO'].includes(norm(actor?.role))||!A.has(actor,'hrManage'))throw fail('Só o CEO e a Administração enviam emails de acesso.',403);
 const id=String(employeeId||'');if(!P.UUID.test(id))throw fail('Este colaborador ainda não tem acesso: confirme o email e a função na ficha e grave-a.',409);
 const u=(await s.query('select id,name,lower(email) email,role,active from users where id=$1',[id]))[0];
 if(!u)throw fail('Este colaborador ainda não tem acesso: confirme o email e a função na ficha e grave-a.',409);
 if(!u.active)throw fail('O acesso deste colaborador está cortado (inativo). Reative-o na ficha antes de enviar.',409);
 if(!P.emailOf({email:u.email}))throw fail('O email da ficha não é válido para entrar no programa.',409);
 const sent=(await s.query("select count(*)::int n from audit_log where module='Acessos' and action='EMAIL_ACESSO_ENVIADO' and entity_id=$1 and created_at>now()-interval '24 hours'",[id]))[0];
 if(welcome&&Number(sent?.n||0)>0)return{sent:false,already:true};
 if(Number(sent?.n||0)>=LIMIT)throw fail('Já foram enviados '+LIMIT+' emails de acesso a esta pessoa nas últimas 24 horas.',429);
 const N=require('./noreply-mail'),c=Mail.config(env);if(!N.config(env).ready)throw fail('A caixa de envio não está ligada ao servidor (falta o email ou a palavra-passe de aplicação).',503);
 const clinics=(await s.query('select c.name from user_clinics uc join clinics c on c.id=uc.clinic_id where uc.user_id=$1 order by c.name',[id])).map(r=>r.name).filter(Boolean);
 const msg=compose({name:u.name,email:u.email,role:u.role,clinics,origin:originOf(env,req),welcome});
 try{await (deps.smtp||(async(c,m)=>Mail._smtpSend(c,m,env,await N.clinicsOf(s))))(c,{to:u.email,...msg})}catch(e){await s.query("insert into audit_log(actor_id,module,action,entity_type,entity_id,detail) values($1,'Acessos','EMAIL_ACESSO_FALHOU','user',$2,'{}'::jsonb)",[String(actor.id),id]).catch(()=>{});throw fail('O Gmail recusou o envio. Tente mais tarde.',502)}
 await s.query("insert into audit_log(actor_id,module,action,entity_type,entity_id,detail) values($1,'Acessos','EMAIL_ACESSO_ENVIADO','user',$2,$3::jsonb)",[String(actor.id),id,JSON.stringify({por:actor.name||''})]);
 return{sent:true,to:u.email.replace(/^(.{3}).*@/,'$1…@')}}
module.exports={send,compose,LIMIT};
