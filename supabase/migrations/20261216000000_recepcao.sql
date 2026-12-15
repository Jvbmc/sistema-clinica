-- Etapa 1: a recepção pode recusar um pedido de vínculo (a conta continua sem ver a ficha).
create policy "recepção recusa pedido de vínculo" on pedidos_vinculo for delete to authenticated
  using (meu_papel() = 'recepcao');
