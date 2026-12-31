-- Uma integração eliminada deixa de aparecer e de funcionar, mas fica guardada:
-- os pagamentos que criou continuam a apontar para ela.
ALTER TABLE api_clients ADD COLUMN deleted_at timestamptz;
