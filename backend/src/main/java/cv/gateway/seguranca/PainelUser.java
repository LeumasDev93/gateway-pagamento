package cv.gateway.seguranca;

import java.util.UUID;

/** companyId é null apenas para o gestor. */
public record PainelUser(UUID id, UUID companyId, String companyName, String role, String name, String email, boolean mustChange) {}
