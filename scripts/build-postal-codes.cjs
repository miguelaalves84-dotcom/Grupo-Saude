/* Gera vendor/codigos-postais.txt (código postal → localidade) a partir do CSV público dos CTT
   (github.com/centraldedados/codigos_postais, domínio público PDDL). Uso: node scripts/build-postal-codes.cjs <codigos_postais.csv>
   Formato: {"2740":"PORTO SALVO","2200":["ABRANTES",{"OUTRA":["001","002"]}]} — a 1.ª é a localidade mais comum; as restantes têm a lista dos códigos. */
const fs=require('node:fs'),path=require('node:path');
const lines=fs.readFileSync(process.argv[2],'utf8').split(/\r?\n/).filter(Boolean);
const split=l=>{const out=[];let cur='',q=false;for(const c of l){if(c==='"')q=!q;else if(c===','&&!q){out.push(cur);cur=''}else cur+=c}out.push(cur);return out};
const head=split(lines[0]),[a,b,d]=['num_cod_postal','ext_cod_postal','desig_postal'].map(k=>head.indexOf(k)),map={};
for(const l of lines.slice(1)){const r=split(l);((map[r[a]]||={})[r[d]]||=new Set()).add(r[b])}
const out={};for(const k of Object.keys(map).sort()){const list=Object.entries(map[k]).sort((x,y)=>y[1].size-x[1].size||x[0].localeCompare(y[0])),[main,...rest]=list;const all=new Set(list.flatMap(x=>[...x[1]]));out[k]=[main[0],Object.fromEntries(rest.map(([n,s])=>[n,[...s].sort().join('')])),[...all].sort().join('')]}
/* os códigos da localidade principal não ocupam espaço quando não há outras; um código que não existe devolve a principal */
for(const k in out)out[k]=Object.keys(out[k][1]).length?out[k].slice(0,2):out[k][0];
fs.writeFileSync(path.join(__dirname,'../vendor/codigos-postais.txt'),JSON.stringify(out));console.log(Object.keys(out).length+' zonas');
