-- cortesia: a coordenação dispensa o pagamento (aparece escrito CORTESIA)
alter table public.pagamentos drop constraint if exists pagamentos_status_check;
alter table public.pagamentos add constraint pagamentos_status_check check (status = any (array['pendente'::text, 'informado'::text, 'pago'::text, 'cortesia'::text]));
