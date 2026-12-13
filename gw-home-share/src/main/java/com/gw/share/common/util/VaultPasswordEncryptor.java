package com.gw.share.common.util;

import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Component;

@Component
@Lazy
public class VaultPasswordEncryptor {

    private final SecretKey key;
    private final String keyId;
    private final JwtParser parser;

    public VaultPasswordEncryptor(@Value("${vault.encryption-key}") String encoded) {
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException ex) {
            throw invalidKey();
        }
        try {
            if (bytes.length != 64 || !Base64.getEncoder().encodeToString(bytes).equals(encoded)) {
                throw invalidKey();
            }
            key = new SecretKeySpec(bytes, "AES");
            keyId = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            parser = Jwts.parser().decryptWith(key).build();
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        } finally {
            Arrays.fill(bytes, (byte) 0);
        }
    }

    // 키가 다른 서버에서 기존 금고에 새 암호문을 섞지 않도록 식별한다.
    public String keyId() {
        return keyId;
    }

    // 소유자와 자격증명 UUID도 함께 인증하고 매번 무작위 IV를 사용한다.
    public String encrypt(long owner, String uuid, String password) {
        byte[] content = (context(owner, uuid) + password).getBytes(StandardCharsets.UTF_8);
        try {
            return Jwts.builder().content(content).encryptWith(key, Jwts.ENC.A256CBC_HS512).compact();
        } finally {
            Arrays.fill(content, (byte) 0);
        }
    }

    // SQL 전환 도구와 앱이 사용하는 두 보호 헤더 순서만 허용한다.
    public String decrypt(long owner, String uuid, String encrypted) {
        try {
            if (!encrypted.startsWith("eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2Q0JDLUhTNTEyIn0..")
                    && !encrypted.startsWith("eyJlbmMiOiJBMjU2Q0JDLUhTNTEyIiwiYWxnIjoiZGlyIn0..")) {
                throw new IllegalArgumentException();
            }
            byte[] bytes = parser.parseEncryptedContent(encrypted).getPayload();
            try {
                String payload = new String(bytes, StandardCharsets.UTF_8);
                String prefix = context(owner, uuid);
                if (!payload.startsWith(prefix)) {
                    throw new IllegalArgumentException();
                }
                return payload.substring(prefix.length());
            } finally {
                Arrays.fill(bytes, (byte) 0);
            }
        } catch (RuntimeException ex) {
            // 파서 오류에 포함될 수 있는 입력값을 예외 체인에 남기지 않는다.
            throw new IllegalStateException("자격증명 복호화 검증에 실패했습니다.");
        }
    }

    private static String context(long owner, String uuid) {
        return "gw-vault:v1:" + owner + ":" + UUID.fromString(uuid) + "\n";
    }

    private static IllegalStateException invalidKey() {
        return new IllegalStateException("VAULT_ENCRYPTION_KEY는 임의의 64바이트를 Base64로 인코딩한 값이어야 합니다.");
    }
}
