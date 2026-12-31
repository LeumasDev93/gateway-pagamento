package cv.gateway.seguranca;

import java.util.UUID;

/** Integração de uma plataforma, já autenticada. */
public record ApiClient(UUID id, UUID companyId, String environment, String clientId, String secretHash, String signingKeyEnc) {}
