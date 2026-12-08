# CampusPulse Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unspecified Firestore paths deny read and write operations.
2. **Zero-Trust RBAC**: Ordinary users cannot assign themselves `role: "admin"` during registration or profile updates, nor write to `/admins/{adminId}`. Administrator identity is verified strictly through the bootstrapped verified admin email (case-insensitive) or an existing document in `/admins/{uid}` combined with `request.auth.token.email_verified == true`.
3. **PII Isolation**: User profile documents in `/users/{userId}` contain `email` and are strictly readable only by the document owner (`request.auth.uid == userId`) or a verified administrator.
4. **Student Report Isolation**: Students can only read (`get` and `list`) reports where `resource.data.userId == request.auth.uid`.
5. **Report Integrity & Ownership on Create**: Authenticated, email-verified users (including Google Sign-In) can create reports only for themselves (`userId == request.auth.uid`), with a valid document ID matching `reportId`, initial `status == "Pending"`, `assignedDepartment == "Unassigned"`, empty `adminFeedback == ""` and `resolutionNote == ""`, a 1-entry initial `statusHistory`, and server timestamps (`request.time`). Students cannot update administrator-only fields (`status`, `assignedDepartment`, `adminFeedback`, `resolutionNote`, `priority`, `priorityScore`, `statusHistory`) or delete reports.
6. **Admin-Only Triage Updates**: Only verified administrators can update `/reports/{reportId}`, strictly restricted to `['status', 'assignedDepartment', 'adminFeedback', 'resolutionNote', 'statusHistory', 'updatedAt']` while keeping `reportId`, `userId`, `reporterName`, `title`, `description`, `priority`, `priorityScore`, and `createdAt` immutable.
7. **Volumetric & Type Bounds**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces explicit `.size()` bounds, every array enforces `.size() <= 8` (or `<= 20` for `statusHistory`) with element guards, and every timestamp enforces `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Registration**: Student attempts `create /users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Profile Role Escalation**: Student attempts `update /users/{uid}` changing `role` from `"student"` to `"admin"`. Expected: `PERMISSION_DENIED`.
3. **Direct Admin Registry Write**: Student attempts `create /admins/{uid}` to grant themselves admin privileges. Expected: `PERMISSION_DENIED`.
4. **Cross-User PII Read**: Student A attempts `get /users/{studentB_uid}`. Expected: `PERMISSION_DENIED`.
5. **Report Identity Spoofing**: Student A attempts `create /reports/rep-1` with `userId: studentB_uid`. Expected: `PERMISSION_DENIED`.
6. **Student Pre-Resolved Report**: Student attempts `create /reports/rep-2` with `status: "Resolved"`, `assignedDepartment: "IT"`, or non-empty `adminFeedback`/`resolutionNote`. Expected: `PERMISSION_DENIED`.
7. **Student Admin-Field Tampering**: Student attempts `update /reports/rep-1` modifying `status`, `assignedDepartment`, `adminFeedback`, `resolutionNote`, or `priority`. Expected: `PERMISSION_DENIED`.
8. **Shadow Ghost Field Injection**: User sends a valid report creation payload plus an extra undeclared field `isVerified: true`. Expected: `PERMISSION_DENIED`.
9. **Timestamp Forgery**: User submits `createdAt` or `analyzedAt` set to a backdated client timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
10. **ID Poisoning**: User attempts to write `/reports/bad$id!!with..invalid..chars` or a 200-character document ID. Expected: `PERMISSION_DENIED`.
11. **Value Poisoning on Admin Update**: Admin attempts to update `status` to `"InvalidStatus"` or injects a 5,000-char `resolutionNote`. Expected: `PERMISSION_DENIED`.
12. **Unverified Email Spoofing**: Caller with `email == "kartikiisapkal715@gmail.com"` but `email_verified == false` attempts to list all `/reports`. Expected: `PERMISSION_DENIED`.
