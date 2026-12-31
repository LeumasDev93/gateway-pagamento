-- Idioma da página de pagamento do SISP, por empresa e ambiente
ALTER TABLE sisp_configs ADD COLUMN language text NOT NULL DEFAULT 'pt' CHECK (language IN ('pt', 'en'));
