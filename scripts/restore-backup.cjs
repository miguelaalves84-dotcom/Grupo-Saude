'use strict';
/* Abre uma cópia diária (.gsbk, todas as partes por ordem). Instruções completas: docs/REPOR-COPIA.md
   Ver o que traz:      GS_BACKUP_ENCRYPTION_KEY=… node scripts/restore-backup.cjs --ver parte1.gsbk […]
   Repor numa base:     GS_BACKUP_ENCRYPTION_KEY=… GS_RESTORE_URL=postgres://… node scripts/restore-backup.cjs --base parte1.gsbk […]
   Escrever em JSON:    GS_BACKUP_ENCRYPTION_KEY=… node scripts/restore-backup.cjs saida.json parte1.gsbk […]
   --base só aceita uma base vazia: nunca escreve por cima de dados. */
const fs=require('node:fs'),B=require('../lib/db-backup-service');
const [mode,...parts]=process.argv.slice(2);if(!mode||!parts.length){console.error('Uso: restore-backup.cjs --ver|--base|saida.json parte1.gsbk [parte2…]');process.exit(2)}
(async()=>{const data=B.unpack(process.env,parts.map(p=>fs.readFileSync(p)));
 const info={criado:data.createdAt,tabelas:Object.keys(data.tables).length,registos:Object.values(data.tables).reduce((a,t)=>a+t.rows.length,0),estrutura:!!data.structure};
 if(mode==='--base'){const url=process.env.GS_RESTORE_URL;if(!url)throw Error('Falta GS_RESTORE_URL com o endereço da base nova e vazia.');const c=new(require('pg').Client)({connectionString:url});await c.connect();try{Object.assign(info,{reposto:await require('../lib/db-structure').restore(c,data)})}finally{await c.end()}}
 else if(mode!=='--ver')fs.writeFileSync(mode,JSON.stringify(data,null,1),{mode:0o600});
 console.log(JSON.stringify(info))})().catch(e=>{console.error(e.message);process.exit(1)});
