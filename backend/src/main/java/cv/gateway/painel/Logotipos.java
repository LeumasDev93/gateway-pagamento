package cv.gateway.painel;

import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.Cripto;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** Logótipo de cada empresa. Guardado na base de dados e servido publicamente: é o que o cliente vê no checkout. */
@RestController
public class Logotipos {
    /** Só uma proteção contra ficheiros absurdos: o painel reduz a imagem antes de a enviar. */
    static final int MAXIMO = 8 * 1024 * 1024;
    private final JdbcClient db;

    public Logotipos(JdbcClient db) {
        this.db = db;
    }

    /** Só aceita PNG, JPEG e WebP, reconhecidos pelos primeiros bytes e não pelo nome do ficheiro. SVG fica de fora: pode trazer código. */
    static String tipo(byte[] b) {
        if (b.length > 8 && (b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b.length > 3 && (b[0] & 0xff) == 0xff && (b[1] & 0xff) == 0xd8 && (b[2] & 0xff) == 0xff) return "image/jpeg";
        if (b.length > 12 && new String(b, 0, 4, StandardCharsets.US_ASCII).equals("RIFF") && new String(b, 8, 4, StandardCharsets.US_ASCII).equals("WEBP")) return "image/webp";
        return null;
    }

    /** Guarda a imagem enviada em base64. Não faz nada se vier vazia. */
    public boolean guardar(UUID company, String base64) {
        if (base64 == null || base64.isBlank()) return false;
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(base64.strip());
        } catch (IllegalArgumentException e) {
            throw new GatewayException(400, "O logótipo não é uma imagem válida.");
        }
        if (bytes.length > MAXIMO) throw new GatewayException(400, "O logótipo é demasiado grande. Escolha uma imagem com menos de 8 MB.");
        String tipo = tipo(bytes);
        if (tipo == null) throw new GatewayException(400, "O logótipo tem de ser uma imagem PNG, JPEG ou WebP.");
        if (db.sql("UPDATE companies SET logo = :l, logo_type = :t WHERE id = :id").param("l", bytes).param("t", tipo).param("id", company).update() == 0)
            throw new GatewayException(404, "Empresa não encontrada.");
        return true;
    }

    public void remover(UUID company) {
        if (db.sql("UPDATE companies SET logo = NULL, logo_type = NULL WHERE id = :id").param("id", company).update() == 0)
            throw new GatewayException(404, "Empresa não encontrada.");
    }

    record Imagem(byte[] logo, String logoType) {}

    @GetMapping("/logos/{id}")
    ResponseEntity<byte[]> ver(@PathVariable UUID id, @RequestHeader(value = "If-None-Match", required = false) String conhecido) {
        Imagem i = db.sql("SELECT logo, logo_type FROM companies WHERE id = :id AND logo IS NOT NULL").param("id", id).query(Imagem.class).optional()
                .orElseThrow(() -> new GatewayException(404, "Sem logótipo."));
        // O browser volta a perguntar sempre, mas só recebe a imagem de novo se ela mudou
        String etag = "\"" + Cripto.sha256(Base64.getEncoder().encodeToString(i.logo())).substring(0, 32) + "\"";
        var cache = CacheControl.maxAge(0, TimeUnit.SECONDS).mustRevalidate().cachePublic();
        if (etag.equals(conhecido)) return ResponseEntity.status(304).eTag(etag).cacheControl(cache).build();
        return ResponseEntity.ok().eTag(etag).cacheControl(cache).header("X-Content-Type-Options", "nosniff").contentType(MediaType.parseMediaType(i.logoType())).body(i.logo());
    }
}
