package com.gw.share.common.util;

import static org.junit.jupiter.api.Assertions.*;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class VaultPasswordEncryptorTest {
    private final String uuid = UUID.randomUUID().toString();
    private final VaultPasswordEncryptor cipher = createCipher();

    private VaultPasswordEncryptor createCipher() {
        byte[] key = new byte[64];
        new SecureRandom().nextBytes(key);
        return new VaultPasswordEncryptor(Base64.getEncoder().encodeToString(key));
    }

    @Test
    void roundTripsExactTextAndUsesFreshIv() {
        for (String password : new String[]{"", "  암호\n🤔  ", "a".repeat(4000)}) {
            String encrypted = cipher.encrypt(42, uuid, password);
            assertNotEquals(encrypted, cipher.encrypt(42, uuid, password));
            assertEquals(password, cipher.decrypt(42, uuid, encrypted));
        }
    }

    @Test
    void readsPostgresMigrationVector() {
        // PostgreSQL 15의 tb_vlt_crd_encrypt.sql로 만든 합성 데이터다.
        byte[] bytes = new byte[64];
        for (int i = 0; i < bytes.length; i++) {
            bytes[i] = (byte) i;
        }
        var reader = new VaultPasswordEncryptor(Base64.getEncoder().encodeToString(bytes));
        String jwe = "eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2Q0JDLUhTNTEyIn0..4tZWInyYWiU5d7bSOc4vCw."
                + "7jKRPlp0tytdoRVlFflqoZDbM4AY_Bz97gppV8FAUwdbLNaWKHE8UW6TCA9Uhgv78nd2ql9pur7PMZt5CW6SGD2U2D-5Tbu1RSB2d7tLcgs."
                + "L5OibP_aXjR78lv8NHJwFWvFE2jsJZb3b9xzrHDP530";
        assertEquals("  가나다  ", reader.decrypt(7L, "10000000-0000-0000-0000-000000000001", jwe));
    }

    @Test
    void rejectsInvalidKeyOrWrongContextAndCorruption() {
        String encrypted = cipher.encrypt(42, uuid, "example");
        assertThrows(IllegalStateException.class, () -> new VaultPasswordEncryptor(""));
        assertThrows(IllegalStateException.class, () -> new VaultPasswordEncryptor("%%%"));
        assertThrows(IllegalStateException.class, () -> createCipher().decrypt(42, uuid, encrypted));
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(43, uuid, encrypted));
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(42, UUID.randomUUID().toString(), encrypted));
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(42, uuid, "legacy"));
        int i = encrypted.lastIndexOf('.') + 1;
        String changed = encrypted.substring(0, i) + (encrypted.charAt(i) == 'A' ? 'B' : 'A') + encrypted.substring(i + 1);
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(42, uuid, changed));
    }
}
