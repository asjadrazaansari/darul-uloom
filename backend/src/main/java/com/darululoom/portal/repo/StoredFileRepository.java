package com.darululoom.portal.repo;

import com.darululoom.portal.domain.StoredFile;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface StoredFileRepository extends JpaRepository<StoredFile, Long> {

    /**
     * ids of admin-uploaded files still kept inside the database (no Cloudinary address yet) — ids only, so no file bytes are loaded.
     * Files that ship with the project (cloudResourceType = 'local') stay in the database on purpose.
     */
    @Query("select f.id from StoredFile f where f.cloudPublicId is null and (f.cloudResourceType is null or f.cloudResourceType <> 'local') order by f.id")
    List<Long> legacyIds();
}
