package com.docquery.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "user_preferences")
public class UserPreferences {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(nullable = false, length = 32)
    private String theme = "system";

    @Column(name = "application_language", nullable = false, length = 16)
    private String applicationLanguage = "en";

    @Column(name = "ai_response_language", nullable = false, length = 32)
    private String aiResponseLanguage = "English";

    @Column(name = "voice_language", nullable = false, length = 32)
    private String voiceLanguage = "en-US";

    @Column(name = "voice_enabled", nullable = false)
    private boolean voiceEnabled = true;

    @Column(name = "speech_rate", nullable = false)
    private double speechRate = 1.0;

    @Column(name = "notify_sharing", nullable = false)
    private boolean notifySharing = true;

    @Column(name = "notify_processing", nullable = false)
    private boolean notifyProcessing = true;

    @Column(name = "notify_activity", nullable = false)
    private boolean notifyActivity = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void onUpdate() { this.updatedAt = Instant.now(); }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getTheme() { return theme; }
    public void setTheme(String theme) { this.theme = theme; }
    public String getApplicationLanguage() { return applicationLanguage; }
    public void setApplicationLanguage(String applicationLanguage) { this.applicationLanguage = applicationLanguage; }
    public String getAiResponseLanguage() { return aiResponseLanguage; }
    public void setAiResponseLanguage(String aiResponseLanguage) { this.aiResponseLanguage = aiResponseLanguage; }
    public String getVoiceLanguage() { return voiceLanguage; }
    public void setVoiceLanguage(String voiceLanguage) { this.voiceLanguage = voiceLanguage; }
    public boolean isVoiceEnabled() { return voiceEnabled; }
    public void setVoiceEnabled(boolean voiceEnabled) { this.voiceEnabled = voiceEnabled; }
    public double getSpeechRate() { return speechRate; }
    public void setSpeechRate(double speechRate) { this.speechRate = speechRate; }
    public boolean isNotifySharing() { return notifySharing; }
    public void setNotifySharing(boolean notifySharing) { this.notifySharing = notifySharing; }
    public boolean isNotifyProcessing() { return notifyProcessing; }
    public void setNotifyProcessing(boolean notifyProcessing) { this.notifyProcessing = notifyProcessing; }
    public boolean isNotifyActivity() { return notifyActivity; }
    public void setNotifyActivity(boolean notifyActivity) { this.notifyActivity = notifyActivity; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
