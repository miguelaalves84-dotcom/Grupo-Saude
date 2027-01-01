'use strict';
/* Código postal da ficha: escreve-se o código e a localidade aparece; nada sai do programa. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),P=require('../postal-code-v4');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../vendor/codigos-postais.txt'),'utf8'));
for(const [code,place] of [['2740-105','Porto Salvo'],['2200-001','Abrantes'],['8500-001','Alvor'],['2590-001','Sobral de Monte Agraço'],['2695-001','Bobadela LRS'],['3750-011','Agadão']])assert.equal(P.find(data,code),place,code);
assert.equal(P.find(data,'0000-000'),'');assert.equal(P.find(data,'2740'),'');assert.equal(P.find(data,''),'');
assert.equal(P.format('2740105'),'2740-105');assert.equal(P.format('2740 105'),'2740-105');assert.equal(P.format('2740'),'2740');assert.equal(P.format('27401059'),'2740-105');assert.equal(P.format('SW1A 1AA'),'SW1A 1AA','códigos de outros países ficam como foram escritos');
assert.deepEqual(P.split('Rua SYN 43, 1º, 2740-105 Porto Salvo'),{address:'Rua SYN 43, 1º',postalCode:'2740-105',city:'Porto Salvo'});
assert.deepEqual(P.split('Rua SYN 43, 2740-105'),{address:'Rua SYN 43',postalCode:'2740-105',city:''});
assert.equal(P.split('Rua SYN 2740, 1º'),null,'sem código postal fica como está');
assert.equal(P.split('Rua SYN 1234-567890'),null);
/* moradas guardadas num só texto (clínica, fornecedor, empresa…): vêem-se em três campos e gravam-se na mesma num só */
assert.equal(P.join({address:'Rua SYN 43, 1º',postalCode:'2740-105',city:'Porto Salvo'}),'Rua SYN 43, 1º, 2740-105 Porto Salvo');
assert.equal(P.join({address:'Rua SYN 43',postalCode:'',city:''}),'Rua SYN 43');assert.equal(P.join({address:'',postalCode:'2740-105',city:'Porto Salvo'}),'2740-105 Porto Salvo');assert.equal(P.join({address:'Rua SYN',city:'Abrantes'}),'Rua SYN, Abrantes');assert.equal(P.join({}),'');
{const full='Rua SYN "43", 2740-105 Porto Salvo',h=P.fields('id="cmAddress"',full,'Morada fiscal');
 assert.match(h,/<input type="hidden" id="cmAddress" data-postal-full value="Rua SYN &quot;43&quot;, 2740-105 Porto Salvo">/,'o valor guardado não muda só por abrir');
 for(const re of [/Morada fiscal/,/data-postal-address[^>]*value="Rua SYN &quot;43&quot;"/,/data-postal-code[^>]*value="2740-105"/,/data-postal-city[^>]*value="Porto Salvo"/])assert.match(h,re);
 assert.match(P.fields('name="address"',undefined),/data-postal-address[^>]*value=""/);assert.match(P.fields('name="address"','Rua sem código'),/data-postal-address[^>]*value="Rua sem código"/)}
/* nenhum ecrã volta a pedir a morada num só campo */
for(const f of fs.readdirSync(path.join(__dirname,'..')).filter(f=>f.endsWith('.js')&&!/^(release-notes|demo)/.test(f))){const t=fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 for(const m of t.matchAll(/<label>\s*Morada[^<]*(?:<\/label>)?\s*<input(?![^>]*data-postal-address)[^>]*>|(?:field|input|inp)\('address'(?![^)]*data-postal-address)[^)]*\)/g))assert.fail(f+': morada sem código postal separado: '+m[0].slice(0,90))}
console.log('PASS postal code: localidade, formato e separação da morada');
