package com.darululoom.portal.security;

/** Turns a browser's User-Agent text into something a person can read, e.g. "Chrome · Android". */
public final class Devices {

    private Devices() {}

    public static String describe(String ua) {
        if (ua == null || ua.isBlank()) return null;
        String browser;
        if (ua.contains("Edg/") || ua.contains("EdgA/") || ua.contains("EdgiOS/")) browser = "Edge";
        else if (ua.contains("OPR/") || ua.contains("Opera")) browser = "Opera";
        else if (ua.contains("SamsungBrowser")) browser = "Samsung Browser";
        else if (ua.contains("Firefox/") || ua.contains("FxiOS/")) browser = "Firefox";
        else if (ua.contains("Chrome/") || ua.contains("CriOS/")) browser = "Chrome";
        else if (ua.contains("Safari/")) browser = "Safari";
        else browser = "Browser";

        // order matters: Android and iPhone user agents also contain "Linux" / "Mac OS X"
        String os = null;
        if (ua.contains("Android")) os = "Android";
        else if (ua.contains("iPhone") || ua.contains("iPad") || ua.contains("iPod")) os = "iOS";
        else if (ua.contains("Windows")) os = "Windows";
        else if (ua.contains("CrOS")) os = "ChromeOS";
        else if (ua.contains("Macintosh") || ua.contains("Mac OS X")) os = "macOS";
        else if (ua.contains("Linux")) os = "Linux";
        return os == null ? browser : browser + " \u00b7 " + os;
    }
}
