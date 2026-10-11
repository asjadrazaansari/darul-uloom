package com.darululoom.portal.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AccessModuleTest {

    @Test
    void everyModuleHasAUniqueKeyAndUniquePaths() {
        Set<String> keys = new HashSet<>();
        Set<String> paths = new HashSet<>();
        for (AccessModule m : AccessModule.values()) {
            assertTrue(keys.add(m.key().toLowerCase()), "duplicate key " + m.key());
            assertFalse(m.patterns().isEmpty());
            for (String p : m.patterns()) {
                assertTrue(p.startsWith("/api/admin/"), p);
                assertTrue(paths.add(p), "path belongs to two sections: " + p);
            }
        }
    }

    @Test
    void accessControlAndSettingsCanNeverBeGranted() {
        assertFalse(AccessModule.ofKey("access").isPresent());
        assertFalse(AccessModule.ofKey("settings").isPresent());
        assertFalse(AccessModule.ofKey("logs").isPresent());
        for (AccessModule m : AccessModule.values()) {
            for (String p : m.patterns()) {
                assertFalse(p.startsWith("/api/admin/access"), p);
                assertFalse(p.startsWith("/api/admin/settings"), p);
            }
        }
    }

    @Test
    void keysResolveByPageKeyOrEnumName() {
        assertEquals(AccessModule.STUDENT_LEAVES, AccessModule.ofKey("studentLeaves").orElseThrow());
        assertEquals(AccessModule.STUDENT_LEAVES, AccessModule.ofKey("STUDENT_LEAVES").orElseThrow());
        assertEquals(AccessModule.DAWAT_RECORD, AccessModule.ofKey(" dawatRecord ").orElseThrow());
        assertFalse(AccessModule.ofKey("nope").isPresent());
        assertFalse(AccessModule.ofKey(null).isPresent());
    }

    @Test
    void authoritiesAreDistinctForFullAndViewOnly() {
        assertEquals("ACCESS_STUDENTS", AccessModule.STUDENTS.fullAuthority());
        assertEquals("VIEW_STUDENTS", AccessModule.STUDENTS.viewAuthority());
    }
}
