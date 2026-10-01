package com.darululoom.portal.service;

import com.darululoom.portal.domain.SequenceCounter;
import com.darululoom.portal.repo.SequenceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SequenceService {

    private final SequenceRepository repo;

    /** Next number of a counter. The row is locked, so two requests can never get the same number. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public long next(String name) {
        SequenceCounter c = repo.lockByName(name).orElseGet(() -> new SequenceCounter(name, 0L));
        c.setCounterValue(c.getCounterValue() + 1);
        repo.save(c);
        return c.getCounterValue();
    }
}
