package com.darululoom.portal.service;

import com.darululoom.portal.domain.PortalSetting;
import com.darululoom.portal.dto.Dtos.SettingsRequest;
import com.darululoom.portal.repo.PortalSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SettingsService {

    private final PortalSettingRepository repo;
    private final LogService log;

    @Transactional
    public PortalSetting get() {
        return repo.findById(1L).orElseGet(() -> repo.save(PortalSetting.defaults()));
    }

    @Transactional
    public PortalSetting update(SettingsRequest r, String actor) {
        PortalSetting s = get();
        s.setAlertDays(r.alertDays());
        s.setMessBudget(r.messBudget());
        s.setLeaveQuota(r.leaveQuota());
        log.log(actor, "Updated portal settings");
        return repo.save(s);
    }
}
