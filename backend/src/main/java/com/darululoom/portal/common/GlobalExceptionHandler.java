package com.darululoom.portal.common;

import jakarta.validation.ConstraintViolationException;
import java.time.DateTimeException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * One place that turns every failure into the same JSON shape:
 * { timestamp, status, message, errors{field:message}, errorId }.
 * Rules: never show stack traces, SQL, class names or file paths to the client; a 5xx carries an
 * errorId (same as the X-Request-Id header) so the exact log entry can be found.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    public record ErrorBody(Instant timestamp, int status, String message, Map<String, String> errors, String errorId) {}

    private static String rid() {
        String r = MDC.get("rid");
        return r != null ? r : UUID.randomUUID().toString().substring(0, 8);
    }

    private ResponseEntity<ErrorBody> build(HttpStatus s, String msg, Map<String, String> errors) {
        String id = s.is5xxServerError() ? rid() : null;
        return ResponseEntity.status(s).body(new ErrorBody(Instant.now(), s.value(), msg, errors, id));
    }

    /* ---------- our own business errors ---------- */

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ErrorBody> api(ApiException e) {
        return build(e.getStatus(), e.getMessage(), null);
    }

    /* ---------- bad input ---------- */

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorBody> invalid(MethodArgumentNotValidException e) {
        Map<String, String> errors = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f -> errors.putIfAbsent(f.getField(), f.getDefaultMessage()));
        String first = errors.isEmpty() ? "Invalid request" : errors.values().iterator().next();
        return build(HttpStatus.BAD_REQUEST, first, errors);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorBody> constraint(ConstraintViolationException e) {
        return build(HttpStatus.BAD_REQUEST, "Some fields are invalid", null);
    }

    /** Bean-validation failure that only surfaces when the transaction commits. */
    @ExceptionHandler(TransactionSystemException.class)
    public ResponseEntity<ErrorBody> transaction(TransactionSystemException e) {
        if (e.getRootCause() instanceof ConstraintViolationException) return build(HttpStatus.BAD_REQUEST, "Some fields are invalid", null);
        log.error("Transaction failed", e);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong. Please try again.", null);
    }

    @ExceptionHandler({
        HttpMessageNotReadableException.class,
        MethodArgumentTypeMismatchException.class,
        ServletRequestBindingException.class,
        MissingServletRequestPartException.class,
        MultipartException.class,
        DateTimeException.class
    })
    public ResponseEntity<ErrorBody> badRequest(Exception e) {
        return build(HttpStatus.BAD_REQUEST, "Malformed or incomplete request", null);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorBody> tooBig(MaxUploadSizeExceededException e) {
        return build(HttpStatus.PAYLOAD_TOO_LARGE, "Uploaded file is too large", null);
    }

    /* ---------- wrong URL / method / format ---------- */

    @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
    public ResponseEntity<ErrorBody> notFound(Exception e) {
        return build(HttpStatus.NOT_FOUND, "Not found", null);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorBody> method(HttpRequestMethodNotSupportedException e) {
        return build(HttpStatus.METHOD_NOT_ALLOWED, "This method is not allowed here", null);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ErrorBody> mediaType(HttpMediaTypeNotSupportedException e) {
        return build(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported content type", null);
    }

    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    public ResponseEntity<ErrorBody> notAcceptable(HttpMediaTypeNotAcceptableException e) {
        return build(HttpStatus.NOT_ACCEPTABLE, "Not acceptable", null);
    }

    /* ---------- security ---------- */

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorBody> denied(AccessDeniedException e) {
        return build(HttpStatus.FORBIDDEN, "You are not allowed to do this", null);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ErrorBody> unauthenticated(AuthenticationException e) {
        return build(HttpStatus.UNAUTHORIZED, "Please sign in", null);
    }

    /* ---------- database ---------- */

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorBody> integrity(DataIntegrityViolationException e) {
        log.warn("Data integrity violation: {}", e.getMostSpecificCause().getMessage()); // detail stays in the log only
        return build(HttpStatus.CONFLICT, "This record already exists or is still in use", null);
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ErrorBody> optimistic(ObjectOptimisticLockingFailureException e) {
        return build(HttpStatus.CONFLICT, "Someone else changed this record. Please reload and try again.", null);
    }

    @ExceptionHandler(PessimisticLockingFailureException.class)
    public ResponseEntity<ErrorBody> busy(PessimisticLockingFailureException e) {
        log.warn("Lock timeout", e);
        return build(HttpStatus.SERVICE_UNAVAILABLE, "The system is busy. Please try again in a moment.", null);
    }

    /* ---------- everything else ---------- */

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorBody> status(ResponseStatusException e) {
        HttpStatus s = HttpStatus.resolve(e.getStatusCode().value());
        return build(s == null ? HttpStatus.INTERNAL_SERVER_ERROR : s, e.getReason() == null ? "Error" : e.getReason(), null);
    }

    /** Catch-all: log everything (with the request id), tell the client nothing technical. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorBody> unexpected(Exception e) {
        log.error("Unhandled error", e);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong. Please try again.", null);
    }
}
