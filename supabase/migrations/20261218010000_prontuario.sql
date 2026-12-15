-- Etapa 3: busca no CID-10, assinatura com hora do servidor, adendo e conclusão da consulta.

create extension if not exists unaccent with schema extensions;

-- Busca por código (com ou sem ponto) ou por parte da descrição, sem diferenciar acentos.
create function buscar_cid(termo text) returns setof cid10
language sql stable set search_path = public as $$
  with t as (select trim(termo) as bruto, replace(upper(trim(termo)), '.', '') as codigo)
  select c.* from cid10 c, t
  where length(t.bruto) >= 2
    and (replace(c.codigo, '.', '') like t.codigo || '%'
         or extensions.unaccent('extensions.unaccent', c.descricao)
            ilike '%' || extensions.unaccent('extensions.unaccent', t.bruto) || '%')
  order by replace(c.codigo, '.', '') like t.codigo || '%' desc,
           extensions.unaccent('extensions.unaccent', c.descricao)
             ilike extensions.unaccent('extensions.unaccent', t.bruto) || '%' desc,
           length(c.descricao), c.codigo
  limit 20
$$;

-- A hora da assinatura é sempre a do servidor; o cliente só pede para assinar.
-- (Só para usuários do app: o seed grava histórico com datas passadas e roda sem auth.uid().)
-- O adendo só corrige um atendimento assinado do mesmo paciente (e visível para quem escreve).
create function prepara_atendimento() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and new.assinado_em is not null and (tg_op = 'INSERT' or old.assinado_em is null) then
    new.assinado_em := now();
  end if;
  if tg_op = 'INSERT' and new.adendo_de is not null and not exists (
    select 1 from atendimentos a
    where a.id = new.adendo_de and a.paciente_id = new.paciente_id and a.assinado_em is not null
  ) then
    raise exception 'Adendo precisa apontar para um atendimento assinado do mesmo paciente.' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger prepara_atendimento before insert or update on atendimentos
for each row execute function prepara_atendimento();

-- Assinar o atendimento conclui a consulta.
create function atendimento_assinado() returns trigger
language plpgsql as $$
begin
  if new.assinado_em is not null and new.adendo_de is null and new.agendamento_id is not null then
    update agendamentos set status = 'concluido'
    where id = new.agendamento_id and status in ('aguardando', 'em_atendimento');
  end if;
  return null;
end $$;

create trigger atendimento_assinado after insert or update of assinado_em on atendimentos
for each row execute function atendimento_assinado();
