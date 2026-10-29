package com.darululoom.portal.repo;

import com.darululoom.portal.domain.Contact;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactRepository extends JpaRepository<Contact, Long> {
    List<Contact> findAllByOrderByIdDesc();

    boolean existsByMobile(String mobile);

    boolean existsByMobileAndIdNot(String mobile, Long id);
}
