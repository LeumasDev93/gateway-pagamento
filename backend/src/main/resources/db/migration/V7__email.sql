-- Envio de emails pelo Resend: palavras-passe provisórias. A chave fica cifrada com AES-256-GCM.
ALTER TABLE settings
  ADD COLUMN email_from      text,
  ADD COLUMN resend_key_enc  text;
