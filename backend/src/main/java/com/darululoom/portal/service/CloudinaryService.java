package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import jakarta.annotation.PostConstruct;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Stores uploaded documents on Cloudinary (private "authenticated" assets, so nobody can open them with just a link).
 * Uploads are signed with the API secret on the server; the browser never sees any Cloudinary key.
 * Files are shown through GET /api/admin/files/{id}, which downloads them from Cloudinary for the signed-in admin.
 *
 * Enabled only when CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are set;
 * otherwise files stay in the database exactly as before.
 */
@Service
public class CloudinaryService {

    private static final Logger LOG = LoggerFactory.getLogger(CloudinaryService.class);
    private static volatile CloudinaryService instance;

    @Value("${app.cloudinary.cloud-name:}")
    private String cloudName;
    @Value("${app.cloudinary.api-key:}")
    private String apiKey;
    @Value("${app.cloudinary.api-secret:}")
    private String apiSecret;
    @Value("${app.cloudinary.folder:darul-uloom}")
    private String folder;
    @Value("${app.security.require-strong-config:false}")
    private boolean strict;

    private final HttpClient http = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).connectTimeout(Duration.ofSeconds(15)).build();

    public record Stored(String publicId, String resourceType) {}

    /** a picture with a public delivery URL (website gallery) */
    public record PublicStored(String publicId, String url) {}

    @PostConstruct
    void init() {
        instance = this;
        if (!enabled() && strict) {
            throw new IllegalStateException("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are required: all documents and gallery pictures are stored on Cloudinary");
        }
        LOG.info("Cloudinary storage is {}", enabled() ? "ENABLED (folder " + folder + ")" : "NOT CONFIGURED — uploads will be refused until the 3 CLOUDINARY_* values are set");
    }

    public boolean enabled() {
        return !cloudName.isBlank() && !apiKey.isBlank() && !apiSecret.isBlank();
    }

    /** images → "image", PDF → "raw" (a raw public_id keeps its extension). */
    private static String resourceType(String contentType) {
        return contentType.startsWith("image/") ? "image" : "raw";
    }

    public Stored upload(byte[] bytes, String contentType, String fileName) {
        String rt = resourceType(contentType);
        String id = UUID.randomUUID().toString().replace("-", "");
        String publicId = folder + "/" + id + ("raw".equals(rt) ? ".pdf" : "");
        long ts = System.currentTimeMillis() / 1000;
        Map<String, String> signed = new TreeMap<>();
        signed.put("public_id", publicId);
        signed.put("timestamp", String.valueOf(ts));
        signed.put("type", "authenticated");

        String boundary = "----drlm" + UUID.randomUUID().toString().replace("-", "");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            for (Map.Entry<String, String> e : signed.entrySet()) field(out, boundary, e.getKey(), e.getValue());
            field(out, boundary, "api_key", apiKey);
            field(out, boundary, "signature", sign(signed));
            out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + id + "\"\r\nContent-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(bytes);
            out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));

            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.cloudinary.com/v1_1/" + cloudName + "/" + rt + "/upload"))
                .timeout(Duration.ofSeconds(60))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(out.toByteArray())).build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) {
                LOG.error("Cloudinary upload failed: HTTP {} {}", res.statusCode(), res.body());
                throw ApiException.bad("The file could not be saved to Cloudinary. Please try again.");
            }
            return new Stored(publicId, rt);
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            LOG.error("Cloudinary upload error", e);
            throw ApiException.bad("The file could not be saved to Cloudinary. Please try again.");
        }
    }

    /** Uploads a picture as a PUBLIC asset (type "upload") — used for the website gallery, which everyone may see. */
    public PublicStored uploadPublic(byte[] bytes, String contentType, String subFolder) {
        return uploadPublic(bytes, contentType, subFolder, UUID.randomUUID().toString().replace("-", ""));
    }

    /** Full public_id used by uploadPublic(..., name): folder/subFolder/name */
    public String publicIdFor(String subFolder, String name) {
        return folder + "/" + subFolder + "/" + name;
    }

    /** Same as above but with a fixed name, so the same picture always gets the same Cloudinary id. */
    public PublicStored uploadPublic(byte[] bytes, String contentType, String subFolder, String name) {
        String publicId = publicIdFor(subFolder, name);
        long ts = System.currentTimeMillis() / 1000;
        Map<String, String> signed = new TreeMap<>();
        signed.put("public_id", publicId);
        signed.put("timestamp", String.valueOf(ts));
        String boundary = "----drlm" + UUID.randomUUID().toString().replace("-", "");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            for (Map.Entry<String, String> e : signed.entrySet()) field(out, boundary, e.getKey(), e.getValue());
            field(out, boundary, "api_key", apiKey);
            field(out, boundary, "signature", sign(signed));
            out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"picture\"\r\nContent-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(bytes);
            out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.cloudinary.com/v1_1/" + cloudName + "/image/upload"))
                .timeout(Duration.ofSeconds(60))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(out.toByteArray())).build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) {
                LOG.error("Cloudinary upload failed: HTTP {} {}", res.statusCode(), res.body());
                throw ApiException.bad("The picture could not be saved to Cloudinary. Please try again.");
            }
            String url = new com.fasterxml.jackson.databind.ObjectMapper().readTree(res.body()).path("secure_url").asText("");
            if (url.isBlank()) throw ApiException.bad("Cloudinary did not return the picture link. Please try again.");
            return new PublicStored(publicId, url);
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            LOG.error("Cloudinary upload error", e);
            throw ApiException.bad("The picture could not be saved to Cloudinary. Please try again.");
        }
    }

    /** Downloads a private asset (signed request, valid for a few minutes). */
    public byte[] download(String publicId, String rt, String contentType) {
        long ts = System.currentTimeMillis() / 1000;
        Map<String, String> p = new TreeMap<>();
        p.put("public_id", publicId);
        p.put("timestamp", String.valueOf(ts));
        p.put("type", "authenticated");
        if ("image".equals(rt)) p.put("format", extension(contentType));
        StringBuilder q = new StringBuilder("api_key=" + apiKey + "&signature=" + sign(p));
        p.forEach((k, v) -> q.append('&').append(k).append('=').append(URLEncoder.encode(v, StandardCharsets.UTF_8)));
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.cloudinary.com/v1_1/" + cloudName + "/" + rt + "/download?" + q))
                .timeout(Duration.ofSeconds(60)).GET().build();
            HttpResponse<byte[]> res = http.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (res.statusCode() != 200) {
                LOG.error("Cloudinary download failed: HTTP {}", res.statusCode());
                throw ApiException.notFound("The file could not be loaded from Cloudinary");
            }
            return res.body();
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            LOG.error("Cloudinary download error", e);
            throw ApiException.notFound("The file could not be loaded from Cloudinary");
        }
    }

    /** Best effort — a failure here only leaves an orphan asset on Cloudinary, it never blocks the delete. */
    public static void destroyQuietly(String publicId, String rt) {
        destroyQuietly(publicId, rt, "authenticated");
    }

    public static void destroyQuietly(String publicId, String rt, String type) {
        CloudinaryService s = instance;
        if (s == null || !s.enabled() || publicId == null) return;
        try {
            Map<String, String> p = new TreeMap<>();
            p.put("public_id", publicId);
            p.put("timestamp", String.valueOf(System.currentTimeMillis() / 1000));
            p.put("type", type);
            String boundary = "----drlm" + UUID.randomUUID().toString().replace("-", "");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            for (Map.Entry<String, String> e : p.entrySet()) field(out, boundary, e.getKey(), e.getValue());
            field(out, boundary, "api_key", s.apiKey);
            field(out, boundary, "signature", s.sign(p));
            out.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.cloudinary.com/v1_1/" + s.cloudName + "/" + rt + "/destroy"))
                .timeout(Duration.ofSeconds(30)).header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(out.toByteArray())).build();
            s.http.send(req, HttpResponse.BodyHandlers.discarding());
        } catch (Exception e) {
            LOG.warn("Could not delete {} from Cloudinary: {}", publicId, e.toString());
        }
    }

    /** Cloudinary signature: sha1 of the sorted "k=v&k=v" string followed by the API secret. */
    private String sign(Map<String, String> sortedParams) {
        StringBuilder sb = new StringBuilder();
        sortedParams.forEach((k, v) -> {
            if (sb.length() > 0) sb.append('&');
            sb.append(k).append('=').append(v);
        });
        sb.append(apiSecret);
        try {
            byte[] d = MessageDigest.getInstance("SHA-1").digest(sb.toString().getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : d) hex.append(String.format("%02x", b));
            return hex.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static String extension(String contentType) {
        return switch (contentType) {
            case "image/png" -> "png";
            case "image/gif" -> "gif";
            case "image/webp" -> "webp";
            default -> "jpg";
        };
    }

    private static void field(ByteArrayOutputStream out, String boundary, String name, String value) throws java.io.IOException {
        out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + value + "\r\n").getBytes(StandardCharsets.UTF_8));
    }
}
