package com.darululoom.portal.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.security.SecureRandom;
import java.util.Base64;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class FieldCryptoTest {

    @AfterEach
    void reset() {
        FieldCrypto.disable();
    }

    private static String newKey() {
        byte[] k = new byte[32];
        new SecureRandom().nextBytes(k);
        return Base64.getEncoder().encodeToString(k);
    }

    @Test
    void roundTripKeepsTheValueAndHidesIt() {
        FieldCrypto.configure(newKey());
        String enc = FieldCrypto.encrypt("123412341234");
        assertTrue(enc.startsWith(FieldCrypto.PREFIX));
        assertNotEquals("123412341234", enc);
        assertEquals("123412341234", FieldCrypto.decrypt(enc));
    }

    @Test
    void sameValueLooksDifferentEachTime() {
        FieldCrypto.configure(newKey());
        assertNotEquals(FieldCrypto.encrypt("ABCDE1234F"), FieldCrypto.encrypt("ABCDE1234F"));
    }

    @Test
    void plainValuesWrittenBeforeAKeyExistedStillRead() {
        FieldCrypto.configure(newKey());
        assertEquals("ABCDE1234F", FieldCrypto.decrypt("ABCDE1234F"));
    }

    @Test
    void wrongKeyOrTamperedDataIsRejected() {
        FieldCrypto.configure(newKey());
        String enc = FieldCrypto.encrypt("123412341234");
        FieldCrypto.configure(newKey());
        assertThrows(IllegalStateException.class, () -> FieldCrypto.decrypt(enc));
    }

    @Test
    void withoutAKeyValuesStayPlainAndNullsStayNull() {
        FieldCrypto.disable();
        assertEquals("x", FieldCrypto.encrypt("x"));
        assertNull(FieldCrypto.encrypt(null));
        assertNull(FieldCrypto.decrypt(null));
    }

    @Test
    void encryptedDataCannotBeReadWithoutTheKey() {
        FieldCrypto.configure(newKey());
        String enc = FieldCrypto.encrypt("123412341234");
        FieldCrypto.disable();
        assertThrows(IllegalStateException.class, () -> FieldCrypto.decrypt(enc));
    }

    @Test
    void aBadKeyIsRefused() {
        assertThrows(IllegalStateException.class, () -> FieldCrypto.configure("too-short"));
        assertThrows(IllegalStateException.class, () -> FieldCrypto.configure(Base64.getEncoder().encodeToString(new byte[16])));
    }
}
