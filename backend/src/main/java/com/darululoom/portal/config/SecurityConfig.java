package com.darululoom.portal.config;

import com.darululoom.portal.repo.AccessGrantRepository;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.security.AccessModule;
import com.darululoom.portal.security.AuditFilter;
import com.darululoom.portal.security.BodyLimitFilter;
import com.darululoom.portal.security.JwtAuthFilter;
import com.darululoom.portal.security.JwtService;
import com.darululoom.portal.security.PublicRateLimitFilter;
import com.darululoom.portal.security.RequestIdFilter;
import com.darululoom.portal.service.LogService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final AppProperties props;
    private final JwtService jwtService;
    private final AppUserRepository users;
    private final AccessGrantRepository accessGrants;
    private final LogService logService;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(c -> c.disable()) // stateless JWT API in the Authorization header — no cookies, so no CSRF surface
            .cors(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(h -> h
                .frameOptions(f -> f.deny())
                .contentTypeOptions(Customizer.withDefaults())
                .referrerPolicy(r -> r.policy(ReferrerPolicy.NO_REFERRER))
                .httpStrictTransportSecurity(s -> s.includeSubDomains(true).maxAgeInSeconds(31_536_000))
                .contentSecurityPolicy(c -> c.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
                .permissionsPolicy(p -> p.policy("geolocation=(), camera=(), microphone=(), payment=()")))
            .authorizeHttpRequests(a -> {
                a.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll();
                a.requestMatchers("/api/public/**", "/api/auth/login", "/actuator/health", "/error").permitAll();

                // Order matters — the first rule that matches wins.
                // 1) access control itself is ADMIN ONLY and is never grantable
                a.requestMatchers("/api/admin/access/**").hasRole("ADMIN");
                // 2) read-only helpers every granted person needs to open a page (settings values, uploaded files)
                a.requestMatchers(HttpMethod.GET, "/api/admin/settings").access(AccessModule.adminOrAnyGrant());
                a.requestMatchers(HttpMethod.GET, "/api/admin/files/**").hasAnyAuthority(
                    "ROLE_ADMIN",
                    AccessModule.APPLICATIONS.fullAuthority(), AccessModule.APPLICATIONS.viewAuthority(),
                    AccessModule.STUDENTS.fullAuthority(), AccessModule.STUDENTS.viewAuthority(),
                    AccessModule.TEACHERS.fullAuthority(), AccessModule.TEACHERS.viewAuthority(),
                    AccessModule.SUPPORT_STAFF.fullAuthority(), AccessModule.SUPPORT_STAFF.viewAuthority(),
                    AccessModule.DOCUMENTS.fullAuthority(), AccessModule.DOCUMENTS.viewAuthority());
                // 3) one rule pair per section: GET = admin, "view only" or "full"; anything else = admin or "full"
                for (AccessModule m : AccessModule.values()) {
                    String[] paths = m.patterns().toArray(new String[0]);
                    a.requestMatchers(HttpMethod.GET, paths).hasAnyAuthority("ROLE_ADMIN", m.fullAuthority(), m.viewAuthority());
                    a.requestMatchers(paths).hasAnyAuthority("ROLE_ADMIN", m.fullAuthority());
                }
                // 4) everything else under /api/admin (settings changes, activity log, ...) stays admin-only
                a.requestMatchers("/api/admin/**").hasRole("ADMIN");
                a.requestMatchers("/api/teacher/**").hasRole("TEACHER");
                a.requestMatchers("/api/auth/**").authenticated();
                a.anyRequest().denyAll();
            })
            .exceptionHandling(e -> e
                .authenticationEntryPoint((req, res, ex) -> {
                    res.setStatus(401);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"status\":401,\"message\":\"Please sign in\"}");
                })
                .accessDeniedHandler((req, res, ex) -> {
                    res.setStatus(403);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"status\":403,\"message\":\"You are not allowed to do this\"}");
                }))
            // order: request id (for logs) → body size → public rate limit → JWT
            .addFilterBefore(new RequestIdFilter(), UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(new BodyLimitFilter(), UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(new PublicRateLimitFilter(), UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(new JwtAuthFilter(jwtService, users, accessGrants), UsernamePasswordAuthenticationFilter.class)
            // after JWT: writes a generic activity line for any successful change that has no line of its own
            .addFilterAfter(new AuditFilter(logService), JwtAuthFilter.class);
        return http.build();
    }

    /**
     * Sign-in is done by AuthService + JWT, not by Spring's own username/password login. Without this bean Spring Boot
     * creates a throw-away "user" with a random password and prints "Using generated security password" in the log.
     * This one never finds anybody, so no hidden account exists and the warning disappears.
     */
    @Bean
    public UserDetailsService noBuiltInUsers() {
        return username -> {
            throw new UsernameNotFoundException("Sign-in is handled by the portal, not by Spring's default user");
        };
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(10);
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration c = new CorsConfiguration();
        c.setAllowedOrigins(props.getCors().getAllowedOrigins());
        c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        c.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        c.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource s = new UrlBasedCorsConfigurationSource();
        s.registerCorsConfiguration("/api/**", c);
        return s;
    }
}
