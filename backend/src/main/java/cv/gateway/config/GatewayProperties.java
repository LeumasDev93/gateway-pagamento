package cv.gateway.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("gateway")
public record GatewayProperties(
        @NotBlank String appUrl,
        @NotBlank String encryptionKey,
        @NotBlank @Size(min = 32) String painelKey,
        String gestorEmail,
        String gestorPassword,
        boolean permitirUrlLocal) {

    public GatewayProperties {
        appUrl = appUrl == null ? null : appUrl.strip().replaceAll("/+$", "");
    }
}
