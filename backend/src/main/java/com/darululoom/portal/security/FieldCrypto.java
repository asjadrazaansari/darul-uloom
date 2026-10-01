package com.darululoom.portal.security;

import com.darululoom.portal.config.AppProperties;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * AES-256-GCM encryption of sensitive columns (Aadhaar, PAN) so a stolen database dump or backup is unreadable.
 * Stored as "enc:v1:" + base64(iv || ciphertext+tag) with a fresh random IV for every value.
 * Values without the prefix are read as-is (data written before a key was configured).
 * Losing the key means losing these values — keep a copy of DATA_ENCRYPTION_KEY somewhere safe.
 */
@Component
public class FieldCrypto {

    private static final Logger LOG = LoggerFactory.getLogger(FieldCrypto.class);
    public static final String PREFIX = "enc:v1:";
    private static final SecureRandom RNG = new SecureRandom();
    private static volatile SecretKeySpec key;

    public FieldCrypto(AppProperties props) {
        String k = props.getCrypto().getKey();
        if (k == null || k.isBlank()) {
            if (props.getSecurity().isRequireStrongConfig()) {
                throw new IllegalStateException("DATA_ENCRYPTION_KEY must be set (base64 of 32 random bytes: openssl rand -base64 32)");
            }
            key = null;
            LOG.warn("DATA_ENCRYPTION_KEY is not set — Aadhaar / PAN are stored WITHOUT encryption. Fine for testing, not for real data.");
        } else {
            configure(k);
        }
    }

    public static void configure(String base64Key) {
        byte[] b;
        try {
            b = Base64.getDecoder().decode(base64Key.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("DATA_ENCRYPTION_KEY is not valid base64", e);
        }
        if (b.length != 32) throw new IllegalStateException("DATA_ENCRYPTION_KEY must decode to exactly 32 bytes");
        key = new SecretKeySpec(b, "AES");
    }

    /** for tests */
    public static void disable() {
        key = null;
    }

    public static String encrypt(String plain) {
        if (plain == null || key == null) return plain;
        try {
            byte[] iv = new byte[12];
            RNG.nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
            byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] out = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, out, 0, iv.length);
            System.arraycopy(ct, 0, out, iv.length, ct.length);
            return PREFIX + Base64.getEncoder().encodeToString(out);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Encryption failed", e);
        }
    }

    public static String decrypt(String stored) {
        if (stored == null || !stored.startsWith(PREFIX)) return stored;
        if (key == null) throw new IllegalStateException("Encrypted data found but DATA_ENCRYPTION_KEY is not set");
        try {
            byte[] all = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, all, 0, 12));
            return new String(c.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException | IndexOutOfBoundsException e) {
            throw new IllegalStateException("Could not decrypt a stored value — wrong DATA_ENCRYPTION_KEY or corrupted data", e);
        }
    }
}
