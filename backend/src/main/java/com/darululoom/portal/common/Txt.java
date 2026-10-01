package com.darululoom.portal.common;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.stream.Collectors;

/** Tiny null-safe helpers. */
public final class Txt {

    private Txt() {}

    public static String nz(String s) {
        return s == null ? "" : s;
    }

    public static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    public static String trim(String s) {
        return s == null ? null : s.trim();
    }

    public static String pad(long n, int width) {
        return String.format("%0" + width + "d", n);
    }

    public static BigDecimal money(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    /** only the digits of a text */
    public static String digits(String s) {
        return s == null ? "" : s.replaceAll("\\D", "");
    }

    /** true only when both are the same 10-digit mobile number (spaces, +91-style noise ignored) */
    public static boolean sameMobile(String a, String b) {
        String x = digits(a);
        String y = digits(b);
        if (x.length() > 10) x = x.substring(x.length() - 10);
        if (y.length() > 10) y = y.substring(y.length() - 10);
        return x.length() == 10 && x.equals(y);
    }

    /** "Mohammad Ahmed" → "M****** A****" — used on public pages so a stranger never sees a full name. */
    public static String maskName(String name) {
        if (blank(name)) return "";
        return Arrays.stream(name.trim().split("\\s+"))
            .map(w -> w.length() <= 1 ? w : w.charAt(0) + "*".repeat(Math.min(w.length() - 1, 6)))
            .collect(Collectors.joining(" "));
    }
}
