package com.docquery.service;

import com.docquery.model.Notification;
import com.docquery.repo.NotificationRepository;
import com.docquery.repo.UserPreferencesRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class NotificationService {
    private final NotificationRepository notificationRepo;
    private final UserPreferencesRepository preferencesRepo;
    private final Map<Long, List<SseEmitter>> emitters = new ConcurrentHashMap<>();

    public NotificationService(NotificationRepository notificationRepo, UserPreferencesRepository preferencesRepo) {
        this.notificationRepo = notificationRepo;
        this.preferencesRepo = preferencesRepo;
    }

    public SseEmitter subscribe(Long userId) {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.computeIfAbsent(userId, k -> new CopyOnWriteArrayList<>()).add(emitter);
        emitter.onCompletion(() -> removeEmitter(userId, emitter));
        emitter.onTimeout(() -> removeEmitter(userId, emitter));
        emitter.onError(e -> removeEmitter(userId, emitter));
        try {
            emitter.send(SseEmitter.event().name("connected").data(Map.of("status", "connected")));
        } catch (IOException ignored) {}
        return emitter;
    }

    private void removeEmitter(Long userId, SseEmitter emitter) {
        List<SseEmitter> list = emitters.get(userId);
        if (list != null) {
            list.remove(emitter);
        }
    }

    public void send(Long userId, String type, String title, String message, Long referenceId) {
        var prefOpt = preferencesRepo.findByUserId(userId);
        if (prefOpt.isPresent()) {
            var p = prefOpt.get();
            if (type.startsWith("SHARE") && !p.isNotifySharing()) return;
            if (type.startsWith("DOC_") && !p.isNotifyProcessing()) return;
        }

        Notification n = new Notification();
        n.setUserId(userId);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        n.setReferenceId(referenceId);
        Notification saved = notificationRepo.save(n);

        List<SseEmitter> userEmitters = emitters.get(userId);
        if (userEmitters != null) {
            for (SseEmitter emitter : userEmitters) {
                try {
                    emitter.send(SseEmitter.event().name("notification").data(Map.of(
                            "id", saved.getId(),
                            "type", saved.getType(),
                            "title", saved.getTitle(),
                            "message", saved.getMessage(),
                            "referenceId", saved.getReferenceId() == null ? 0 : saved.getReferenceId(),
                            "isRead", saved.isRead(),
                            "createdAt", saved.getCreatedAt().toString()
                    )));
                } catch (Exception e) {
                    removeEmitter(userId, emitter);
                }
            }
        }
    }
}
