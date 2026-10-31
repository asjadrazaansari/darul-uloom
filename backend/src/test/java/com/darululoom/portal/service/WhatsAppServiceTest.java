package com.darululoom.portal.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import com.darululoom.portal.service.WhatsAppService.Event;
import java.util.List;
import org.junit.jupiter.api.Test;

class WhatsAppServiceTest {

    @Test
    void mobileIsReducedToTenDigitsOrRejected() {
        assertEquals("9876543210", WhatsAppService.normalizeMobile("+91 98765-43210"));
        assertEquals("9876543210", WhatsAppService.normalizeMobile("09876543210"));
        assertNull(WhatsAppService.normalizeMobile("12345"));
        assertNull(WhatsAppService.normalizeMobile("5876543210")); // Indian mobiles start with 6-9
        assertNull(WhatsAppService.normalizeMobile(null));
    }

    @Test
    void studentNumberFirstThenParents() {
        assertEquals("9876543210", WhatsAppService.pickMobile("9876543210", "9123456780", "9000000001"));
        assertEquals("9123456780", WhatsAppService.pickMobile("", "9123456780", "9000000001"));
        assertEquals("9123456780", WhatsAppService.pickMobile("12345", "9123456780", null));
        assertEquals("9000000001", WhatsAppService.pickMobile(null, "", "9000000001"));
        assertNull(WhatsAppService.pickMobile(null, "", "123"));
    }

    @Test
    void variablesCannotBreakThePipeSeparatedList() {
        assertEquals("a b", WhatsAppService.cleanVariable("a|b"));
        assertEquals("line one line two", WhatsAppService.cleanVariable("line one\n\nline two"));
        assertEquals("-", WhatsAppService.cleanVariable("   "));
        assertEquals("-", WhatsAppService.cleanVariable(null));
        assertEquals("Ahmed|DRLM-2026-000001|Hifz", WhatsAppService.joinVariables(List.of("Ahmed", "DRLM-2026-000001", "Hifz")));
        assertEquals("Ahmed|-|Hifz", WhatsAppService.joinVariables(List.of("Ahmed", "", "Hifz")));
    }

    @Test
    void everyEventHasUniqueKeyAndMatchingSampleText() {
        for (Event e : Event.values()) {
            assertNotNull(Event.byKey(e.key));
            assertEquals(e, Event.byKey(e.key));
        }
        assertEquals(3, Event.APPLICATION_RECEIVED.variableCount());
        assertEquals(2, Event.STUDENT_ABSENT.variableCount());
        assertEquals(3, Event.APPLICATION_APPROVED.variableCount());
        assertEquals(4, Event.DONATION_PLEDGED.variableCount());
        assertEquals(4, Event.DONATION_RECEIVED.variableCount());
        assertEquals(4, Event.SADQA_COLLECTED.variableCount());
        assertEquals(2, Event.SADQA_REQUESTED.variableCount());
        assertEquals(3, Event.SADQA_APPROVED.variableCount());
        assertEquals(2, Event.SADQA_DELIVERED.variableCount());
        assertEquals(3, Event.DAWAT_REQUESTED.variableCount());
        assertEquals(4, Event.DAWAT_ACCEPTED.variableCount());
        assertNull(Event.byKey("nope"));
    }
}
