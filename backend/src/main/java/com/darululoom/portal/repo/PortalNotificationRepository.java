package com.darululoom.portal.repo;

import com.darululoom.portal.domain.PortalNotification;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface PortalNotificationRepository extends JpaRepository<PortalNotification, Long> {

    /** newest first. {@code everything} = the admin (sees every section); otherwise only the sections in {@code mods} (lower-case keys, never empty). */
    @Query("select n from PortalNotification n where n.userId = :uid and (:everything = true or lower(n.module) in :mods) "
        + "order by n.createdAt desc, n.id desc")
    List<PortalNotification> feed(@Param("uid") Long userId, @Param("everything") boolean everything, @Param("mods") Collection<String> mods, Pageable page);

    @Query("select count(n) from PortalNotification n where n.userId = :uid and n.readAt is null and (:everything = true or lower(n.module) in :mods)")
    long unread(@Param("uid") Long userId, @Param("everything") boolean everything, @Param("mods") Collection<String> mods);

    @Transactional
    @Modifying
    @Query("update PortalNotification n set n.readAt = :now where n.userId = :uid and n.id = :id and n.readAt is null")
    int markRead(@Param("uid") Long userId, @Param("id") Long id, @Param("now") LocalDateTime now);

    @Transactional
    @Modifying
    @Query("update PortalNotification n set n.readAt = :now where n.userId = :uid and n.readAt is null and (:everything = true or lower(n.module) in :mods)")
    int markAllRead(@Param("uid") Long userId, @Param("everything") boolean everything, @Param("mods") Collection<String> mods, @Param("now") LocalDateTime now);

    @Transactional
    @Modifying
    @Query("delete from PortalNotification n where n.createdAt < :before")
    int purge(@Param("before") LocalDateTime before);
}
