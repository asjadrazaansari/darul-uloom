package com.darululoom.portal.security;

import com.darululoom.portal.common.ApiException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {

    private CurrentUser() {}

    public static AuthUser get() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !(a.getPrincipal() instanceof AuthUser u)) {
            throw ApiException.unauthorized("Please sign in");
        }
        return u;
    }

    /** name written into the activity log */
    public static String actor() {
        return get().displayName();
    }
}
