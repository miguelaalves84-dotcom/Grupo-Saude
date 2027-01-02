/* Cada cor do tema usada (var(--nome)) tem de existir. Se não existir, o navegador usa a cor clara de reserva
   e, no modo escuro, a letra fica clara sobre fundo claro. As exceções são medidas postas pelo próprio código. */
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.join(__dirname,'..');
const MEASURES=new Set(['--gs-sub-top','--gs-sub-left','--gs-sub-h','--gs-tabs-h','--font']);
const scan=(name,files)=>{const text=files.map(f=>[f,fs.readFileSync(path.join(root,f),'utf8')]),defined=new Set(),bad=[];
 for(const [,t] of text){for(const m of t.matchAll(/(--[\w-]+)\s*:/g))defined.add(m[1]);for(const m of t.matchAll(/setProperty\(['"](--[\w-]+)/g))defined.add(m[1])}
 for(const [f,t] of text)for(const m of t.matchAll(/var\((--[\w-]+)/g))if(!defined.has(m[1])&&!MEASURES.has(m[1]))bad.push(f+': '+m[1]);
 assert.deepEqual([...new Set(bad)],[],name+': cores do tema que não existem');console.log('ok',name,defined.size,'variáveis')};
scan('programa',fs.readdirSync(root).filter(f=>/\.(js|css|html)$/.test(f)));
scan('site',['site/index.html']);
