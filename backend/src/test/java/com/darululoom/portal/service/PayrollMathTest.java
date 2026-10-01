package com.darululoom.portal.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PayrollMathTest {

    private static void assertMoney(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "expected " + expected + " but was " + actual);
    }

    @Test
    void deductsProRataForUnpaidDays() {
        assertMoney("2000", PayrollMath.deduction(new BigDecimal("30000"), 2, 30));
        assertMoney("1000", PayrollMath.deduction(new BigDecimal("18000"), 1, 18));
    }

    @Test
    void roundsToWholeRupees() {
        // 18000 / 31 * 1 = 580.645… → 581
        assertMoney("581", PayrollMath.deduction(new BigDecimal("18000"), 1, 31));
    }

    @Test
    void noDeductionWithoutUnpaidDays() {
        assertMoney("0", PayrollMath.deduction(new BigDecimal("18000"), 0, 30));
        assertMoney("0", PayrollMath.deduction(null, 3, 30));
    }

    @Test
    void neverDeductsMoreThanTheSalary() {
        assertMoney("18000", PayrollMath.deduction(new BigDecimal("18000"), 99, 30));
    }

    @Test
    void netAddsBonusAndSubtractsDeductions() {
        BigDecimal net = PayrollMath.net(new BigDecimal("20000"), new BigDecimal("2000"), new BigDecimal("1500"), new BigDecimal("500"));
        assertMoney("19000", net);
        assertMoney("20000", PayrollMath.net(new BigDecimal("20000"), null, null, null));
    }
}
