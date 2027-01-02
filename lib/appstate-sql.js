'use strict';
/* Gravação de um bloco do estado partilhado NUMA SÓ instrução: o número de ordem (seq) e os dados ficam visíveis ao mesmo tempo.
   Antes eram duas instruções: quem lia no intervalo ficava com um número de ordem mais alto e nunca recebia a alteração.
   A linha «appstate:__seq» fica reservada até a instrução acabar, por isso a ordem dos números é a ordem em que os dados aparecem.
   Parâmetros: $1 chave completa, $2 valor (JSON, sem seq), $3 revisão atual (só UPDATE). Devolve [{n}] ou [] se outra pessoa gravou primeiro. */
const NEXT="with n as (insert into app_settings(key,value,updated_at) values('appstate:__seq','{\"n\":1}'::jsonb,now()) on conflict(key) do update set value=jsonb_build_object('n',(app_settings.value->>'n')::bigint+1),updated_at=now() returning (value->>'n')::bigint as n) ";
const INSERT=NEXT+"insert into app_settings(key,value,updated_at) select $1,$2::jsonb||jsonb_build_object('seq',n.n),now() from n on conflict(key) do nothing returning (value->>'seq')::bigint as n";
const UPDATE=NEXT+"update app_settings t set value=$2::jsonb||jsonb_build_object('seq',n.n),updated_at=now() from n where t.key=$1 and (t.value->>'rev')::int=$3::int returning n.n as n";
module.exports={INSERT,UPDATE};
