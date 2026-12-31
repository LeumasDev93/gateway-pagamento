-- Configuração do gateway feita no portal pelo gestor (uma única linha)
CREATE TABLE settings (
  id          boolean PRIMARY KEY DEFAULT true CHECK (id),
  public_url  text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
