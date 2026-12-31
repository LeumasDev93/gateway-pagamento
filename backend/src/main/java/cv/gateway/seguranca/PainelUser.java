package cv.gateway.seguranca;

import java.util.UUID;

/** companyId é null apenas para o gestor. sso: entrou pelo Portal 360, sem palavra-passe do gateway. */
public record PainelUser(UUID id, UUID companyId, String companyName, String role, String name, String email, boolean mustChange, boolean sso) {}
