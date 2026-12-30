-- Perfil «Básico» (limpeza, auxiliares): acrescenta a função à lista permitida da tabela users. Não muda nenhuma linha.
-- Pode correr mais do que uma vez: substitui a restrição pela mesma lista com 'Básico'.
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid='users'::regclass and contype='c' and pg_get_constraintdef(oid) ilike '%role%' loop
    execute format('alter table users drop constraint %I', c);
  end loop;
  alter table users add constraint users_role_check check (role in ('Call Center','Médico/a','Técnico/a','Administrativa','Administração','CEO','Sócio','Básico'));
end $$;
