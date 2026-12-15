-- Etapa 2: registrar a triagem já coloca o paciente na fila do médico, na mesma transação.
create function triagem_concluida() returns trigger
language plpgsql as $$
begin
  update agendamentos set status = 'aguardando'
  where id = new.agendamento_id and status in ('chegou', 'em_triagem');
  return null;
end $$;

create trigger triagem_concluida after insert on triagens
for each row execute function triagem_concluida();
