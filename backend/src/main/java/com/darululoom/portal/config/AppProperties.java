package com.darululoom.portal.config;

import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Jwt jwt = new Jwt();
    private Admin admin = new Admin();
    private Cors cors = new Cors();
    private Crypto crypto = new Crypto();
    private Security security = new Security();

    @Getter
    @Setter
    public static class Jwt {
        private String secret;
        private long expiryHours = 8;
    }

    @Getter
    @Setter
    public static class Admin {
        private String username = "admin";
        private String password = "admin@123";
    }

    @Getter
    @Setter
    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173");
    }

    @Getter
    @Setter
    public static class Crypto {
        /** base64 of 32 random bytes */
        private String key;
    }

    @Getter
    @Setter
    public static class Security {
        /** when true the server refuses to start with missing / weak secrets */
        private boolean requireStrongConfig = false;
    }
}
