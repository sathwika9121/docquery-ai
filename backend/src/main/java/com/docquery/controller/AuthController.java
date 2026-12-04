package com.docquery.controller;

import com.docquery.dto.AuthDtos.*;
import com.docquery.model.Role;
import com.docquery.model.User;
import com.docquery.model.UserPreferences;
import com.docquery.repo.UserPreferencesRepository;
import com.docquery.repo.UserRepository;
import com.docquery.security.JwtService;
import com.docquery.service.AuditService;
import com.docquery.service.CurrentUserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository userRepo;
    private final UserPreferencesRepository prefRepo;
    private final PasswordEncoder encoder;
    private final JwtService jwtService;
    private final CurrentUserService currentUser;
    private final AuditService auditService;

    public AuthController(UserRepository userRepo, UserPreferencesRepository prefRepo,
                          PasswordEncoder encoder, JwtService jwtService,
                          CurrentUserService currentUser, AuditService auditService) {
        this.userRepo = userRepo;
        this.prefRepo = prefRepo;
        this.encoder = encoder;
        this.jwtService = jwtService;
        this.currentUser = currentUser;
        this.auditService = auditService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepo.existsByEmail(email)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email is already registered"));
        }
        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPasswordHash(encoder.encode(req.password()));
        user.setRole(Role.EMPLOYEE);
        user.setDepartment(req.department() != null && !req.department().isBlank() ? req.department().trim() : "Engineering");
        user.setCountryCode(req.countryCode().trim());
        user.setPhoneNumber(req.phoneNumber().trim());
        user.setJobTitle(req.jobTitle() != null && !req.jobTitle().isBlank() ? req.jobTitle().trim() : "Employee");
        user = userRepo.save(user);

        UserPreferences prefs = new UserPreferences();
        prefs.setUserId(user.getId());
        prefRepo.save(prefs);

        auditService.log(user, "EMPLOYEE_REGISTER", "USER", String.valueOf(user.getId()), "Registered employee account");
        String token = jwtService.generate(user.getEmail());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Employee account created successfully",
                "token", token,
                "user", userDto(user),
                "preferences", prefs
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req) {
        User user = userRepo.findByEmail(req.email().trim().toLowerCase()).orElse(null);
        if (user == null || !encoder.matches(req.password(), user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Invalid email or password"));
        }
        UserPreferences prefs = prefRepo.findByUserId(user.getId()).orElseGet(() -> {
            UserPreferences p = new UserPreferences();
            p.setUserId(user.getId());
            return prefRepo.save(p);
        });
        auditService.log(user, "EMPLOYEE_LOGIN", "USER", String.valueOf(user.getId()), "Employee logged in");
        return ResponseEntity.ok(Map.of(
                "token", jwtService.generate(user.getEmail()),
                "user", userDto(user),
                "preferences", prefs
        ));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout() {
        User u = currentUser.get();
        auditService.log(u, "EMPLOYEE_LOGOUT", "USER", String.valueOf(u.getId()), "Employee logged out");
        return ResponseEntity.ok(Map.of("message", "Logged out successfully"));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        User user = userRepo.findByEmail(req.email().trim().toLowerCase()).orElse(null);
        if (user == null) {
            return ResponseEntity.ok(Map.of("message", "If that email exists, a reset token has been generated."));
        }
        String token = UUID.randomUUID().toString();
        user.setResetToken(token);
        user.setResetTokenExpiry(Instant.now().plus(30, ChronoUnit.MINUTES));
        userRepo.save(user);
        auditService.log(user, "FORGOT_PASSWORD", "USER", String.valueOf(user.getId()), "Generated password reset token");
        return ResponseEntity.ok(Map.of(
                "message", "Password reset token generated (valid for 30 minutes).",
                "resetToken", token
        ));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        User user = userRepo.findByResetToken(req.token().trim())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired reset token"));
        if (user.getResetTokenExpiry() == null || user.getResetTokenExpiry().isBefore(Instant.now())) {
            throw new IllegalArgumentException("Reset token has expired");
        }
        user.setPasswordHash(encoder.encode(req.newPassword()));
        user.setResetToken(null);
        user.setResetTokenExpiry(null);
        userRepo.save(user);
        auditService.log(user, "RESET_PASSWORD", "USER", String.valueOf(user.getId()), "Password reset completed");
        return ResponseEntity.ok(Map.of("message", "Password has been reset. Please log in."));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me() {
        User user = currentUser.get();
        UserPreferences prefs = prefRepo.findByUserId(user.getId()).orElseGet(() -> {
            UserPreferences p = new UserPreferences();
            p.setUserId(user.getId());
            return prefRepo.save(p);
        });
        return ResponseEntity.ok(Map.of("user", userDto(user), "preferences", prefs));
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@Valid @RequestBody UpdateProfileRequest req) {
        User user = currentUser.get();
        user.setFullName(req.fullName().trim());
        if (req.department() != null && !req.department().isBlank()) user.setDepartment(req.department().trim());
        if (req.countryCode() != null && !req.countryCode().isBlank()) user.setCountryCode(req.countryCode().trim());
        if (req.phoneNumber() != null && !req.phoneNumber().isBlank()) user.setPhoneNumber(req.phoneNumber().trim());
        if (req.jobTitle() != null && !req.jobTitle().isBlank()) user.setJobTitle(req.jobTitle().trim());
        if (req.avatarUrl() != null) user.setAvatarUrl(req.avatarUrl().trim());
        user = userRepo.save(user);
        auditService.log(user, "PROFILE_UPDATE", "USER", String.valueOf(user.getId()), "Updated profile details");
        return ResponseEntity.ok(Map.of("message", "Profile updated", "user", userDto(user)));
    }

    @PutMapping("/password")
    public ResponseEntity<?> changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        User user = currentUser.get();
        if (!encoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        user.setPasswordHash(encoder.encode(req.newPassword()));
        userRepo.save(user);
        auditService.log(user, "PASSWORD_CHANGE", "USER", String.valueOf(user.getId()), "Changed account password");
        return ResponseEntity.ok(Map.of("message", "Password changed successfully"));
    }

    private Map<String, Object> userDto(User u) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", u.getId());
        map.put("fullName", u.getFullName());
        map.put("email", u.getEmail());
        map.put("role", u.getRole().name());
        map.put("department", u.getDepartment());
        map.put("countryCode", u.getCountryCode() == null ? "+1" : u.getCountryCode());
        map.put("phoneNumber", u.getPhoneNumber() == null ? "" : u.getPhoneNumber());
        map.put("jobTitle", u.getJobTitle());
        map.put("avatarUrl", u.getAvatarUrl() == null ? "" : u.getAvatarUrl());
        map.put("createdAt", u.getCreatedAt().toString());
        return map;
    }
}
