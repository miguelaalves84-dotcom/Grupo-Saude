/* Mapa da ficha da clínica: chave do Google Maps só se válida; a página do mapa pode abrir dentro da ficha e envia a referência ao Google. */
const assert=require('assert'),fs=require('fs'),path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const H=require('../api/v4-extensions');const mk=()=>({code:0,h:{},body:null,setHeader(k,v){this.h[k]=v},status(c){this.code=c;return this},json(b){this.body=b;return this},send(b){this.body=b;return this},end(){return this}});
 let r=mk();await H({query:{resource:'maps-key'},method:'GET',headers:{}},r,{env:{GS_GOOGLE_MAPS_KEY:'AIzaSyA-valid_key_1234567890abcd'}});assert.equal(r.code,200);assert.equal(r.body.key,'AIzaSyA-valid_key_1234567890abcd');
 r=mk();await H({query:{resource:'maps-key'},method:'GET',headers:{}},r,{env:{GS_GOOGLE_MAPS_KEY:'"><script>'}});assert.equal(r.body.key,'');
 r=mk();await H({query:{resource:'maps-key'},method:'GET',headers:{}},r,{env:{}});assert.equal(r.body.key,'');
 const v=JSON.parse(fs.readFileSync(path.join(ROOT,'vercel.json'),'utf8'));const rule=v.headers.find(h=>h.source==='/clinic-map-picker-v4(.html)?');assert.ok(rule,'regra de cabeçalhos do mapa');const g=k=>rule.headers.find(h=>h.key===k)?.value||'';
 assert.equal(g('X-Frame-Options'),'SAMEORIGIN');assert.equal(g('Referrer-Policy'),'strict-origin-when-cross-origin');assert.match(g('Content-Security-Policy'),/frame-ancestors 'self'/);assert.match(g('Content-Security-Policy'),/script-src 'self' https:\/\/maps\.googleapis\.com/);assert.doesNotMatch(g('Content-Security-Policy'),/unsafe-eval/);
 assert.ok(v.headers.findIndex(h=>h.source==='/clinic-map-picker-v4(.html)?')>v.headers.findIndex(h=>h.source==='/(.*)'),'a regra do mapa vem depois da geral (sobrepõe-se)');
 const cm=fs.readFileSync(path.join(ROOT,'clinic-master-v4.js'),'utf8');assert.match(cm,/data-cm-action="openMap"/);assert.match(cm,/e\.origin!==location\.origin\|\|e\.source!==f\.contentWindow/);
 const js=fs.readFileSync(path.join(ROOT,'clinic-map-picker-v4.js'),'utf8');assert.match(js,/postMessage\(\{ type: 'gs-clinic-map'[^}]*\}, location\.origin\)/);
 console.log('PASS clinic-map-picker: chave validada, moldura só no próprio site, mensagens só da moldura do mapa')})().catch(e=>{console.error(e);process.exit(1)});
