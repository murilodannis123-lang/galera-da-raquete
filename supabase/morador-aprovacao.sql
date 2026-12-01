-- Morador com aprovação (dez/2026): a inscrição "só torneio" passa a esperar a coordenação liberar, igual ao ranking.
-- ATENÇÃO: rodar SÓ junto com a passagem da versão de teste pro oficial (o app oficial antigo não sabe aprovar morador).
-- Pode rodar mais de uma vez. Não mexe em ninguém que já está cadastrado.
create or replace function public.cadastrar_morador(p_nome text, p_celular text) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare jid uuid; em text := lower(auth.jwt()->>'email');
begin
  if auth.uid() is null or coalesce(em, '') = '' then raise exception 'Crie seu acesso primeiro.'; end if;
  select id into jid from jogadores where user_id = auth.uid();
  if jid is not null then return jid; end if;
  if exists (select 1 from jogadores where lower(email) = em) then raise exception 'Esse e-mail já está cadastrado. Fale com a coordenação.'; end if;
  if length(trim(coalesce(p_nome, ''))) not between 2 and 40 then raise exception 'Informe seu nome (até 40 letras).'; end if;
  if length(regexp_replace(coalesce(p_celular, ''), '\D', '', 'g')) < 10 then raise exception 'Informe o WhatsApp com DDD.'; end if;
  -- pendente = true: fica na fila "Inscrições novas" do admin até alguém aprovar
  insert into jogadores (email, user_id, nome, celular, pendente, ativo, joga, grupo, so_torneio, senha_trocada)
  values (em, auth.uid(), trim(p_nome), trim(p_celular), true, true, false, null, true, true)
  returning id into jid;
  return jid;
end $$;
revoke all on function public.cadastrar_morador(text, text) from public, anon;
grant execute on function public.cadastrar_morador(text, text) to authenticated;

select 'ok: morador agora espera aprovação' as resultado;
