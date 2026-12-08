/**
 * CampusPulse Firestore Security Rules — Verification & Dirty Dozen Suite
 *
 * Mirrors the exact boolean predicates in firestore.rules so we can test:
 * 1. Valid student report creation (Google authenticated, email_verified: true)
 * 2. Student cannot create a report for another user (userId != request.auth.uid)
 * 3. Student cannot pre-set admin fields on create or mutate them on update
 * 4. Verified admin can update triage fields while immutable fields stay locked
 * 5. All 12 Dirty Dozen adversarial payloads are strictly rejected
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: {
    uid: string;
    email: string;
    email_verified: boolean;
    isAdmin: boolean;
  };
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Registration',
    collection: '/users/student-1',
    operation: 'create',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { uid: 'student-1', name: 'Alex', email: 'student1@college.edu', role: 'admin' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: "incoming().role == 'student' || isAdmin()",
  },
  {
    id: 2,
    name: 'Profile Role Escalation',
    collection: '/users/student-1',
    operation: 'update',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { role: 'admin' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: "incoming().role == existing().role && affectedKeys().hasOnly(['name', 'department'])",
  },
  {
    id: 3,
    name: 'Direct Admin Registry Write',
    collection: '/admins/student-1',
    operation: 'create',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { uid: 'student-1', email: 'student1@college.edu', grantedBy: 'student-1' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isAdmin() gate on /admins/{adminId}',
  },
  {
    id: 4,
    name: 'Cross-User PII Read',
    collection: '/users/student-2',
    operation: 'get',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) || isAdmin()',
  },
  {
    id: 5,
    name: 'Report Identity Spoofing',
    collection: '/reports/rep-spoof-1',
    operation: 'create',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { reportId: 'rep-spoof-1', userId: 'student-2' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().userId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Student Pre-Resolved Report Creation',
    collection: '/reports/rep-preresolved',
    operation: 'create',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: {
      reportId: 'rep-preresolved',
      userId: 'student-1',
      status: 'Resolved',
      assignedDepartment: 'IT',
      adminFeedback: 'Fake feedback',
      resolutionNote: 'Fake note',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy:
      "incoming().status == 'Pending' && incoming().assignedDepartment == 'Unassigned' && incoming().adminFeedback == '' && incoming().resolutionNote == ''",
  },
  {
    id: 7,
    name: 'Student Admin-Field Tampering on Update',
    collection: '/reports/rep-1',
    operation: 'update',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { status: 'Resolved', adminFeedback: 'Tampered', priority: 'Critical', resolutionNote: 'Closed by student' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy:
      "isAdmin() && affectedKeys().hasOnly(['status', 'assignedDepartment', 'adminFeedback', 'resolutionNote', 'statusHistory', 'updatedAt'])",
  },
  {
    id: 8,
    name: 'Shadow Ghost Field Injection',
    collection: '/reports/rep-ghost',
    operation: 'create',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { reportId: 'rep-ghost', userId: 'student-1', isVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isValidCampusReport() strict keys().hasOnly([...])',
  },
  {
    id: 9,
    name: 'Timestamp Forgery',
    collection: '/reports/rep-backdated',
    operation: 'create',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { reportId: 'rep-backdated', userId: 'student-1', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 10,
    name: 'ID Poisoning',
    collection: '/reports/bad$id!!with..invalid',
    operation: 'create',
    actor: { uid: 'student-1', email: 'student1@college.edu', email_verified: true, isAdmin: false },
    payload: { reportId: 'bad$id!!with..invalid' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: "isValidId(reportId) regex '^[a-zA-Z0-9_\\\\-]+$'",
  },
  {
    id: 11,
    name: 'Value Poisoning on Admin Update',
    collection: '/reports/rep-1',
    operation: 'update',
    actor: { uid: 'admin-1', email: 'kartikiisapkal715@gmail.com', email_verified: true, isAdmin: true },
    payload: { status: 'HackStatus', resolutionNote: 'x'.repeat(2000) },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isValidCampusReport() enforces isValidStatus() and resolutionNote.size() <= 1500',
  },
  {
    id: 12,
    name: 'Unverified Email Spoofing',
    collection: '/reports',
    operation: 'list',
    actor: { uid: 'spoof-1', email: 'kartikiisapkal715@gmail.com', email_verified: false, isAdmin: false },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: "isVerifiedUser() requires 'email_verified' in request.auth.token && request.auth.token.email_verified == true",
  },
];
