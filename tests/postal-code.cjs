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
console.log('PASS postal code: localidade, formato e separação da morada');
