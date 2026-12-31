-- Logótipo de cada empresa: aparece no painel da empresa, na lista do gestor e no checkout.
ALTER TABLE companies
  ADD COLUMN logo       bytea,
  ADD COLUMN logo_type  text;
