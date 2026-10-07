package com.darululoom.portal.web;

import com.darululoom.portal.domain.GalleryImage;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.GalleryService;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/** Admin only: pictures of the public Gallery page. The website reads them from GET /api/public/gallery. */
@RestController
@RequestMapping("/api/admin/gallery")
@RequiredArgsConstructor
public class AdminGalleryController {

    private final GalleryService gallery;

    @GetMapping
    public List<GalleryImage> list() {
        return gallery.list();
    }

    /** multipart/form-data: <b>title</b>, <b>category</b>, <b>file</b> (a picture, up to 10 MB). */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public GalleryImage add(@RequestParam String title, @RequestParam String category, @RequestParam("file") MultipartFile file) {
        return gallery.add(title, category, file, CurrentUser.actor());
    }

    @PutMapping("/{id}")
    public GalleryImage update(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return gallery.update(id, body.get("title"), body.get("category"), CurrentUser.actor());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        gallery.delete(id, CurrentUser.actor());
    }
}
