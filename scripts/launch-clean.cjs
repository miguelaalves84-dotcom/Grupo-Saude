#!/usr/bin/env node
/* Ensaio da limpeza para o lançamento. Lê uma cópia dos dados (JSON) e escreve a versão limpa + relatório.
   Não liga a nenhuma base de dados: gravar no servidor de produção é um passo separado, só com autorização.
   Uso: node scripts/launch-clean.cjs dados.json dados-limpos.json */
const fs=require('fs'),C=require('../launch-clean-core-v4.js');const [inp,outp]=process.argv.slice(2);
if(!inp||!outp){console.error('Uso: node scripts/launch-clean.cjs entrada.json saida.json');process.exit(2)}
const {state,report}=C.clean(JSON.parse(fs.readFileSync(inp,'utf8')));fs.writeFileSync(outp,JSON.stringify(state,null,1));
console.log(JSON.stringify(report,null,2));
