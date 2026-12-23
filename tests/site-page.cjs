'use strict';
/* Site público (site/index.html): pronto para publicar fora do claude.ai. */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'..','site','index.html'),'utf8');let n=0;const T=(name,fn)=>{fn();n++;console.log('PASS site-page: '+name)};
T('idioma, descrição e ícone',()=>{assert.match(s,/<html lang="pt-PT">/);assert.match(s,/<meta name="description" content="[^"]{40,}">/);assert.match(s,/<link rel="icon"/)});
T('sem restos do rascunho nem pedidos ao Google Fonts',()=>{for(const x of['thumb.png','claude:viewport','fonts.googleapis','fonts.gstatic','versão final','A confirmar: contrato'])assert.ok(!s.includes(x),x);assert.match(s,/@font-face\{font-family:"Hanken Grotesk"/)});
T('sem link público para o Backoffice',()=>assert.ok(!s.includes('href="#admin"')));
T('o seguro do pedido vai no campo do seguro',()=>{assert.ok(s.includes('insurance:bk.seg'));assert.ok(!s.includes('period:bk.seg'))});
T('assistente sem envio para IA externa',()=>{assert.ok(!s.includes('class="aiok"'));assert.match(s,/\{ai\.res=kwMatch\(all\);ai\.how="kw";aiPaint\(\);return\}/)});
T('marketplace escondido',()=>assert.match(s,/const SHOP=false;/));
T('marketplace na barra de cima, com endereço próprio',()=>{assert.match(s,/const MKT=true;/);assert.ok(s.includes('SHOP||MKT||k!=="marketplace"'));assert.ok(s.includes('k==="marketplace"?L(k)'));assert.ok(s.includes('class="ib mkt'))});
T('sem a palavra protótipo na compra',()=>assert.ok(!s.includes('neste protótipo')));
T('estatísticas próprias: conta a página vista sem cookies, sem a Vercel Web Analytics',()=>{assert.ok(s.includes('resource=site-hit')&&s.includes('sessionStorage'));assert.ok(!s.includes('/_vercel/insights')&&!/document\.cookie/.test(s))});
T('telefones com +351 e nota do custo da chamada',()=>{assert.ok(s.includes('Chamada para a rede fixa nacional'));assert.ok(s.includes('Chamada para a rede móvel nacional'));assert.ok(!s.includes('contact("Telefone"'));assert.ok(s.includes('"tel:+351"+dig(t)'))});
T('atalho para saltar o menu',()=>{assert.ok(s.includes('class="skip" data-a="skip"'));assert.ok(s.includes('<main id="conteudo" tabindex="-1">'))});
T('página da clínica: cartão de contacto e barra Ligar/WhatsApp/Pedir marcação no telemóvel',()=>{assert.ok(s.includes('<aside class="qc"'));assert.ok(s.includes('<div class="abar"'));assert.ok(s.includes('body.hasbar .mw'))});
T('página inicial: faixa de telefones, como pedir consulta e cartões das clínicas',()=>{assert.ok(s.includes('class="w hstrip"'));assert.ok(s.includes('class="st4"'));assert.ok(s.includes('const ccard=c=>'));assert.ok(s.includes('const miniMap=c=>'))});
T('script sem erros de sintaxe',()=>{const m=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.ok(m.length);for(const x of m)new Function(x[1])});
console.log(JSON.stringify({passed:n}));
