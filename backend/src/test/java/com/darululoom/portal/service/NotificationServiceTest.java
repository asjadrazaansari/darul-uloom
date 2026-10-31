package com.darululoom.portal.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.repo.AccessGrantRepository;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.repo.PortalNotificationRepository;
import com.darululoom.portal.security.AccessModule;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;

class NotificationServiceTest {

    private static AppUser user(long id, Role role, boolean active) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setRole(role);
        u.setActive(active);
        return u;
    }

    @Test
    void goesToTheAdminAndOnlyToActiveStaffHoldingThatSection() {
        PortalNotificationRepository repo = mock(PortalNotificationRepository.class);
        AccessGrantRepository grants = mock(AccessGrantRepository.class);
        AppUserRepository users = mock(AppUserRepository.class);
        NotificationService svc = new NotificationService(repo, grants, users, mock(WebPushService.class), mock(PlatformTransactionManager.class));

        when(users.findByRoleAndActiveTrue(Role.ADMIN)).thenReturn(List.of(user(1, Role.ADMIN, true)));
        // teachers 10 and 11 hold the section right now, 12 is a deactivated login
        when(grants.findActiveHolderIds(anyCollection(), any(LocalDateTime.class))).thenReturn(List.of(10L, 11L, 12L));
        when(users.findAllById(anyList())).thenReturn(List.of(user(10, Role.TEACHER, true), user(11, Role.TEACHER, true), user(12, Role.TEACHER, false)));

        Set<Long> to = svc.recipients(AccessModule.APPLICATIONS, LocalDateTime.now());
        assertEquals(Set.of(1L, 10L, 11L), to);
    }

    @Test
    void adminAloneWhenNobodyHoldsTheSection() {
        PortalNotificationRepository repo = mock(PortalNotificationRepository.class);
        AccessGrantRepository grants = mock(AccessGrantRepository.class);
        AppUserRepository users = mock(AppUserRepository.class);
        NotificationService svc = new NotificationService(repo, grants, users, mock(WebPushService.class), mock(PlatformTransactionManager.class));

        when(users.findByRoleAndActiveTrue(Role.ADMIN)).thenReturn(List.of(user(1, Role.ADMIN, true)));
        when(grants.findActiveHolderIds(anyCollection(), any(LocalDateTime.class))).thenReturn(List.of());

        assertEquals(Set.of(1L), svc.recipients(AccessModule.DAWAT_RECORD, LocalDateTime.now()));
    }
}
