package com.darululoom.portal.repo;

import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AppUser;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByRole(Role role);

    java.util.List<AppUser> findByRoleAndActiveTrue(Role role);
}
