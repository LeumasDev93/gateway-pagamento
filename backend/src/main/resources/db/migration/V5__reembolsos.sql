-- Reembolso total de um pagamento pago, pedido no painel e confirmado pelo SISP
ALTER TABLE payments DROP CONSTRAINT payments_status_check;
ALTER TABLE payments ADD CONSTRAINT payments_status_check CHECK (status IN ('PENDENTE','PAGO','CANCELADO','EXPIRADO','FALHA','REEMBOLSADO'));
ALTER TABLE payments ADD COLUMN refunded_at timestamptz;

CREATE TABLE refunds (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_ref          uuid NOT NULL REFERENCES payments(reference) ON DELETE RESTRICT,
  company_id           uuid NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  user_id              uuid REFERENCES users(id) ON DELETE SET NULL,
  amount               numeric(12,2) NOT NULL CHECK (amount > 0),
  status               text NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','CONCLUIDO','FALHA','CANCELADO')),
  sisp_session         text NOT NULL,
  token_hash           text NOT NULL,
  message              text,
  message_type         text,
  sisp_transaction_id  text,
  clearing_period      text,
  raw_callback         jsonb,
  expires_at           timestamptz NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  finished_at          timestamptz
);
-- Só um pedido em curso por pagamento
CREATE UNIQUE INDEX refunds_pending_idx ON refunds (payment_ref) WHERE status = 'PENDENTE';
CREATE INDEX refunds_payment_idx ON refunds (payment_ref, created_at DESC);
