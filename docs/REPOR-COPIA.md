# Repor a cópia de segurança

A cópia diária sai às 3h para a caixa gruposaude.backup, cifrada, e fica lá 30 dias. Traz os dados **e a estrutura** da base (desde 26/12/2026).

## O que é preciso
- Os ficheiros `.gsbk` desse dia (todas as partes, por ordem).
- A chave `GS_BACKUP_ENCRYPTION_KEY`. **Sem ela a cópia não abre.** Tem de existir também fora da Vercel, num gestor de palavras-passe.
- Uma base PostgreSQL **nova e vazia**. O comando recusa uma base com tabelas.

## Passos
1. Ver o que a cópia traz: `node scripts/restore-backup.cjs --ver parte1.gsbk`
2. Repor: `GS_RESTORE_URL=postgres://… node scripts/restore-backup.cjs --base parte1.gsbk`
3. O comando confere o número de registos de cada tabela. Se algo falhar, a base fica vazia como estava.
4. Só depois ligar o programa à base nova.

## O que não vai na cópia
- Exames das consultas online (são apagados ao fim de 7 dias, de propósito).
- Utilizadores e permissões da própria base de dados.
- Chaves e palavras-passe guardadas na Vercel.

## Ensaios
- `tests/db-restore.cjs` corre em cada bateria: copia uma base temporária, repõe noutra e compara tudo.
- 26/12/2026: ensaio com a estrutura verdadeira (50 tabelas, 141 regras, 24 índices, 3 gatilhos) e dados inventados. Resultado igual ao original. Os dados verdadeiros não foram usados.
- 27/12/2026: novo ensaio com a versão atual do programa (50 tabelas, 141 regras, 24 índices, 3 gatilhos) e dados inventados. Cópia igual ao original; o programa leu e gravou na base reposta. A cópia automática das 03:00 desse dia existe e traz a estrutura.
