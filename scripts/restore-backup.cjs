'use strict';
/* Abre uma cópia diária (.gsbk, todas as partes por ordem) e escreve o JSON das tabelas.
   Uso: GS_BACKUP_ENCRYPTION_KEY=… node scripts/restore-backup.cjs saida.json parte1.gsbk [parte2.gsbk …] */
const fs=require('node:fs'),B=require('../lib/db-backup-service');
const [out,...parts]=process.argv.slice(2);if(!out||!parts.length){console.error('Uso: restore-backup.cjs saida.json parte1.gsbk [parte2…]');process.exit(2)}
const data=B.unpack(process.env,parts.map(p=>fs.readFileSync(p)));fs.writeFileSync(out,JSON.stringify(data,null,1));
console.log(JSON.stringify({criado:data.createdAt,tabelas:Object.keys(data.tables).length,registos:Object.values(data.tables).reduce((a,t)=>a+t.rows.length,0)}));
