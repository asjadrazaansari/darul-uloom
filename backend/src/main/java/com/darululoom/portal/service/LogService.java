package com.darululoom.portal.service;

import com.darululoom.portal.domain.ActivityLog;
import com.darululoom.portal.repo.ActivityLogRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class LogService {

    private final ActivityLogRepository repo;

    @Transactional
    public void log(String actor, String message) {
        ActivityLog l = new ActivityLog();
        l.setActor(actor);
        l.setMessage(message.length() > 500 ? message.substring(0, 500) : message);
        repo.save(l);
    }

    @Transactional(readOnly = true)
    public List<ActivityLog> recent() {
        return repo.findTop150ByOrderByLoggedAtDesc();
    }
}
