package com.docquery.service;

import com.docquery.model.AuditLog;
import com.docquery.model.DocumentActivity;
import com.docquery.model.User;
import com.docquery.repo.AuditLogRepository;
import com.docquery.repo.DocumentActivityRepository;
import org.springframework.stereotype.Service;

@Service
public class AuditService {
    private final AuditLogRepository auditRepo;
    private final DocumentActivityRepository activityRepo;

    public AuditService(AuditLogRepository auditRepo, DocumentActivityRepository activityRepo) {
        this.auditRepo = auditRepo;
        this.activityRepo = activityRepo;
    }

    public void log(User user, String action, String resourceType, String resourceId, String details) {
        AuditLog log = new AuditLog();
        if (user != null) {
            log.setUserId(user.getId());
            log.setUserEmail(user.getEmail());
        }
        log.setAction(action);
        log.setResourceType(resourceType);
        log.setResourceId(resourceId);
        log.setDetails(details);
        auditRepo.save(log);
    }

    public void recordDocActivity(Long userId, Long docId, String docName, String action, String details) {
        DocumentActivity act = new DocumentActivity();
        act.setUserId(userId);
        act.setDocumentId(docId);
        act.setDocumentName(docName);
        act.setAction(action);
        act.setDetails(details);
        activityRepo.save(act);
    }
}
