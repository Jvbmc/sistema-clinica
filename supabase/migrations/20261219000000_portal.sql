-- Etapa 4: o paciente só cancela consulta que ainda não começou.
create or replace function cancelar_consulta(p_agendamento uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update agendamentos set status = 'cancelado'
  where id = p_agendamento and paciente_id = meu_paciente_id() and status = 'agendado' and inicio > now();
  if not found then
    raise exception 'Consulta não encontrada ou não pode mais ser cancelada.' using errcode = '42501';
  end if;
end $$;
