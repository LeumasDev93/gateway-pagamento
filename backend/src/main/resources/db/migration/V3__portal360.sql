-- Portal 360: entrada do gestor (SSO) e monitorização. As chaves ficam cifradas com AES-256-GCM.
ALTER TABLE settings ALTER COLUMN public_url DROP NOT NULL;
ALTER TABLE settings
  ADD COLUMN portal_url         text,
  ADD COLUMN portal_app_painel  text,
  ADD COLUMN portal_app_api     text,
  ADD COLUMN chave_painel_enc   text,
  ADD COLUMN chave_api_enc      text;

-- Sessão aberta pelo Portal 360: não depende da palavra-passe do gateway
ALTER TABLE tokens ADD COLUMN sso boolean NOT NULL DEFAULT false;
