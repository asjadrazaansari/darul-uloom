package com.darululoom.portal.security;

import com.darululoom.portal.config.AppProperties;
import com.darululoom.portal.domain.AppUser;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Date;
import java.util.Set;
import javax.crypto.SecretKey;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class JwtService {

    /** Values that were once published in this project — never acceptable. */
    private static final Set<String> KNOWN_WEAK = Set.of("change-this-secret-before-going-live-0123456789");

    private final AppProperties props;
    private SecretKey key;

    @PostConstruct
    void init() {
        String secret = props.getJwt().getSecret();
        boolean strict = props.getSecurity().isRequireStrongConfig();

        if (secret == null || secret.isBlank()) {
            if (strict) throw new IllegalStateException("JWT_SECRET must be set (at least 32 random characters)");
            byte[] random = new byte[48];
            new SecureRandom().nextBytes(random);
            key = Keys.hmacShaKeyFor(Base64.getEncoder().encode(random));
            log.warn("JWT_SECRET is not set — using a random secret. Everyone is signed out whenever the server restarts. "
                + "Set JWT_SECRET (openssl rand -base64 48) for real use.");
            return;
        }
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) throw new IllegalStateException("JWT_SECRET must be at least 32 characters long");
        if (KNOWN_WEAK.contains(secret)) throw new IllegalStateException("JWT_SECRET is a published example value — generate your own");
        key = Keys.hmacShaKeyFor(bytes);
    }

    public String generate(AppUser user, Long teacherId, String displayName) {
        Instant now = Instant.now();
        return Jwts.builder()
            .subject(user.getUsername())
            .claim("role", user.getRole().name())
            .claim("tid", teacherId)
            .claim("name", displayName)
            .issuedAt(Date.from(now))
            .expiration(Date.from(now.plus(props.getJwt().getExpiryHours(), ChronoUnit.HOURS)))
            .signWith(key)
            .compact();
    }

    public Claims parse(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }
}
