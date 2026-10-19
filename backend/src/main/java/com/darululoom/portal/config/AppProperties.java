package com.darululoom.portal.config;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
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
    private Whatsapp whatsapp = new Whatsapp();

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

    /** Fast2SMS WhatsApp (template messages). Nothing is sent until the key, the number id and a template id are set. */
    @Getter
    @Setter
    public static class Whatsapp {
        private boolean enabled = true;
        /** Fast2SMS dev API key (never write it in a file that is committed) */
        private String apiKey = "";
        /** WABA phone number id (Fast2SMS panel -> WhatsApp -> Manager, or the "Get WABA & Template Details" API) */
        private String phoneNumberId = "";
        private String baseUrl = "https://www.fast2sms.com";
        /** event key -> Fast2SMS template message_id (kept as text so an empty value is simply "off") */
        private Map<String, String> templates = new HashMap<>();
    }
}
