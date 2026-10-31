package com.darululoom.portal.repo;

import com.darululoom.portal.domain.PushSubscription;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

    List<PushSubscription> findByUserIdIn(Collection<Long> userIds);

    @Transactional
    void deleteByEndpoint(String endpoint);

    @Transactional
    void deleteByUserIdAndEndpoint(Long userId, String endpoint);
}
