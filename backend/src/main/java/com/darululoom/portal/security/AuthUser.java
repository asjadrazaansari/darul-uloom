package com.darululoom.portal.security;

import com.darululoom.portal.common.Enums.Role;

/** The signed-in person, available from the SecurityContext. */
public record AuthUser(Long id, String username, Role role, Long teacherId, String displayName) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
