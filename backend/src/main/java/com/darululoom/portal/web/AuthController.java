package com.darululoom.portal.web;

import com.darululoom.portal.dto.Dtos.ChangeCredentials;
import com.darululoom.portal.dto.Dtos.LoginRequest;
import com.darululoom.portal.dto.Dtos.LoginResponse;
import com.darululoom.portal.security.AuthUser;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.AccessService;
import com.darululoom.portal.service.AccessService.MyGrant;
import com.darululoom.portal.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService auth;
    private final AccessService access;

    /**
     * Admin and teachers both sign in here. The response carries the JWT ("Authorization: Bearer …").
     * If mustChangePassword is true, only change-credentials works until the password is changed.
     */
    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest r, HttpServletRequest req) {
        return auth.login(r, req.getRemoteAddr(), req.getHeader("User-Agent"));
    }

    /** Only records the sign-out in the activity log (reason=idle for the automatic sign-out). The token is not revoked. */
    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestParam(required = false) String reason) {
        auth.logout(CurrentUser.get(), "idle".equals(reason));
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        AuthUser u = CurrentUser.get();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("username", u.username());
        m.put("role", u.role());
        m.put("name", u.displayName());
        m.put("teacherId", u.teacherId());
        return m;
    }

    /** The extra sections the admin has given this person right now (empty for most people). Shown as the Admin access button. */
    @GetMapping("/my-access")
    public List<MyGrant> myAccess() {
        return access.mine(CurrentUser.get());
    }

    /** After this call every old token is rejected — sign in again with the new password. */
    @PostMapping("/change-credentials")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void change(@Valid @RequestBody ChangeCredentials c) {
        auth.changeCredentials(CurrentUser.get(), c);
    }
}
