package com.docquery.controller;

import com.docquery.model.User;
import com.docquery.model.UserPreferences;
import com.docquery.repo.UserPreferencesRepository;
import com.docquery.service.AuditService;
import com.docquery.service.CurrentUserService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {
    private final UserPreferencesRepository prefRepo;
    private final CurrentUserService currentUser;
    private final AuditService auditService;

    public SettingsController(UserPreferencesRepository prefRepo, CurrentUserService currentUser, AuditService auditService) {
        this.prefRepo = prefRepo;
        this.currentUser = currentUser;
        this.auditService = auditService;
    }

    @GetMapping
    public UserPreferences get() {
        User u = currentUser.get();
        return prefRepo.findByUserId(u.getId()).orElseGet(() -> {
            UserPreferences p = new UserPreferences();
            p.setUserId(u.getId());
            return prefRepo.save(p);
        });
    }

    @PutMapping
    public ResponseEntity<?> update(@RequestBody Map<String, Object> body) {
        User u = currentUser.get();
        UserPreferences p = prefRepo.findByUserId(u.getId()).orElseGet(() -> {
            UserPreferences np = new UserPreferences();
            np.setUserId(u.getId());
            return np;
        });

        if (body.containsKey("theme")) p.setTheme(String.valueOf(body.get("theme")));
        if (body.containsKey("applicationLanguage")) p.setApplicationLanguage(String.valueOf(body.get("applicationLanguage")));
        if (body.containsKey("aiResponseLanguage")) p.setAiResponseLanguage(String.valueOf(body.get("aiResponseLanguage")));
        if (body.containsKey("voiceLanguage")) p.setVoiceLanguage(String.valueOf(body.get("voiceLanguage")));
        if (body.containsKey("voiceEnabled")) p.setVoiceEnabled(Boolean.parseBoolean(String.valueOf(body.get("voiceEnabled"))));
        if (body.containsKey("speechRate")) p.setSpeechRate(Double.parseDouble(String.valueOf(body.get("speechRate"))));
        if (body.containsKey("notifySharing")) p.setNotifySharing(Boolean.parseBoolean(String.valueOf(body.get("notifySharing"))));
        if (body.containsKey("notifyProcessing")) p.setNotifyProcessing(Boolean.parseBoolean(String.valueOf(body.get("notifyProcessing"))));
        if (body.containsKey("notifyActivity")) p.setNotifyActivity(Boolean.parseBoolean(String.valueOf(body.get("notifyActivity"))));

        UserPreferences saved = prefRepo.save(p);
        auditService.log(u, "SETTINGS_UPDATE", "PREFERENCES", String.valueOf(saved.getId()), "Updated user preferences");
        return ResponseEntity.ok(saved);
    }
}
