-- Perfil «Sócio»: acrescenta o papel à lista permitida da tabela users (só leitura do Painel do Sócio).
-- Idempotente: substitui a restrição do papel pela mesma lista com 'Sócio'.
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid='users'::regclass and contype='c' and pg_get_constraintdef(oid) ilike '%role%' loop
    execute format('alter table users drop constraint %I', c);
  end loop;
  alter table users add constraint users_role_check check (role in ('Call Center','Médico/a','Técnico/a','Administrativa','Administração','CEO','Sócio'));
end $$;
