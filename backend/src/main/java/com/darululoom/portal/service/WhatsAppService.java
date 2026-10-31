package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;
import static com.darululoom.portal.common.Txt.digits;

import com.darululoom.portal.config.AppProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * WhatsApp template messages through Fast2SMS  (GET https://www.fast2sms.com/dev/whatsapp).
 *
 * <ul>
 *   <li>Every message type ({@link Event}) is OFF until its Fast2SMS template id is configured — an unconfigured portal sends nothing.</li>
 *   <li>Automatic messages ({@link #notify}) never slow down or break the screen that triggered them: they are sent after the
 *       database transaction has committed, on a background thread, and every failure is only logged.</li>
 *   <li>The API key is never logged and never sent to the browser.</li>
 * </ul>
 */
@Service
public class WhatsAppService {

    private static final Logger LOG = LoggerFactory.getLogger(WhatsAppService.class);

    /** The messages the portal can send. {@code key} is the name used in the configuration (app.whatsapp.templates.&lt;key&gt;). */
    public enum Event {
        APPLICATION_RECEIVED("application-received", "Application submitted (v1_application_submitted)",
            "{{1}} student name, {{2}} programme, {{3}} application no.",
            "Dear {{1}}, Your application for {{2}} has been submitted successfully and is under review by the institution. Your application number is {{3}}. The Administration will contact you soon."),
        APPLICATION_APPROVED("application-approved", "Admission confirmed (v1_admission_confirmed)",
            "{{1}} student name, {{2}} programme, {{3}} student ID",
            "Dear {{1}}, Alhamdulillah, your admission for {{2}} has been CONFIRMED. Your Student ID is {{3}}. The office will contact you soon for further processes."),
        APPLICATION_DECLINED("application-declined", "Admission declined (v1_application_denied)",
            "{{1}} student name, {{2}} application no., {{3}} reason",
            "Dear {{1}}, We regret to inform you that your admission application (No. {{2}}) could not be approved at this time. Reason: {{3}}."),
        DONATION_PLEDGED("donation-pledged", "Donation pledge received (website form)",
            "{{1}} donor name, {{2}} amount, {{3}} purpose, {{4}} reference no.",
            "Dear {{1}}, We have noted your pledge of ₹{{2}} towards {{3}}. Your reference number is {{4}}. Please quote it when you hand over the amount. May Allah accept your contribution and reward you abundantly."),
        DONATION_RECEIVED("donation-received", "Donation received (v1_donation_collected)",
            "{{1}} donor name, {{2}} amount, {{3}} purpose, {{4}} reference no.",
            "Dear {{1}}, Alhamdulillah, your donation of ₹{{2}} towards {{3}} has been collected successfully. Your Reference Number is {{4}}."),
        DAWAT_REQUESTED("dawat-requested", "Dawat request submitted from the website (v2_dawat_request_submitted)",
            "{{1}} name, {{2}} dawat purpose (Fatiha, Quran Khwani …), {{3}} request no.",
            "Dear {{1}}, Your Dawat request for {{2}} has been submitted successfully. The office will contact you soon. Your Reference Number is {{3}}."),
        DAWAT_ACCEPTED("dawat-accepted", "Dawat accepted (v2_dawat_accepted)",
            "{{1}} name, {{2}} dawat purpose (Fatiha, Quran Khwani …), {{3}} amount (Hadiya), {{4}} reference no.",
            "Dear {{1}}, Alhamdulillah, your Dawat for {{2}} has been accepted. We acknowledge your Hadiya of ₹{{3}}. Your Reference Number is {{4}}."),
        SADQA_REQUESTED("sadqa-requested", "Sadqa Box request received (website form)",
            "{{1}} name, {{2}} request no.",
            "Dear {{1}}, Your Sadqa Box request has been received successfully. Your Request Number is {{2}}. The office will contact you soon."),
        SADQA_APPROVED("sadqa-approved", "Sadqa Box request approved",
            "{{1}} name, {{2}} number of boxes, {{3}} request no.",
            "Dear {{1}}, Alhamdulillah, your request for {{2}} Sadqa Box(es) (Request No. {{3}}) has been approved. The box will be delivered to you soon."),
        SADQA_DELIVERED("sadqa-delivered", "Sadqa Box delivered",
            "{{1}} name, {{2}} box no(s).",
            "Dear {{1}}, Alhamdulillah, Sadqa Box No. {{2}} has been delivered to you. May Allah accept your sadaqah."),
        SADQA_COLLECTED("sadqa-collected", "Sadqa Box collection recorded (v1_sadqa_box)",
            "{{1}} box holder name, {{2}} amount, {{3}} box no., {{4}} place (House, Shop …)",
            "Dear {{1}}, Alhamdulillah, ₹{{2}} has been collected from Sadqa Box No. {{3}}, installed at your {{4}}."),
        STUDENT_ABSENT("student-absent", "Student absent today (optional, off unless a template is set)",
            "{{1}} student name, {{2}} date",
            "Assalamu alaikum. {{1}} was marked absent at Darul Uloom on {{2}}. If this is unexpected, please contact the office.");

        public final String key;
        public final String label;
        public final String variables;
        public final String sampleText;

        Event(String key, String label, String variables, String sampleText) {
            this.key = key;
            this.label = label;
            this.variables = variables;
            this.sampleText = sampleText;
        }

        public static Event byKey(String key) {
            return Arrays.stream(values()).filter(e -> e.key.equals(key)).findFirst().orElse(null);
        }

        /** how many {{n}} placeholders the sample text has */
        public int variableCount() {
            int n = 0;
            while (sampleText.contains("{{" + (n + 1) + "}}")) n++;
            return n;
        }
    }

    public record Result(boolean ok, String message, String requestId) {}

    public record EventStatus(String key, String label, String variables, String sampleText, boolean templateSet) {}

    public record Status(boolean enabled, boolean credentialsSet, List<EventStatus> events) {}

    private final AppProperties props;
    private final LogService log;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    /** small fixed pool: a burst of attendance messages is queued, never opens hundreds of connections */
    private final ExecutorService pool = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "whatsapp-sender");
        t.setDaemon(true);
        return t;
    });

    public WhatsAppService(AppProperties props, LogService log) {
        this.props = props;
        this.log = log;
    }

    @PreDestroy
    void stop() {
        pool.shutdown();
    }

    /* ------------------------------------------------------------------ */
    /*  configuration                                                      */
    /* ------------------------------------------------------------------ */

    private AppProperties.Whatsapp cfg() {
        return props.getWhatsapp();
    }

    private boolean credentialsSet() {
        return !blank(cfg().getApiKey()) && !blank(cfg().getPhoneNumberId());
    }

    private Long templateId(Event e) {
        String v = cfg().getTemplates().get(e.key);
        // application.yml may not list a newer message type: fall back to the environment variable FAST2SMS_WA_TPL_<KEY>
        if (blank(v)) v = System.getenv("FAST2SMS_WA_TPL_" + e.key.toUpperCase().replace('-', '_'));
        if (blank(v)) return null;
        try {
            return Long.parseLong(v.trim());
        } catch (NumberFormatException ex) {
            LOG.warn("WhatsApp template id for '{}' is not a number — message type stays off", e.key);
            return null;
        }
    }

    public Status status() {
        List<EventStatus> list = new ArrayList<>();
        for (Event e : Event.values()) {
            list.add(new EventStatus(e.key, e.label, e.variables, e.sampleText, templateId(e) != null));
        }
        return new Status(cfg().isEnabled(), credentialsSet(), list);
    }

    /* ------------------------------------------------------------------ */
    /*  helpers                                                            */
    /* ------------------------------------------------------------------ */

    /** the 10-digit Indian mobile (6–9…), or null when the text is not one */
    static String normalizeMobile(String raw) {
        String d = digits(raw);
        if (d.length() > 10) d = d.substring(d.length() - 10);
        return d.matches("[6-9]\\d{9}") ? d : null;
    }

    /** the first of the given numbers that is a valid 10-digit Indian mobile (null when none is) — used for "student, else parents" */
    public static String pickMobile(String... candidates) {
        for (String c : candidates) {
            if (normalizeMobile(c) != null) return c;
        }
        return null;
    }

    /**
     * WhatsApp / Fast2SMS: values are joined with "|", so a "|" inside a value would shift every following value;
     * line breaks, tabs and empty values are rejected by WhatsApp.
     */
    static String cleanVariable(String v) {
        String s = v == null ? "" : v.replaceAll("[\\r\\n\\t|]+", " ").replaceAll(" {2,}", " ").trim();
        if (s.isEmpty()) return "-";
        return s.length() > 120 ? s.substring(0, 117) + "..." : s;
    }

    static String joinVariables(List<String> vars) {
        List<String> out = new ArrayList<>();
        for (String v : vars) out.add(cleanVariable(v));
        return String.join("|", out);
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }

    private static String maskMobile(String m) {
        return "******" + m.substring(6);
    }

    /* ------------------------------------------------------------------ */
    /*  sending                                                            */
    /* ------------------------------------------------------------------ */

    /**
     * Automatic message. Quietly does nothing when WhatsApp is off, the template is not set or the number is not a valid mobile.
     * Inside a transaction the message goes out only after a successful commit (a rolled-back save sends nothing).
     */
    public void notify(Event event, String mobile, String... vars) {
        try {
            if (!cfg().isEnabled() || !credentialsSet()) return;
            Long tpl = templateId(event);
            String to = normalizeMobile(mobile);
            if (tpl == null || to == null) return;
            List<String> values = Arrays.asList(vars);
            Runnable job = () -> pool.execute(() -> deliver(event, tpl, to, values));
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        job.run();
                    }
                });
            } else {
                job.run();
            }
        } catch (RuntimeException ex) {
            // a WhatsApp problem must never break admissions, donations or attendance
            LOG.warn("WhatsApp '{}' could not be queued: {}", event.key, ex.toString());
        }
    }

    private void deliver(Event event, Long tpl, String to, List<String> values) {
        Result r = call(tpl, to, values, event.key);
        String line = "WhatsApp " + event.key + " → " + maskMobile(to) + (r.ok() ? " sent" : " FAILED: " + r.message());
        try {
            log.log("WhatsApp", line);
        } catch (RuntimeException ex) {
            LOG.warn("{} (activity log write failed: {})", line, ex.toString());
        }
    }

    /** Sends right now and returns what Fast2SMS answered — used by the admin "test message" button. */
    public Result sendNow(Event event, String mobile, List<String> vars) {
        if (!cfg().isEnabled()) return new Result(false, "WhatsApp is switched off (FAST2SMS_WA_ENABLED=false)", null);
        if (!credentialsSet()) return new Result(false, "FAST2SMS_API_KEY and FAST2SMS_WA_PHONE_NUMBER_ID are not set on the server", null);
        Long tpl = templateId(event);
        if (tpl == null) return new Result(false, "No template id is set for \"" + event.label + "\"", null);
        String to = normalizeMobile(mobile);
        if (to == null) return new Result(false, "Enter a valid 10-digit mobile number", null);
        Result r = call(tpl, to, vars, event.key);
        try {
            log.log("WhatsApp", "WhatsApp test " + event.key + " → " + maskMobile(to) + (r.ok() ? " sent" : " FAILED: " + r.message()));
        } catch (RuntimeException ex) {
            LOG.warn("activity log write failed: {}", ex.toString());
        }
        return r;
    }

    private Result call(Long tpl, String to, List<String> values, String udf) {
        try {
            StringBuilder url = new StringBuilder(cfg().getBaseUrl().replaceAll("/+$", ""))
                .append("/dev/whatsapp?message_id=").append(tpl)
                .append("&phone_number_id=").append(enc(cfg().getPhoneNumberId().trim()))
                .append("&numbers=").append(to);
            if (values != null && !values.isEmpty()) url.append("&variables_values=").append(enc(joinVariables(values)));
            url.append("&udf1=").append(enc(udf));

            HttpRequest req = HttpRequest.newBuilder(URI.create(url.toString()))
                .timeout(Duration.ofSeconds(15))
                .header("authorization", cfg().getApiKey().trim())
                .GET()
                .build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());

            String msg = "HTTP " + res.statusCode();
            String requestId = null;
            boolean ok = false;
            try {
                JsonNode n = json.readTree(res.body());
                if (n.hasNonNull("message")) msg = n.get("message").isTextual() ? n.get("message").asText() : n.get("message").toString();
                if (n.hasNonNull("request_id")) requestId = n.get("request_id").asText();
                // Fast2SMS answers {"status":true,...} (older routes use "return":true)
                ok = res.statusCode() / 100 == 2 && (n.path("status").asBoolean(false) || n.path("return").asBoolean(false));
            } catch (Exception parse) {
                ok = false; // not JSON → treat as failure, never as success
            }
            if (!ok) LOG.warn("WhatsApp '{}' rejected: {}", udf, msg);
            return new Result(ok, msg, requestId);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            return new Result(false, "Interrupted", null);
        } catch (Exception ex) {
            LOG.warn("WhatsApp '{}' could not be sent: {}", udf, ex.toString());
            return new Result(false, "Could not reach Fast2SMS", null);
        }
    }
}
