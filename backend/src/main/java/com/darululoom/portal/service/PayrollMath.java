package com.darululoom.portal.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Pure salary arithmetic (kept separate so it is easy to unit test). */
public final class PayrollMath {

    private PayrollMath() {}

    /** salary ÷ days in month × unpaid days, rounded to whole rupees and never more than the salary. */
    public static BigDecimal deduction(BigDecimal base, long unpaidDays, int daysInMonth) {
        if (base == null || unpaidDays <= 0 || daysInMonth <= 0) return BigDecimal.ZERO;
        long days = Math.min(unpaidDays, daysInMonth);
        BigDecimal d = base.multiply(BigDecimal.valueOf(days)).divide(BigDecimal.valueOf(daysInMonth), 0, RoundingMode.HALF_UP);
        return d.min(base);
    }

    public static BigDecimal net(BigDecimal base, BigDecimal leaveDeduction, BigDecimal bonus, BigDecimal otherDeduction) {
        return z(base).subtract(z(leaveDeduction)).add(z(bonus)).subtract(z(otherDeduction));
    }

    private static BigDecimal z(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
