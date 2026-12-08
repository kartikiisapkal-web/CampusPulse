import type { CampusReport } from '../types/index.ts';
import {
  buildProposedSolutionAndActions,
  extractImportantKeywords,
  mapCategoryToDepartment,
} from './fallbackAnalyzer.ts';
import { calculatePriority } from './priorityEngine.ts';

function daysAgo(days: number, hoursOffset = 0): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000 - hoursOffset * 60 * 60 * 1000);
}

function buildSampleReport(
  partial: Omit<
    CampusReport,
    | 'priority'
    | 'priorityScore'
    | 'priorityReason'
    | 'priorityReasons'
    | 'keywords'
    | 'analysisProvider'
    | 'analysisStatus'
    | 'analyzedAt'
    | 'urgencyReason'
    | 'suggestedDepartment'
    | 'proposedSolution'
    | 'expectedNextAction'
    | 'isSample'
  >,
): CampusReport {
  const scoring = calculatePriority({
    severity: partial.severity,
    affectedPeople: partial.affectedPeople,
    aiUrgency: partial.aiUrgency,
    possibleDuplicate: partial.possibleDuplicate,
  });

  const isGemini = partial.analysisSource === 'gemini';
  const plan = buildProposedSolutionAndActions({
    category: partial.category,
    location: partial.location,
    title: partial.title,
    description: partial.description,
  });
  const suggestedDepartment = plan.suggestedDepartment || mapCategoryToDepartment(partial.category);

  return {
    ...partial,
    urgencyReason: `${partial.aiUrgency} urgency: ${partial.aiReasoning}`,
    suggestedDepartment,
    proposedSolution: plan.proposedSolution,
    expectedNextAction: plan.expectedNextAction,
    keywords: extractImportantKeywords(partial.title, partial.description, partial.category),
    analysisProvider: isGemini ? 'Gemini AI' : 'Rule-Based Analysis',
    analysisStatus: isGemini ? 'Gemini Completed' : 'Fallback Completed',
    priority: scoring.priority,
    priorityScore: scoring.priorityScore,
    priorityReason: scoring.priorityReasons.join('; '),
    priorityReasons: scoring.priorityReasons,
    analyzedAt: partial.createdAt,
    isSample: true,
  };
}

/**
 * Isolated Sample Demonstration Dataset.
 * Strictly separated from live Firestore records and only displayed when the user
 * explicitly activates Sample Demo Mode.
 */
