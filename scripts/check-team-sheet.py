#!/usr/bin/env python3
"""Verifica as folhas da equipa preenchidas pelas clínicas. Só lê; não grava nada no programa.
Uso: python3 -I scripts/check-team-sheet.py Equipa-Abrantes.xlsx Equipa-Loures.xlsx …
Mostra, por folha, quem está certo e o que falta; emails repetidos entre folhas também contam (a mesma pessoa em duas clínicas é avisada à parte)."""
import re,sys,unicodedata
from openpyxl import load_workbook
ROLES={'TECNICO/A','MEDICO/A','ADMINISTRATIVA'}
norm=lambda v:unicodedata.normalize('NFD',str(v or '')).encode('ascii','ignore').decode().upper().strip()
def email_error(v):
    if not v:return'falta o email'
    if not re.fullmatch(r'[^\s@<>"\',;]+@[a-z0-9.-]+\.[a-z]{2,}',v) or len(v)>200:return'email mal escrito'
    if re.search(r'\.(invalid|local|test|example)$|@example\.',v):return'email de exemplo'
    local,dom=v.split('@')
    if dom in('gmail.com','googlemail.com') and len(local.split('+')[0].replace('.',''))<6:return'Gmail curto: não existe'
    return''
def main(files):
    rows=[]
    for f in files:
        w=load_workbook(f,data_only=True).worksheets[0];head=next((r for r in range(1,30) if norm(w.cell(r,1).value)=='NOME COMPLETO'),None)
        if not head:print(f'{f}: não é a folha da equipa');return 1
        for r in range(head+1,w.max_row+1):
            n,role,m=[str(w.cell(r,c).value or '').strip() for c in(1,2,3)]
            if n or m:rows.append([f,r,n,role,m.lower()])
    bad=0
    for i,(f,r,n,role,m) in enumerate(rows):
        e=[]
        if len(n.split())<2:e.append('falta nome e apelido')
        if norm(role) not in ROLES:e.append('função fora da lista')
        if email_error(m):e.append(email_error(m))
        for x in rows[:i]+rows[i+1:]:
            if m and x[4]==m:e.append(f'mesma pessoa também em {x[0]}: juntar as clínicas' if norm(x[2])==norm(n) and x[0]!=f else f'email repetido ({x[0]}, linha {x[1]})')
        bad+=bool(e);print(f'{f} linha {r}: {n or "?"} · {role or "?"} · '+('CERTO' if not e else '; '.join(e)))
    print(f'{len(rows)} pessoas, {len(rows)-bad} certas, {bad} para corrigir');return 1 if bad else 0
if __name__=='__main__':sys.exit(main(sys.argv[1:]))
