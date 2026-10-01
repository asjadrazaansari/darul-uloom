package com.darululoom.portal.security;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.darululoom.portal.common.ApiException;
import org.junit.jupiter.api.Test;

class LoginThrottleTest {

    @Test
    void locksAfterFiveWrongPasswordsForTheSameUserAndIp() {
        LoginThrottle t = new LoginThrottle();
        for (int i = 0; i < 5; i++) {
            assertDoesNotThrow(() -> t.check("1.1.1.1", "admin"));
            t.fail("1.1.1.1", "admin");
        }
        assertThrows(ApiException.class, () -> t.check("1.1.1.1", "admin"));
    }

    @Test
    void aStrangerCannotLockTheRealAdminOutFromAnotherAddress() {
        LoginThrottle t = new LoginThrottle();
        for (int i = 0; i < 5; i++) t.fail("6.6.6.6", "admin");
        assertThrows(ApiException.class, () -> t.check("6.6.6.6", "admin"));
        assertDoesNotThrow(() -> t.check("2.2.2.2", "admin"));
    }

    @Test
    void otherUsersOnTheSameIpAreNotAffectedByOneLock() {
        LoginThrottle t = new LoginThrottle();
        for (int i = 0; i < 5; i++) t.fail("1.1.1.1", "admin");
        assertDoesNotThrow(() -> t.check("1.1.1.1", "teacher1"));
    }

    @Test
    void aSuccessfulSignInClearsTheCounter() {
        LoginThrottle t = new LoginThrottle();
        for (int i = 0; i < 4; i++) t.fail("1.1.1.1", "admin");
        t.success("1.1.1.1", "admin");
        t.fail("1.1.1.1", "admin");
        assertDoesNotThrow(() -> t.check("1.1.1.1", "admin"));
    }

    @Test
    void oneIpTryingManyUsernamesGetsLockedToo() {
        LoginThrottle t = new LoginThrottle();
        for (int i = 0; i < 20; i++) {
            final String user = "user" + i;
            assertDoesNotThrow(() -> t.check("9.9.9.9", user));
            t.fail("9.9.9.9", user);
        }
        assertThrows(ApiException.class, () -> t.check("9.9.9.9", "brand-new-user"));
    }
}
