package com.darululoom.portal.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class TxtTest {

    @Test
    void namesAreMaskedForPublicPages() {
        assertEquals("M****** A****", Txt.maskName("Mohammad Ahmed"));
        assertEquals("A", Txt.maskName("A"));
        assertEquals("", Txt.maskName("  "));
        assertEquals("", Txt.maskName(null));
    }

    @Test
    void mobileNumbersMatchIgnoringFormatting() {
        assertTrue(Txt.sameMobile("98765 43210", "9876543210"));
        assertTrue(Txt.sameMobile("+91 9876543210", "9876543210"));
        assertFalse(Txt.sameMobile("9876543211", "9876543210"));
        assertFalse(Txt.sameMobile("12345", "12345"));
        assertFalse(Txt.sameMobile(null, "9876543210"));
        assertFalse(Txt.sameMobile("9876543210", null));
    }
}
