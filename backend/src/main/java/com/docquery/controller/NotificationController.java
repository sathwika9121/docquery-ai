package com.docquery.controller;

import com.docquery.model.Notification;
import com.docquery.model.User;
import com.docquery.repo.NotificationRepository;
import com.docquery.service.CurrentUserService;
import com.docquery.service.NotificationService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationRepository notifRepo;
    private final NotificationService notifService;
    private final CurrentUserService currentUser;

    public NotificationController(NotificationRepository notifRepo, NotificationService notifService, CurrentUserService currentUser) {
        this.notifRepo = notifRepo;
        this.notifService = notifService;
        this.currentUser = currentUser;
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        User u = currentUser.get();
        return notifService.subscribe(u.getId());
    }

    @GetMapping
    public Map<String, Object> list() {
        User u = currentUser.get();
        List<Notification> list = notifRepo.findTop50ByUserIdOrderByCreatedAtDesc(u.getId());
        long unread = notifRepo.countByUserIdAndIsReadFalse(u.getId());
        return Map.of("unreadCount", unread, "items", list);
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<?> markRead(@PathVariable Long id) {
        User u = currentUser.get();
        Notification n = notifRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Notification not found"));
        if (!n.getUserId().equals(u.getId())) throw new SecurityException("Unauthorized");
        n.setRead(true);
        notifRepo.save(n);
        return ResponseEntity.ok(Map.of("message", "Marked as read"));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<?> markAllRead() {
        User u = currentUser.get();
        List<Notification> list = notifRepo.findTop50ByUserIdOrderByCreatedAtDesc(u.getId());
        for (Notification n : list) {
            if (!n.isRead()) {
                n.setRead(true);
                notifRepo.save(n);
            }
        }
        return ResponseEntity.ok(Map.of("message", "All notifications marked as read"));
    }
}
