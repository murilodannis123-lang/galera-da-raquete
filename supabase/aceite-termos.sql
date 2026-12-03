-- Aceite da Política de privacidade e dos Termos de uso a cada temporada (LGPD).
-- Jogador com menos de 18 anos: guarda o nome do responsável que autorizou (art. 14, § 1º).
-- Só leitura do próprio registro (ou da coordenação); gravação só pela função aceitar_termos.
create table if not exists public.aceite_termos (
  jogador uuid not null references public.jogadores(id) on delete cascade,
  ano int not null,
  versao text not null,
  aceito_em timestamptz not null default now(),
  menor boolean not null default false,
  responsavel_nome text,
  user_id uuid,
  primary key (jogador, ano)
);
alter table public.aceite_termos enable row level security;
drop policy if exists aceite_ler on public.aceite_termos;
create policy aceite_ler on public.aceite_termos for select to authenticated
  using ((select eh_admin()) or jogador in (select id from public.jogadores where user_id = (select auth.uid())));
revoke all on public.aceite_termos from anon;
revoke insert, update, delete on public.aceite_termos from authenticated;
grant select on public.aceite_termos to authenticated;

create or replace function public.aceitar_termos(p_ano int, p_versao text, p_menor boolean, p_responsavel text)
returns void language plpgsql security definer set search_path = public as $$
declare j uuid;
begin
  select id into j from jogadores where user_id = auth.uid() order by criado_em limit 1;
  if j is null then raise exception 'Sem cadastro no ranking.'; end if;
  if coalesce(p_menor, false) and length(trim(coalesce(p_responsavel, ''))) < 3 then raise exception 'Informe o nome do responsável.'; end if;
  insert into aceite_termos (jogador, ano, versao, menor, responsavel_nome, user_id)
  values (j, p_ano, left(p_versao, 120), coalesce(p_menor, false), case when p_menor then left(trim(p_responsavel), 120) end, auth.uid())
  on conflict (jogador, ano) do update set versao = excluded.versao, aceito_em = now(), menor = excluded.menor,
    responsavel_nome = excluded.responsavel_nome, user_id = excluded.user_id;
end $$;
revoke all on function public.aceitar_termos(int, text, boolean, text) from public, anon;
grant execute on function public.aceitar_termos(int, text, boolean, text) to authenticated;

select (select count(*) from pg_tables where tablename = 'aceite_termos') tabela,
       (select count(*) from pg_proc where proname = 'aceitar_termos') funcao,
       (select count(*) from aceite_termos) aceites;
