/* Segurança (CSP sem 'unsafe-inline'): os botões antigos com onclick="…", onchange="…", oninput="…" e onkeydown="…"
   continuam a funcionar sem o navegador ter de correr código escrito dentro da página.
   Cada atributo on… é trocado por data-gs-on… e ligado a um ouvinte normal. O texto do atributo NÃO é executado como código:
   é lido por um intérprete pequeno que só aceita chamadas a módulos do programa (App, …V4, V4…, GS…), com valores simples
   (texto, números, true/false/null, this, this.value, event), «&&», «||», «!», «===», «!==», «if(…){…}» e «delete this.dataset.x».
   Assim, mesmo que alguém conseguisse meter HTML numa página, não podia correr código à sua escolha. */
(function(){'use strict';
if(window.GSInlineHandlersV4)return;
var TYPES=['click','change','input','keydown'],ROOT=/^(App|[A-Z][A-Za-z0-9]*V4|V4[A-Za-z0-9]+|GS[A-Za-z0-9]+)$/,BAD=/^(constructor|prototype|__proto__|__defineGetter__|__defineSetter__|__lookupGetter__|__lookupSetter__|call|apply|bind|eval|Function|innerHTML|outerHTML|insertAdjacentHTML|write|writeln|setAttribute|cookie|location|src|href)$/,cache=Object.create(null);
function fail(m){throw Error('GS_INLINE_HANDLER: '+m)}
function lex(s){var t=[],i=0,m;while(i<s.length){var c=s[i];if(/\s/.test(c)){i++;continue}
 if(c==="'"||c==='"'){var q=c,v='';i++;while(i<s.length&&s[i]!==q){if(s[i]==='\\'){i++;v+=s[i]===undefined?'':s[i]}else v+=s[i];i++}if(s[i]!==q)fail('texto por fechar');i++;t.push({k:'s',v:v});continue}
 if((m=/^\d+(\.\d+)?/.exec(s.slice(i)))){t.push({k:'n',v:Number(m[0])});i+=m[0].length;continue}
 if((m=/^[A-Za-z_$][A-Za-z0-9_$]*/.exec(s.slice(i)))){t.push({k:'i',v:m[0]});i+=m[0].length;continue}
 if((m=/^(===|!==|&&|\|\||\?\.|[.(){};,!-])/.exec(s.slice(i)))){t.push({k:'p',v:m[0]});i+=m[0].length;continue}
 fail('carácter não suportado: '+c)}return t}
function parse(src){var t=lex(src),p=0;
 function peek(v){return t[p]&&t[p].k==='p'&&t[p].v===v}
 function eat(v){if(!peek(v))fail('esperava '+v);p++}
 function stmts(end){var out=[];while(p<t.length&&!(end&&peek(end))){if(peek(';')){p++;continue}out.push(stmt())}return out}
 function stmt(){var x=t[p];
  if(x&&x.k==='i'&&x.v==='if'){p++;eat('(');var c=expr();eat(')');eat('{');var b=stmts('}');eat('}');return{t:'if',c:c,b:b}}
  if(x&&x.k==='i'&&x.v==='delete'){p++;var target=postfix();if(target.t!=='get')fail('delete inválido');return{t:'del',e:target}}
  return{t:'ex',e:expr()}}
 function expr(){var l=and();while(peek('||')){p++;l={t:'or',a:l,b:and()}}return l}
 function and(){var l=cmp();while(peek('&&')){p++;l={t:'and',a:l,b:cmp()}}return l}
 function cmp(){var l=unary();while(peek('===')||peek('!==')){var o=t[p++].v;l={t:o,a:l,b:unary()}}return l}
 function unary(){if(peek('!')){p++;return{t:'not',a:unary()}}if(peek('-')){p++;var n=t[p++];if(!n||n.k!=='n')fail('número');return{t:'lit',v:-n.v}}return postfix()}
 function primary(){var x=t[p++];if(!x)fail('fim inesperado');
  if(x.k==='s'||x.k==='n')return{t:'lit',v:x.v};
  if(x.k==='p'&&x.v==='('){var e=expr();eat(')');return e}
  if(x.k==='i'){if(x.v==='true')return{t:'lit',v:true};if(x.v==='false')return{t:'lit',v:false};if(x.v==='null')return{t:'lit',v:null};if(x.v==='undefined')return{t:'lit',v:undefined};return{t:'id',v:x.v}}
  fail('símbolo inesperado '+x.v)}
 function postfix(){var e=primary();for(;;){
  if(peek('.')||peek('?.')){var opt=t[p++].v==='?.';if(opt&&peek('(')){p++;e={t:'call',f:e,a:args(),o:true};continue}var n=t[p++];if(!n||n.k!=='i')fail('nome');if(BAD.test(n.v))fail('propriedade proibida '+n.v);e={t:'get',o:e,n:n.v,q:opt};continue}
  if(peek('(')){p++;e={t:'call',f:e,a:args(),o:false};continue}
  return e}}
 function args(){var a=[];if(peek(')')){p++;return a}for(;;){a.push(expr());if(peek(',')){p++;continue}eat(')');return a}}
 var body=stmts();if(p<t.length)fail('sobrou texto');return body}
var NONE={};
function resolve(id,ctx){if(id==='this')return ctx.el;if(id==='event')return ctx.ev;if(id==='window')return {__win:true};if(id==='document')return {__doc:true};if(id==='print')return window.print.bind(window);
 if(ROOT.test(id))return window[id];fail('nome não permitido '+id)}
function getProp(obj,name,ctx){
 if(obj&&obj.__win){if(name==='print')return window.print.bind(window);if(ROOT.test(name))return window[name];fail('window.'+name+' não permitido')}
 if(obj&&obj.__doc){if(name==='getElementById')return function(id){return document.getElementById(String(id))};fail('document.'+name+' não permitido')}
 if(obj===window||obj===document||obj===Function||typeof obj==='function'&&/^(Function|eval)$/.test(obj.name))fail('objeto proibido');
 return obj==null?undefined:obj[name]}
function ev(n,ctx){switch(n.t){
 case 'lit':return n.v;
 case 'id':return resolve(n.v,ctx);
 case 'get':{var o=ev(n.o,ctx);if(o==null){if(n.q)return undefined;fail('valor vazio antes de .'+n.n)}return getProp(o,n.n,ctx)}
 case 'call':{var self,fn;if(n.f.t==='get'){self=ev(n.f.o,ctx);if(self==null&&(n.f.q||n.o))return undefined;fn=getProp(self,n.f.n,ctx);if(self&&(self.__win||self.__doc))self=self.__win?window:document}else{fn=ev(n.f,ctx);self=undefined}
  if(fn==null&&n.o)return undefined;if(typeof fn!=='function')fail('não é uma função');if(fn===Function||fn===window.eval||fn===window.setTimeout||fn===window.setInterval)fail('função proibida');
  var a=n.a.map(function(x){return ev(x,ctx)});return fn.apply(self,a)}
 case 'and':{var l=ev(n.a,ctx);return l?ev(n.b,ctx):l}
 case 'or':{var r=ev(n.a,ctx);return r?r:ev(n.b,ctx)}
 case 'not':return !ev(n.a,ctx);
 case '===':return ev(n.a,ctx)===ev(n.b,ctx);
 case '!==':return ev(n.a,ctx)!==ev(n.b,ctx)}
 fail('expressão desconhecida')}
function run(list,ctx){for(var i=0;i<list.length;i++){var s=list[i];
 if(s.t==='if'){if(ev(s.c,ctx))run(s.b,ctx)}
 else if(s.t==='del'){var o=ev(s.e.o,ctx);if(o&&typeof o==='object'&&!o.__win&&!o.__doc)delete o[s.e.n]}
 else ev(s.e,ctx)}}
function compile(code){if(!(code in cache)){try{cache[code]=parse(code)}catch(e){cache[code]=e}}return cache[code]}
function execute(code,el,event){var prog=compile(code);if(prog instanceof Error){console.error(prog.message+' em «'+code+'»');return}
 try{run(prog,{el:el,ev:event})}catch(e){if(String(e&&e.message||'').indexOf('GS_INLINE_HANDLER')===0)console.error(e.message+' em «'+code+'»');else setTimeout(function(){throw e})}}
var bound=new WeakMap();
function bind(el,type,code){var m=bound.get(el);if(!m){m={};bound.set(el,m)}if(m[type]===code)return;if(m[type]!==undefined)return;m[type]=code;el.addEventListener(type,function(event){var c=el.getAttribute('data-gs-on'+type);if(c!=null)execute(c,el,event)})}
function convert(el){if(!el.hasAttribute)return;for(var i=0;i<TYPES.length;i++){var a='on'+TYPES[i],d='data-gs-'+a;
 if(el.hasAttribute(a)){var code=el.getAttribute(a);el.removeAttribute(a);el.setAttribute(d,code)}
 if(el.hasAttribute(d))bind(el,TYPES[i],el.getAttribute(d))}}
var SEL=TYPES.map(function(t){return '[on'+t+'],[data-gs-on'+t+']'}).join(',');
function scan(root){if(!root||root.nodeType!==1)return;if(root.matches&&root.matches(SEL))convert(root);var list=root.querySelectorAll?root.querySelectorAll(SEL):[];for(var i=0;i<list.length;i++)convert(list[i])}
var mo=new MutationObserver(function(records){for(var i=0;i<records.length;i++){var r=records[i];if(r.type==='attributes')convert(r.target);else for(var j=0;j<r.addedNodes.length;j++)scan(r.addedNodes[j])}});
mo.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:TYPES.map(function(t){return 'on'+t}).concat(TYPES.map(function(t){return 'data-gs-on'+t}))});
scan(document.documentElement);document.addEventListener('DOMContentLoaded',function(){scan(document.documentElement)});
/* Para código que tem de agir já, antes do observador: converte e liga logo os botões dentro de um elemento. */
window.GSInlineHandlersV4={scan:scan,execute:execute,parse:parse};
})();
