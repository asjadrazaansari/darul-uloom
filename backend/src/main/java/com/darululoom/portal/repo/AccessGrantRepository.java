package com.darululoom.portal.repo;

import com.darululoom.portal.domain.AccessGrant;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccessGrantRepository extends JpaRepository<AccessGrant, Long> {

    @Query("select g from AccessGrant g where g.userId = :uid and g.revokedAt is null and g.startsAt <= :now "
        + "and (g.expiresAt is null or g.expiresAt > :now)")
    List<AccessGrant> findActive(@Param("uid") Long userId, @Param("now") LocalDateTime now);

    /** everyone who holds a running grant for one section (module = lower-case key or enum name) */
    @Query("select distinct g.userId from AccessGrant g where lower(g.module) in :mods and g.revokedAt is null "
        + "and g.startsAt <= :now and (g.expiresAt is null or g.expiresAt > :now)")
    List<Long> findActiveHolderIds(@Param("mods") java.util.Collection<String> modules, @Param("now") LocalDateTime now);

    List<AccessGrant> findTop500ByOrderByCreatedAtDescIdDesc();

    List<AccessGrant> findByUserIdAndRevokedAtIsNull(Long userId);
}
