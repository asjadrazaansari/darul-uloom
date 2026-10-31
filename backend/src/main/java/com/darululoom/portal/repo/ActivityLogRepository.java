package com.darululoom.portal.repo;

import com.darululoom.portal.common.Enums.LogKind;
import com.darululoom.portal.domain.ActivityLog;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long>, JpaSpecificationExecutor<ActivityLog> {

    List<ActivityLog> findTop150ByOrderByLoggedAtDesc();

    /** per person: [userId, how many lines of this kind] */
    @Query("select l.userId, count(l) from ActivityLog l where l.kind = :kind and l.userId is not null group by l.userId")
    List<Object[]> countByUser(@Param("kind") LogKind kind);

    /** per person: [userId, how many changes were made through access the admin gave] */
    @Query("select l.userId, count(l) from ActivityLog l where l.kind = :kind and l.viaGrant = true and l.userId is not null group by l.userId")
    List<Object[]> countViaAccessByUser(@Param("kind") LogKind kind);

    /** per person: [userId, time of the latest line] — failed sign-ins do not count as being active */
    @Query("select l.userId, max(l.loggedAt) from ActivityLog l where l.userId is not null and l.kind <> :skip group by l.userId")
    List<Object[]> lastSeenByUser(@Param("skip") LogKind skip);

    Optional<ActivityLog> findFirstByUserIdAndKindOrderByLoggedAtDescIdDesc(Long userId, LogKind kind);

    /* ---- one-time tagging of lines written before tracking existed (see ActivityLogBackfill) ---- */

    @Modifying
    @Transactional
    @Query("update ActivityLog l set l.kind = :kind where l.kind is null and l.message = :message")
    int backfillSignIns(@Param("kind") LogKind kind, @Param("message") String message);

    @Modifying
    @Transactional
    @Query("update ActivityLog l set l.kind = :kind where l.kind is null and l.actor in :actors")
    int backfillSystem(@Param("kind") LogKind kind, @Param("actors") Collection<String> actors);

    @Modifying
    @Transactional
    @Query("update ActivityLog l set l.kind = :kind where l.kind is null")
    int backfillChanges(@Param("kind") LogKind kind);
}