export const SAMPLE_DEMO_REPORTS: CampusReport[] = [
  buildSampleReport({
    reportId: 'sample_rep_001',
    userId: 'sample-student-demo',
    reporterName: 'Aarav Mehta (Sample)',
    title: 'Frequent Wi-Fi dropouts during lab exams in Computer Lab 2',
    description:
      'Wireless connectivity in Computer Lab 2 drops every 10 to 15 minutes whenever more than 40 laptops connect simultaneously. Students are getting disconnected from the online assessment portal during scheduled programming labs.',
    category: 'Wi-Fi & Internet',
    location: 'Computer Lab 2, Engineering Block B',
    severity: 'Critical',
    affectedPeople: 120,
    aiCategory: 'Wi-Fi & Internet',
    aiSummary:
      'Recurring Wi-Fi disconnections occur in Computer Lab 2 under high client load, disrupting online lab assessments for roughly 120 students.',
    aiMainProblem: 'Wireless access point overload or uplink instability under 40+ concurrent connections.',
    aiUrgency: 'Critical',
    aiReasoning:
      'Directly interrupts timed academic assessments across a full laboratory cohort with high recurring impact.',
    suggestedActions: [
      'Inspect access point load limits and switch uplink logs for Computer Lab 2.',
      'Rebalance Wi-Fi channels or add a secondary dual-band access point in Engineering Block B.',
      'Enable wired Ethernet fallback ports for scheduled examination terminals.',
    ],
    possibleDuplicate: true,
    duplicateReason: 'Overlaps with an earlier Wi-Fi congestion report in Computer Lab 2.',
    analysisSource: 'gemini',
    status: 'In Progress',
    assignedDepartment: 'IT',
    adminFeedback:
      'Thank you for reporting this. The IT department has prioritized Computer Lab 2 and is deploying a secondary dual-band access point before tomorrow’s lab exam.',
    resolutionNote: 'Network operations team scheduled AP firmware check and uplink inspection today at 4:00 PM.',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Aarav Mehta (Sample)',
        timestamp: daysAgo(0, 4).toISOString(),
      },
      {
        status: 'In Progress',
        department: 'IT',
        note: 'Assigned to IT. Technician inspecting Computer Lab 2 AP load and uplink switch.',
        updatedBy: 'Campus Operations Admin',
        timestamp: daysAgo(0, 2).toISOString(),
      },
    ],
    createdAt: daysAgo(0, 4),
    updatedAt: daysAgo(0, 2),
  }),
  buildSampleReport({
    reportId: 'sample_rep_002',
    userId: 'sample-student-demo',
    reporterName: 'Priya Nair (Sample)',
    title: 'Drinking water cooler offline on 3rd floor of Academic Wing A',
    description:
      'The filtered drinking water unit outside Room A-304 has had zero water pressure since morning classes started. Students across all third-floor lecture halls have to walk down to the ground floor between lectures.',
    category: 'Water Supply',
    location: 'Academic Wing A, 3rd Floor',
    severity: 'High',
    affectedPeople: 180,
    aiCategory: 'Water Supply',
    aiSummary:
      'The 3rd-floor water cooler near Room A-304 has lost water supply, leaving roughly 180 students without floor-level drinking water.',
    aiMainProblem: 'Loss of water pressure to the 3rd-floor drinking water line in Academic Wing A.',
    aiUrgency: 'High',
    aiReasoning:
      'Essential hydration utility outage affecting an entire academic floor throughout lecture hours.',
    suggestedActions: [
      'Check the 3rd-floor riser valve and booster pump pressure for Academic Wing A.',
      'Inspect the cooler inlet filter for blockage or tripped float switch.',
      'Place a temporary water dispenser if plumbing repair requires parts.',
    ],
    possibleDuplicate: true,
    duplicateReason: 'Matches another low water pressure report from Academic Wing A.',
    analysisSource: 'gemini',
    status: 'Submitted',
    assignedDepartment: 'Plumbing',
    adminFeedback:
      'Logged with Plumbing for booster pump inspection during the afternoon maintenance slot.',
    resolutionNote: '',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Priya Nair (Sample)',
        timestamp: daysAgo(1, 3).toISOString(),
      },
      {
        status: 'Submitted',
        department: 'Plumbing',
        note: 'Assigned to Plumbing for riser valve and inlet filter check.',
        updatedBy: 'Campus Operations Admin',
        timestamp: daysAgo(1, 1).toISOString(),
      },
    ],
    createdAt: daysAgo(1, 3),
    updatedAt: daysAgo(1, 1),
  }),
  buildSampleReport({
    reportId: 'sample_rep_003',
    userId: 'sample-student-demo',
    reporterName: 'Rohan Kulkarni (Sample)',
    title: 'Main circuit breaker tripping in Electronics Lab 1',
    description:
      'Power to the east workbench row in Electronics Lab 1 tripped twice during afternoon circuit practicals when soldering stations and oscilloscopes were active simultaneously.',
    category: 'Electricity',
    location: 'Electronics Lab 1, Engineering Block B',
    severity: 'Critical',
    affectedPeople: 65,
    aiCategory: 'Electricity',
    aiSummary:
      'Repeated circuit breaker trips cut power to the east workbench row in Electronics Lab 1 during practical lab sessions.',
    aiMainProblem: 'Electrical circuit overload or faulty breaker serving lab workbenches.',
    aiUrgency: 'Critical',
    aiReasoning:
      'Repeated breaker trips during active electronics work pose both safety risks and immediate loss of lab instruction.',
    suggestedActions: [
      'Have licensed campus electricians inspect load balance and breaker rating for the east workbench circuit.',
      'Temporarily redistribute high-draw soldering stations across separate circuits.',
      'Test residual current protection before resuming full practical sessions.',
    ],
    possibleDuplicate: false,
    duplicateReason: 'No existing open electricity reports for Electronics Lab 1.',
    analysisSource: 'gemini',
    status: 'Submitted',
    assignedDepartment: 'Unassigned',
    adminFeedback: '',
    resolutionNote: '',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Rohan Kulkarni (Sample)',
        timestamp: daysAgo(1, 7).toISOString(),
      },
    ],
    createdAt: daysAgo(1, 7),
    updatedAt: daysAgo(1, 7),
  }),
  buildSampleReport({
    reportId: 'sample_rep_004',
    userId: 'sample-student-other',
    reporterName: 'Sneha Deshmukh (Sample)',
    title: 'Severe queue congestion at Central Canteen during 12:30 PM break',
    description:
      'Because only two billing counters are open during the 12:30 to 1:30 PM lunch window, queues spill outside the dining hall entrance and students wait over 25 minutes to buy meals.',
    category: 'Canteen Overcrowding',
    location: 'Central Canteen',
    severity: 'High',
    affectedPeople: 350,
    aiCategory: 'Canteen Overcrowding',
    aiSummary:
      'Only two billing counters operate during peak lunch hours at the Central Canteen, creating 25+ minute queues affecting around 350 students.',
    aiMainProblem: 'Insufficient billing throughput during synchronized campus lunch breaks.',
    aiUrgency: 'Medium',
    aiReasoning:
      'High daily student volume impacted, though operational rather than safety-critical.',
    suggestedActions: [
      'Open a third peak-hour billing or UPI express pickup counter between 12:15 PM and 1:45 PM.',
      'Separate pre-packed snack pickup from hot meal queues.',
      'Coordinate with department heads to evaluate staggered lunch timings.',
    ],
    possibleDuplicate: false,
    duplicateReason: 'No prior open canteen queue reports logged.',
    analysisSource: 'gemini',
    status: 'In Progress',
    assignedDepartment: 'Other',
    adminFeedback:
      'We have coordinated with the canteen vendor to open a dedicated UPI quick-token counter during the 12:15–1:45 PM lunch window.',
    resolutionNote: 'Canteen committee approved a dedicated UPI quick-token counter starting next Monday.',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Sneha Deshmukh (Sample)',
        timestamp: daysAgo(2, 2).toISOString(),
      },
      {
        status: 'In Progress',
        department: 'Other',
        note: 'Assigned to Other (Canteen operations); approved express UPI counter rollout.',
        updatedBy: 'Campus Operations Admin',
        timestamp: daysAgo(1, 1).toISOString(),
      },
    ],
    createdAt: daysAgo(2, 2),
    updatedAt: daysAgo(1, 1),
  }),
  buildSampleReport({
    reportId: 'sample_rep_005',
    userId: 'sample-student-other',
    reporterName: 'Kabir Sharma (Sample)',
    title: 'Slow Wi-Fi packet loss in Computer Lab 2 morning batch',
    description:
      'Git pulls and cloud IDE sessions time out repeatedly in Computer Lab 2 between 9 AM and 11 AM. Even loading local LMS quiz pages takes over 30 seconds.',
    category: 'Wi-Fi & Internet',
    location: 'Computer Lab 2, Engineering Block B',
    severity: 'High',
    affectedPeople: 90,
    aiCategory: 'Wi-Fi & Internet',
    aiSummary:
      'Morning batch students in Computer Lab 2 experience severe latency and timeouts accessing Git and LMS portals.',
    aiMainProblem: 'Sustained morning network congestion and packet loss in Computer Lab 2.',
    aiUrgency: 'High',
    aiReasoning:
      'Confirms repeated connectivity degradation in the same lab impacting 90 students during morning classes.',
    suggestedActions: [
      'Consolidate with the open Computer Lab 2 Wi-Fi dropout ticket for root-cause inspection.',
      'Monitor DHCP lease pool exhaustion and switch port errors during 9–11 AM.',
    ],
    possibleDuplicate: true,
    duplicateReason: 'Closely matches open Wi-Fi dropout issue in Computer Lab 2, Engineering Block B.',
    analysisSource: 'gemini',
    status: 'Submitted',
    assignedDepartment: 'IT',
    adminFeedback: 'Linked with the active Computer Lab 2 access point diagnostic ticket.',
    resolutionNote: '',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Kabir Sharma (Sample)',
        timestamp: daysAgo(2, 6).toISOString(),
      },
    ],
    createdAt: daysAgo(2, 6),
    updatedAt: daysAgo(2, 6),
  }),
  buildSampleReport({
    reportId: 'sample_rep_006',
    userId: 'sample-student-demo',
    reporterName: 'Aarav Mehta (Sample)',
    title: 'Projector display flickering in Lecture Hall 102',
    description:
      'The ceiling projector in Lecture Hall 102 flickers intermittently and loses HDMI signal whenever the podium cable is moved slightly, interrupting lecture slides.',
    category: 'Classroom Maintenance',
    location: 'Lecture Hall 102, Academic Wing A',
    severity: 'Medium',
    affectedPeople: 70,
    aiCategory: 'Classroom Maintenance',
    aiSummary:
      'Lecture Hall 102 ceiling projector loses HDMI signal intermittently due to a loose podium connection.',
    aiMainProblem: 'Damaged HDMI cable or loose podium AV port.',
    aiUrgency: 'Medium',
    aiReasoning:
      'Impacts lecture visibility for 70 students per session, though easily remedied by AV support.',
    suggestedActions: [
      'Replace the podium HDMI cable and inspect the wall plate connector in Lecture Hall 102.',
      'Test signal stability with a spare laptop before the morning lecture block.',
    ],
    possibleDuplicate: false,
    duplicateReason: 'No similar AV maintenance reports found for Lecture Hall 102.',
    analysisSource: 'gemini',
    status: 'Resolved',
    assignedDepartment: 'Maintenance',
    adminFeedback:
      'Our AV technician inspected Lecture Hall 102 and replaced the damaged podium HDMI cable. Please let us know if any flicker recurs.',
    resolutionNote: 'Replaced faulty 5m HDMI cable and secured wall-plate coupler; verified stable 1080p output.',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Aarav Mehta (Sample)',
        timestamp: daysAgo(4, 1).toISOString(),
      },
      {
        status: 'In Progress',
        department: 'Maintenance',
        note: 'Assigned to Maintenance AV team for podium inspection.',
        updatedBy: 'Campus Operations Admin',
        timestamp: daysAgo(3, 8).toISOString(),
      },
      {
        status: 'Resolved',
        department: 'Maintenance',
        note: 'Replaced faulty 5m HDMI cable and secured wall-plate coupler; verified stable 1080p output.',
        updatedBy: 'Campus Operations Admin',
        timestamp: daysAgo(3, 2).toISOString(),
      },
    ],
    createdAt: daysAgo(4, 1),
    updatedAt: daysAgo(3, 2),
  }),
  buildSampleReport({
    reportId: 'sample_rep_007',
    userId: 'sample-student-other',
    reporterName: 'Meera Joshi (Sample)',
    title: 'Low water pressure in Academic Wing A ground-floor washrooms',
    description:
      'Taps in the Academic Wing A ground-floor washrooms have very weak flow since yesterday afternoon, and soap dispensers are empty.',
    category: 'Water Supply',
    location: 'Academic Wing A, 3rd Floor',
    severity: 'Medium',
    affectedPeople: 110,
    aiCategory: 'Water Supply',
    aiSummary:
      'Weak tap water pressure and depleted hygiene supplies reported in Academic Wing A washrooms.',
    aiMainProblem: 'Reduced building water pressure combined with overdue housekeeping restock.',
    aiUrgency: 'High',
    aiReasoning:
      'Affects basic sanitation for over 100 students and correlates with building-wide water pressure complaints.',
    suggestedActions: [
      'Inspect Academic Wing A main building water supply tank levels and pressure pump.',
      'Dispatch housekeeping staff to refill soap dispensers immediately.',
    ],
    possibleDuplicate: false,
    duplicateReason: 'Distinct washroom issue, though related to Academic Wing A water pressure.',
    analysisSource: 'rule-fallback',
    status: 'Resolved',
    assignedDepartment: 'Plumbing',
    adminFeedback:
      'Water pressure has been restored and housekeeping refilled all ground-floor washroom dispensers.',
    resolutionNote: 'Pump airlock cleared and housekeeping restocked washroom supplies.',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Meera Joshi (Sample)',
        timestamp: daysAgo(5, 4).toISOString(),
      },
      {
        status: 'Resolved',
        department: 'Plumbing',
        note: 'Pump airlock cleared and housekeeping restocked washroom supplies.',
        updatedBy: 'Campus Operations Admin',
        timestamp: daysAgo(4, 5).toISOString(),
      },
    ],
    createdAt: daysAgo(5, 4),
    updatedAt: daysAgo(4, 5),
  }),
  buildSampleReport({
    reportId: 'sample_rep_008',
    userId: 'sample-student-other',
    reporterName: 'Dev Patel (Sample)',
    title: 'Six workstations missing power cables in Robotics Lab',
    description:
      'Six benches on the north wall of the Robotics Lab are missing monitor power cables and two chairs have broken hydraulic cylinders.',
    category: 'Lab Equipment',
    location: 'Robotics Lab, Innovation Center',
    severity: 'Low',
    affectedPeople: 18,
    aiCategory: 'Lab Equipment',
    aiSummary:
      'Six Robotics Lab stations lack monitor power cords and two lab chairs require repair.',
    aiMainProblem: 'Missing peripheral power cords and minor lab furniture damage.',
    aiUrgency: 'Low',
    aiReasoning:
      'Affects a limited subset of benches with other workstations remaining usable.',
    suggestedActions: [
      'Issue six replacement C13 power cords from IT inventory to the Robotics Lab.',
      'Tag and replace the two damaged hydraulic chairs.',
    ],
    possibleDuplicate: false,
    duplicateReason: 'No existing Robotics Lab equipment reports.',
    analysisSource: 'gemini',
    status: 'Resolved',
    assignedDepartment: 'Maintenance',
    adminFeedback: 'Replacement C13 cables and two lab chairs have been installed in the Robotics Lab.',
    resolutionNote: 'IT stores supplied 6 power cables and facilities swapped both chairs.',
    statusHistory: [
      {
        status: 'Submitted',
        department: 'Unassigned',
        note: 'Report submitted by student and queued for campus review.',
        updatedBy: 'Dev Patel (Sample)',
        timestamp: daysAgo(6, 2).toISOString(),
      },
      {
        status: 'Resolved',
        department: 'Maintenance',
        note: 'IT stores supplied 6 power cables and facilities swapped both chairs.',
        updatedBy: 'Campus Operations Admin',
        timestamp: daysAgo(5, 1).toISOString(),
      },
    ],
    createdAt: daysAgo(6, 2),
    updatedAt: daysAgo(5, 1),
  }),
];
