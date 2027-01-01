-- Comprovante do Pix enviado pelo app, com conferência automática.
-- O celular lê o comprovante (valor, recebedor, data e ID da transação E2E) e manda só o resultado;
-- esta função confere as regras e, se estiver tudo certo, já marca o pagamento como PAGO.
-- Não guarda o texto do comprovante (LGPD): só o arquivo (pasta privada) e o que foi lido.
create table if not exists public.comprovantes (
  id uuid primary key default gen_random_uuid(),
  cobranca uuid not null references public.cobrancas(id) on delete cascade,
  jogador uuid not null references public.jogadores(id) on delete cascade,
  arquivo text not null,
  enviado_em timestamptz not null default now(),
  valor numeric(10,2),
  destino_ok boolean not null default false,
  data_pix date,
  e2e text,
  hash text,
  auto_ok boolean not null default false,
  motivos text[] not null default '{}',
  user_id uuid
);
create index if not exists comprovantes_cob_jog on public.comprovantes (cobranca, jogador);
create index if not exists comprovantes_e2e on public.comprovantes (e2e) where e2e is not null;
alter table public.comprovantes enable row level security;
drop policy if exists comp_ler on public.comprovantes;
create policy comp_ler on public.comprovantes for select to authenticated
  using ((select eh_admin()) or jogador in (select id from public.jogadores where user_id = (select auth.uid())));
revoke all on public.comprovantes from anon;
revoke insert, update, delete on public.comprovantes from authenticated;
grant select on public.comprovantes to authenticated;

-- pasta privada dos arquivos: cada jogador só sobe na pasta dele; só ele e a coordenação veem
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 15728640, array['image/png','image/jpeg','image/jpg','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists comp_subir on storage.objects;
create policy comp_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and (storage.foldername(name))[1] in (select id::text from public.jogadores where user_id = (select auth.uid())));
drop policy if exists comp_ver on storage.objects;
create policy comp_ver on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and ((select public.eh_admin()) or (storage.foldername(name))[1] in (select id::text from public.jogadores where user_id = (select auth.uid()))));
drop policy if exists comp_apagar on storage.objects;
create policy comp_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'comprovantes' and ((select public.eh_admin()) or (storage.foldername(name))[1] in (select id::text from public.jogadores where user_id = (select auth.uid()))));

create or replace function public.enviar_comprovante(p_cobranca uuid, p_arquivo text, p_valor numeric, p_destino_ok boolean, p_data date, p_e2e text, p_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  j uuid; c cobrancas%rowtype; m text[] := '{}'; ok boolean; v_ano int;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select id into j from jogadores where user_id = auth.uid() and ativo and not pendente order by criado_em limit 1;
  if j is null then raise exception 'Sem permissão.'; end if;
  select * into c from cobrancas where id = p_cobranca;
  if not found then raise exception 'Cobrança não encontrada.'; end if;
  if c.tipo = 'inscricao' and not exists (select 1 from pagamentos where cobranca = c.id and jogador = j) then raise exception 'Faça a inscrição primeiro.'; end if;
  if p_arquivo is null or split_part(p_arquivo, '/', 1) <> j::text
     or not exists (select 1 from storage.objects where bucket_id = 'comprovantes' and name = p_arquivo) then
    raise exception 'Arquivo do comprovante não encontrado.';
  end if;
  if (select count(*) from comprovantes where jogador = j and cobranca = p_cobranca) >= 5 then
    raise exception 'Você já mandou vários comprovantes. Fale com a coordenação.';
  end if;
  if p_valor is null or abs(p_valor - c.valor) >= 0.01 then m := m || 'valor'; end if;
  if not coalesce(p_destino_ok, false) then m := m || 'destino'; end if;
  if p_data is null or p_data < c.criado_em::date or p_data > hoje then m := m || 'data'; end if;
  if p_e2e is null or p_e2e !~ '^E[0-9]{8}20[0-9]{10}[A-Za-z0-9]{11}$' then m := m || 'e2e';
  elsif exists (select 1 from comprovantes where e2e = p_e2e and jogador <> j) then m := m || 'repetido'; end if;
  if p_hash is not null and not ('repetido' = any(m)) and exists (select 1 from comprovantes where hash = p_hash and jogador <> j) then m := m || 'repetido'; end if;
  if c.titulo ilike 'anuidade%' then
    v_ano := coalesce(substring(c.titulo from '(20[0-9]{2})')::int, extract(year from coalesce(c.inicio, hoje))::int);
    if not exists (select 1 from temporada_resposta t where t.ano = v_ano and t.jogador = j and t.vai) then m := m || 'sim'; end if;
  end if;
  ok := cardinality(m) = 0;
  insert into comprovantes (cobranca, jogador, arquivo, valor, destino_ok, data_pix, e2e, hash, auto_ok, motivos, user_id)
  values (p_cobranca, j, p_arquivo, p_valor, coalesce(p_destino_ok, false), p_data, nullif(p_e2e, ''), p_hash, ok, m, auth.uid());
  insert into pagamentos (cobranca, jogador, status, informado_em, pago_em)
  values (p_cobranca, j, case when ok then 'pago' else 'informado' end, now(), case when ok then now() end)
  on conflict (cobranca, jogador) do update set
    status = case when pagamentos.status = 'pago' or ok then 'pago' else 'informado' end,
    informado_em = now(),
    pago_em = case when pagamentos.status = 'pago' then pagamentos.pago_em when ok then now() else null end;
  return jsonb_build_object('auto', ok, 'motivos', m);
end $$;
revoke all on function public.enviar_comprovante(uuid, text, numeric, boolean, date, text, text) from public, anon;
grant execute on function public.enviar_comprovante(uuid, text, numeric, boolean, date, text, text) to authenticated;
