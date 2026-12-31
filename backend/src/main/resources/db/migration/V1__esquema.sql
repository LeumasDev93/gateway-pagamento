CREATE TABLE companies (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  nif         text,
  email       text NOT NULL,
  phone       text,
  website     text,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Credenciais SISP de cada empresa, por ambiente (posAutCode cifrado com AES-256-GCM)
CREATE TABLE sisp_configs (
  company_id        uuid NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  environment       text NOT NULL CHECK (environment IN ('teste','producao')),
  pos_id            text NOT NULL,
  pos_aut_code_enc  text NOT NULL,
  merchant_id       text,
  init_url          text,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, environment)
);

-- GESTOR não tem empresa; ADMIN e LEITURA pertencem sempre a uma empresa
CREATE TABLE users (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       uuid REFERENCES companies(id) ON DELETE RESTRICT,
  role             text NOT NULL CHECK (role IN ('GESTOR','ADMIN','LEITURA')),
  name             text NOT NULL,
  email            text NOT NULL UNIQUE,
  password_hash    text NOT NULL,
  must_change      boolean NOT NULL DEFAULT false,
  active           boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CHECK ((role = 'GESTOR') = (company_id IS NULL))
);

-- Uma integração por plataforma da empresa (site, app, loja…)
CREATE TABLE api_clients (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name            text NOT NULL,
  environment     text NOT NULL CHECK (environment IN ('teste','producao')),
  client_id       text NOT NULL UNIQUE,
  secret_hash     text NOT NULL,
  signing_key_enc text NOT NULL,
  return_url      text NOT NULL,
  webhook_url     text,
  active          boolean NOT NULL DEFAULT true,
  last_used_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_clients_company_idx ON api_clients (company_id);

CREATE TABLE payments (
  reference            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id           uuid NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  api_client_id        uuid NOT NULL REFERENCES api_clients(id) ON DELETE RESTRICT,
  environment          text NOT NULL CHECK (environment IN ('teste','producao')),
  simulator            boolean NOT NULL DEFAULT false,
  status               text NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','PAGO','CANCELADO','EXPIRADO','FALHA')),
  amount               numeric(12,2) NOT NULL CHECK (amount > 0),
  currency             text NOT NULL DEFAULT 'CVE',
  description          text,
  merchant_ref         text NOT NULL,
  merchant_session     text,
  session_hash         text NOT NULL,
  sisp_ref             text NOT NULL UNIQUE,
  sisp_session         text NOT NULL,
  email                text NOT NULL,
  bill_addr_country    text NOT NULL,
  bill_addr_city       text NOT NULL,
  bill_addr_line1      text NOT NULL,
  bill_addr_post_code  text NOT NULL,
  phone_code           text,
  phone_number         text,
  message              text,
  message_type         text,
  sisp_transaction_id  text,
  clearing_period      text,
  message_id           text,
  pan_masked           text,
  client_receipt       text,
  raw_callback         jsonb,
  result_timestamp     text,
  paid_at              timestamptz,
  expires_at           timestamptz NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, environment, merchant_ref)
);
CREATE INDEX payments_company_idx ON payments (company_id, environment, created_at DESC);
CREATE INDEX payments_pending_idx ON payments (expires_at) WHERE status = 'PENDENTE';

CREATE TABLE webhook_deliveries (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       uuid NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  payment_ref      uuid NOT NULL REFERENCES payments(reference) ON DELETE RESTRICT,
  event            text NOT NULL,
  status           text NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','ENTREGUE','FALHOU')),
  attempts         integer NOT NULL DEFAULT 0,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  last_http_status integer,
  last_error       text,
  delivered_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX webhook_due_idx ON webhook_deliveries (next_attempt_at) WHERE status = 'PENDENTE';
CREATE INDEX webhook_payment_idx ON webhook_deliveries (payment_ref);

CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  company_id  uuid REFERENCES companies(id) ON DELETE SET NULL,
  action      text NOT NULL,
  detail      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_company_idx ON audit_log (company_id, created_at DESC);

CREATE TABLE rate_limits (
  key           text PRIMARY KEY,
  count         integer NOT NULL,
  window_start  timestamptz NOT NULL
);

-- Tokens de acesso da API e sessões do painel. Só se guarda o hash.
CREATE TABLE tokens (
  hash        text PRIMARY KEY,
  kind        text NOT NULL CHECK (kind IN ('API','PAINEL')),
  subject     uuid NOT NULL,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX tokens_subject_idx ON tokens (subject);
