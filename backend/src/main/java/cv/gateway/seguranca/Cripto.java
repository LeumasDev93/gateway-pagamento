package cv.gateway.seguranca;

import cv.gateway.config.GatewayProperties;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

@Component
public class Cripto {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final SecretKeySpec key;

    public Cripto(GatewayProperties props) {
        byte[] raw = Base64.getDecoder().decode(props.encryptionKey().strip());
        if (raw.length != 32) throw new IllegalStateException("ENCRYPTION_KEY deve ter 32 bytes em base64.");
        key = new SecretKeySpec(raw, "AES");
    }

    /** AES-256-GCM: iv(12) + dados + tag(16), em base64. */
    public String encrypt(String plain) {
        try {
            byte[] iv = bytes(12);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
            byte[] data = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] out = Arrays.copyOf(iv, iv.length + data.length);
            System.arraycopy(data, 0, out, iv.length, data.length);
            return Base64.getEncoder().encodeToString(out);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public String decrypt(String value) {
        try {
            byte[] in = Base64.getDecoder().decode(value);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, in, 0, 12));
            return new String(c.doFinal(in, 12, in.length - 12), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Não foi possível decifrar: a ENCRYPTION_KEY mudou?", e);
        }
    }

    public static byte[] bytes(int n) {
        byte[] b = new byte[n];
        RANDOM.nextBytes(b);
        return b;
    }

    public static String token(int n) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes(n));
    }

    public static String hex(int n) {
        return HexFormat.of().withUpperCase().formatHex(bytes(n));
    }

    public static byte[] digest(String algorithm, String v) {
        try {
            return MessageDigest.getInstance(algorithm).digest(v.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public static String sha256(String v) {
        return HexFormat.of().formatHex(digest("SHA-256", v));
    }

    public static String hmac(String key, String v) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(v.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Comparação em tempo constante. */
    public static boolean equal(String a, String b) {
        return a != null && b != null && MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}
