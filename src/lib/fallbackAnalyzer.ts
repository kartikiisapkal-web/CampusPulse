import {
  FIELD_LIMITS,
  type CampusDepartment,
  type ExistingReportBrief,
  type FallbackReasonCode,
  type IssueCategory,
  type ReportAnalysisResponse,
  type ReportSubmissionInput,
  type SeverityLevel,
} from '../types/index.ts';
import { calculatePriority } from './priorityEngine.ts';

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'being', 'between', 'could', 'during', 'every', 'from',
  'have', 'issue', 'issues', 'other', 'people', 'please', 'problem', 'problems',
  'report', 'reported', 'since', 'students', 'their', 'there', 'these', 'those',
  'under', 'using', 'very', 'when', 'where', 'which', 'while', 'with', 'without',
  'would', 'campus', 'college', 'block', 'floor', 'room', 'working', 'getting',
  'really', 'cannot', 'unable', 'needs', 'need', 'today', 'yesterday',
]);

export function mapCategoryToDepartment(category: IssueCategory): CampusDepartment {
  switch (category) {
    case 'Wi-Fi & Internet':
      return 'IT';
    case 'Electricity':
      return 'Electrical';
    case 'Water Supply':
      return 'Plumbing';
    case 'Lab Equipment':
      return 'Lab Technical';
    case 'Classroom Maintenance':
      return 'Maintenance';
    case 'Cleanliness & Sanitation':
      return 'Housekeeping';
    case 'Canteen Overcrowding':
      return 'Canteen';
    default:
      return 'Maintenance';
  }
}

export function extractImportantKeywords(
  title: string,
  description: string,
  category: IssueCategory,
): string[] {
  const combined = `${title} ${description}`.toLowerCase();
  const domainMatches: string[] = [];

  const knownTerms = [
    'wi-fi', 'wifi', 'internet', 'router', 'access point', 'network', 'packet loss', 'bandwidth', 'disconnection', 'captive portal', 'slow',
    'water cooler', 'drinking water', 'water', 'cooler', 'leak', 'pressure', 'plumbing', 'pipeline', 'tap', 'drain',
    'electricity', 'power outage', 'circuit breaker', 'breaker', 'voltage', 'wiring', 'socket', 'spark', 'switchboard', 'tube light',
    'projector', 'hdmi', 'smartboard', 'classroom', 'desk', 'chair', 'air conditioner', 'ac', 'ceiling fan', 'ventilation', 'whiteboard', 'door',
    'oscilloscope', 'microscope', 'workstation', 'lab equipment', 'computer', 'software', 'monitor', 'keyboard', 'multimeter',
    'canteen', 'queue', 'billing counter', 'overcrowding', 'seating', 'lunch',
    'washroom', 'restroom', 'toilet', 'garbage', 'dustbin', 'sanitation', 'hygiene', 'cleanliness', 'spill', 'odor',
    'elevator', 'lift', 'staircase', 'railing', 'ramp',
  ];

  for (const term of knownTerms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(combined) && !domainMatches.includes(term)) {
      domainMatches.push(term);
      if (domainMatches.length >= 6) break;
    }
  }

  if (domainMatches.length < 5) {
    const tokens = combined
      .split(/[^a-z0-9-]+/)
      .filter((t) => t.length >= 4 && !STOP_WORDS.has(t));

    for (const token of tokens) {
      if (!domainMatches.includes(token)) {
        domainMatches.push(token);
      }
      if (domainMatches.length >= 6) break;
    }
  }

  if (domainMatches.length === 0) {
    domainMatches.push(category.toLowerCase());
  }

  return domainMatches.slice(0, 6);
}

interface CategoryRule {
  category: IssueCategory;
  terms: Array<{ term: string; weight: number }>;
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'Wi-Fi & Internet',
    terms: [
      { term: 'wi-fi', weight: 3 },
      { term: 'wifi', weight: 3 },
      { term: 'internet', weight: 3 },
      { term: 'router', weight: 3 },
      { term: 'access point', weight: 3 },
      { term: 'captive portal', weight: 3 },
      { term: 'network', weight: 2 },
      { term: 'lan ', weight: 2 },
      { term: 'ethernet', weight: 3 },
      { term: 'bandwidth', weight: 2 },
      { term: 'disconnect', weight: 2 },
      { term: 'ssid', weight: 3 },
      { term: 'packet loss', weight: 3 },
      { term: 'hotspot', weight: 3 },
    ],
  },
  {
    category: 'Lab Equipment',
    terms: [
      { term: 'oscilloscope', weight: 4 },
      { term: 'microscope', weight: 4 },
      { term: 'multimeter', weight: 4 },
      { term: 'spectrometer', weight: 4 },
      { term: 'soldering', weight: 3 },
      { term: 'lab equipment', weight: 4 },
      { term: 'laboratory', weight: 3 },
      { term: 'workstation', weight: 3 },
      { term: 'lab pc', weight: 3 },
      { term: 'lab computer', weight: 3 },
      { term: 'apparatus', weight: 3 },
      { term: 'lab practical', weight: 3 },
      { term: ' lab ', weight: 2 },
      { term: 'desktop', weight: 2 },
      { term: 'monitor', weight: 2 },
      { term: 'keyboard', weight: 2 },
      { term: 'software crash', weight: 3 },
      { term: 'compiler', weight: 3 },
      { term: 'server', weight: 2 },
    ],
  },
  {
    category: 'Electricity',
    terms: [
      { term: 'electricity', weight: 3 },
      { term: 'electrician', weight: 3 },
      { term: 'power outage', weight: 4 },
      { term: 'power cut', weight: 4 },
      { term: 'no power', weight: 4 },
      { term: 'power supply', weight: 3 },
      { term: 'blackout', weight: 4 },
      { term: 'circuit breaker', weight: 4 },
      { term: 'breaker', weight: 3 },
      { term: 'tripping', weight: 3 },
      { term: 'switchboard', weight: 3 },
      { term: 'socket', weight: 3 },
      { term: 'voltage', weight: 3 },
      { term: 'wiring', weight: 3 },
      { term: 'short circuit', weight: 4 },
      { term: 'spark', weight: 3 },
      { term: 'shock', weight: 3 },
      { term: 'light bulb', weight: 3 },
      { term: 'tube light', weight: 3 },
      { term: 'lights ', weight: 2 },
      { term: 'electric', weight: 2 },
    ],
  },
  {
    category: 'Water Supply',
    terms: [
      { term: 'drinking water', weight: 4 },
      { term: 'water cooler', weight: 4 },
      { term: 'no water', weight: 4 },
      { term: 'water supply', weight: 4 },
      { term: 'water purifier', weight: 4 },
      { term: 'water', weight: 2 },
      { term: 'cooler', weight: 2 },
      { term: 'tap ', weight: 2 },
      { term: 'taps', weight: 2 },
      { term: 'leaking', weight: 3 },
      { term: 'leak', weight: 2 },
      { term: 'pipeline', weight: 3 },
      { term: 'pipe', weight: 2 },
      { term: 'plumbing', weight: 3 },
      { term: 'water pressure', weight: 3 },
      { term: 'faucet', weight: 3 },
    ],
  },
  {
    category: 'Cleanliness & Sanitation',
    terms: [
      { term: 'washroom', weight: 3 },
      { term: 'restroom', weight: 3 },
      { term: 'toilet', weight: 3 },
      { term: 'garbage', weight: 4 },
      { term: 'trash', weight: 4 },
      { term: 'dustbin', weight: 4 },
      { term: 'waste bin', weight: 4 },
      { term: 'litter', weight: 3 },
      { term: 'overflowing', weight: 3 },
      { term: 'sanitation', weight: 4 },
      { term: 'hygiene', weight: 3 },
      { term: 'dirty', weight: 2 },
      { term: 'unclean', weight: 3 },
      { term: 'cleanliness', weight: 3 },
      { term: 'odor', weight: 2 },
      { term: 'smell', weight: 2 },
      { term: 'spill', weight: 2 },
      { term: 'sweeping', weight: 3 },
      { term: 'housekeeping', weight: 3 },
      { term: 'flies', weight: 2 },
      { term: 'mosquito', weight: 2 },
      { term: 'pest', weight: 3 },
    ],
  },
  {
    category: 'Canteen Overcrowding',
    terms: [
      { term: 'overcrowding', weight: 4 },
      { term: 'overcrowded', weight: 4 },
      { term: 'long queue', weight: 4 },
      { term: 'queue', weight: 3 },
      { term: 'crowded', weight: 3 },
      { term: 'seating', weight: 3 },
      { term: 'lunch rush', weight: 4 },
      { term: 'food counter', weight: 4 },
      { term: 'billing counter', weight: 4 },
      { term: 'canteen', weight: 2 },
      { term: 'cafeteria', weight: 2 },
      { term: 'mess ', weight: 2 },
    ],
  },
  {
    category: 'Classroom Maintenance',
    terms: [
      { term: 'projector', weight: 4 },
      { term: 'hdmi', weight: 3 },
      { term: 'smartboard', weight: 4 },
      { term: 'whiteboard', weight: 3 },
      { term: 'blackboard', weight: 3 },
      { term: 'air conditioner', weight: 3 },
      { term: 'ceiling fan', weight: 3 },
      { term: 'ac ', weight: 2 },
      { term: 'fan ', weight: 2 },
      { term: 'desk', weight: 2 },
      { term: 'bench', weight: 2 },
      { term: 'chair', weight: 2 },
      { term: 'podium', weight: 3 },
      { term: 'classroom', weight: 2 },
      { term: 'door ', weight: 2 },
      { term: 'window', weight: 2 },
      { term: 'lock', weight: 2 },
      { term: 'microphone', weight: 3 },
      { term: 'speaker', weight: 2 },
    ],
  },
];

function detectIssueCategory(
  title: string,
  description: string,
  selectedCategory: IssueCategory,
): {
  category: IssueCategory;
  matchedTerms: string[];
} {
  const combined = ` ${title} ${description} `.toLowerCase();
  let bestCategory: IssueCategory = selectedCategory;
  let bestScore = 0;
  let bestMatches: string[] = [];

  for (const rule of CATEGORY_RULES) {
    const matched = rule.terms.filter(({ term }) => combined.includes(term));
    const score = matched.reduce((sum, item) => sum + item.weight, 0);
    if (score > bestScore) {
      bestScore = score;
      bestMatches = matched.map((m) => m.term.trim());
      bestCategory = rule.category;
    }
  }

  return {
    category: bestScore > 0 ? bestCategory : selectedCategory,
    matchedTerms: bestMatches,
  };
}

export interface SolutionPlan {
  suggestedDepartment: CampusDepartment;
  proposedSolution: string;
  expectedNextAction: string;
  suggestedActions: string[];
  subIssueLabel: string;
}

/**
 * Generates problem-specific solutions, 3-4 practical remediation steps, and a clear
 * expected next action tailored to the exact issue described in the report.
 * Never claims an issue is resolved before administrator verification.
 */
export function buildProposedSolutionAndActions(params: {
  category: IssueCategory;
  location: string;
  title: string;
  description: string;
  department?: CampusDepartment;
}): SolutionPlan {
  const text = ` ${params.title} ${params.description} `.toLowerCase();
  const loc = params.location;
  const defaultDept = params.department ?? mapCategoryToDepartment(params.category);

  switch (params.category) {
    case 'Wi-Fi & Internet': {
      const hasPortalAuth =
        /captive portal|wi-?fi login|network login|login page|login fail|cannot sign in|can't sign in|authentication|radius|invalid password|wrong password|dns error|ip address|dhcp/.test(
          text,
        );
      const hasDeadZone =
        /no signal|dead zone|cannot connect|can't connect|not visible|no internet|offline|no wi-?fi/.test(text);
      const hasDropouts = /drop|disconnect|unstable|cuts? out|timeout|keeps? losing|intermittent/.test(text);
      const hasSlow = /slow|lag|buffer|bandwidth|speed|latency|packet loss|loading/.test(text);

      if (hasPortalAuth) {
        return {
          suggestedDepartment: 'IT',
          subIssueLabel: 'Wi-Fi Authentication & Portal Issue',
          proposedSolution: `IT department should inspect the campus Wi-Fi captive portal, RADIUS authentication service, and DHCP/DNS lease allocation serving ${loc} so students can sign in reliably.`,
          expectedNextAction: `IT network administrator should test student authentication and DHCP lease assignment on the ${loc} subnet and post findings before closing.`,
          suggestedActions: [
            `Verify captive portal reachability, RADIUS authentication logs, and DNS resolution for devices connecting at ${loc}.`,
            'Check the DHCP IP address pool for exhaustion or stale client leases during peak class periods.',
            'Test a fresh student credential login from the affected area to confirm onboarding works without timeout.',
            'Share troubleshooting guidance or confirmed fix details via CampusPulse admin feedback once verified.',
          ],
        };
      }

      if (hasDeadZone) {
        return {
          suggestedDepartment: 'IT',
          subIssueLabel: 'Wi-Fi Outage / Dead Zone',
          proposedSolution: `IT department should inspect whether the wireless access point and PoE switch port serving ${loc} are powered, broadcasting the campus SSID, and providing adequate signal coverage.`,
          expectedNextAction: `IT technician should physically inspect the access point power/uplink status at ${loc} and verify SSID broadcast on site.`,
          suggestedActions: [
            `Inspect the wireless access point(s) and PoE switch port uplink serving ${loc} for power or cabling faults.`,
            'Verify that campus SSIDs are actively broadcasting on both 2.4 GHz and 5 GHz bands without VLAN misconfiguration.',
            'Measure signal strength across corners of the room to determine if AP repositioning or an additional unit is needed.',
            'Update report status and confirm connectivity restoration only after on-site testing succeeds.',
          ],
        };
      }

      if (hasDropouts) {
        return {
          suggestedDepartment: 'IT',
          subIssueLabel: 'Frequent Wi-Fi Disconnections',
          proposedSolution: `IT department should diagnose client overload, wireless channel interference, and switch uplink stability on the access point serving ${loc} to stop recurring disconnections.`,
          expectedNextAction: `IT network team should review access point client-load logs and uplink error counters for ${loc} and schedule stabilization.`,
          suggestedActions: [
            `Review access point concurrent-client counts, firmware health, and uplink packet-drop logs for ${loc}.`,
            'Check for co-channel interference and rebalance wireless channels or power levels across nearby access points.',
            'Evaluate adding a secondary access point or enabling wired Ethernet ports if high-density sessions regularly overload the AP.',
            'Monitor connection stability during the next scheduled class before marking the issue resolved.',
          ],
        };
      }

      if (hasSlow) {
        return {
          suggestedDepartment: 'IT',
          subIssueLabel: 'Slow Wi-Fi Bandwidth / High Latency',
          proposedSolution: `IT department should inspect bandwidth utilization, switch uplink throughput, and router QoS policies serving ${loc} to resolve severe slowdowns.`,
          expectedNextAction: `IT network support should run throughput and packet-loss diagnostics at ${loc} during active hours and report bottleneck causes.`,
          suggestedActions: [
            `Run speed, latency, and packet-loss tests at ${loc} on both wireless and upstream switch links.`,
            'Check router bandwidth caps, QoS policies, and heavy background traffic saturating the local VLAN.',
            'Inspect switch port negotiation (e.g., stuck at 100 Mbps instead of 1 Gbps) and replace degraded patch cables if found.',
            'Verify acceptable load times for campus LMS/academic portals and document results in resolution notes.',
          ],
        };
      }

      return {
        suggestedDepartment: 'IT',
        subIssueLabel: 'Campus Network Connectivity Issue',
        proposedSolution: `IT department should inspect wireless access point health, router configuration, and switch connectivity serving ${loc} to diagnose and address the reported network issue.`,
        expectedNextAction: `IT department should inspect the access point and switch uplink serving ${loc} and record diagnostic findings.`,
        suggestedActions: [
          `Inspect wireless access point status, router connectivity, and switch uplinks serving ${loc}.`,
          'Run signal quality, DHCP, and packet-loss diagnostics during active student usage hours.',
          'Apply configuration or hardware repairs as identified by diagnostics.',
          'Confirm stable connectivity on site and update the student through admin feedback.',
        ],
      };
    }

    case 'Electricity': {
      const hasHazard = /spark|shock|burn|smoke|smell|melted|exposed|short circuit|fire/.test(text);
      const hasBreaker = /trip|tripping|breaker|mcb|fuse|overload|phase/.test(text);
      const hasOutage = /outage|blackout|no power|no electricity|power cut|completely off|power gone/.test(text);
      const hasLightOrSocket = /light|bulb|tube|flicker|socket|plug|switchboard|switch/.test(text);

      if (hasHazard) {
        return {
          suggestedDepartment: 'Electrical',
          subIssueLabel: 'Electrical Safety Hazard (Spark / Wiring Fault)',
          proposedSolution: `Electrical maintenance team should immediately isolate the circuit at ${loc}, restrict access around the hazardous fixture, and inspect the switchboard, socket, and wiring for insulation or short-circuit faults.`,
          expectedNextAction: `Electrical team should immediately de-energize the affected circuit at ${loc}, cordon off the fault point, and perform a licensed safety inspection.`,
          suggestedActions: [
            `Immediately switch off the dedicated circuit breaker serving ${loc} and keep students clear of the affected point.`,
            'Inspect the damaged switchboard, socket, or exposed wiring for short circuits, loose terminals, or heat damage.',
            'Replace charred components or compromised cabling using rated parts and test earthing/RCD protection.',
            'Re-energize and mark resolved only after a certified electrician verifies safe load operation.',
          ],
        };
      }

      if (hasBreaker) {
        return {
          suggestedDepartment: 'Electrical',
          subIssueLabel: 'Repeated Circuit Breaker Tripping',
          proposedSolution: `Electrical maintenance team should audit the circuit load, breaker rating, and connected equipment at ${loc} to eliminate recurring breaker trips safely.`,
          expectedNextAction: `Electrical team should inspect the distribution panel and measure peak current draw on the tripping circuit at ${loc}.`,
          suggestedActions: [
            `Inspect the distribution board, MCB/RCCB rating, and terminal tightness for the circuit feeding ${loc}.`,
            'Measure current draw when classroom or lab equipment runs simultaneously to check for circuit overload or ground leakage.',
            'Redistribute high-draw outlets across separate phases/circuits or replace a weakened breaker if defective.',
            'Run a controlled load test and record verification findings in CampusPulse resolution notes.',
          ],
        };
      }

      if (hasOutage) {
        return {
          suggestedDepartment: 'Electrical',
          subIssueLabel: 'Localized Power Outage',
          proposedSolution: `Electrical maintenance team should inspect the feeder panel, sub-distribution board, and backup power handover serving ${loc} to locate the cause of the outage and restore supply.`,
          expectedNextAction: `Electrical technician should check the main feeder and floor distribution panel for ${loc} and post an estimated restoration update.`,
          suggestedActions: [
            `Check the floor sub-distribution board, main feeder breakers, and fuse status supplying ${loc}.`,
            'Verify whether the outage is isolated to one room circuit or affects the wider building wing.',
            'Confirm UPS or backup generator handover if academic labs or scheduled exams are impacted.',
            'Restore supply after verifying circuit safety and notify affected students via admin feedback.',
          ],
        };
      }

      if (hasLightOrSocket) {
        return {
          suggestedDepartment: 'Electrical',
          subIssueLabel: 'Faulty Lighting or Power Sockets',
          proposedSolution: `Electrical maintenance team should inspect the faulty lights, ballasts, switches, or wall sockets at ${loc} and replace defective electrical fittings.`,
          expectedNextAction: `Electrical maintenance should visit ${loc} with replacement tubes/switches/sockets to test and repair the reported fixtures.`,
          suggestedActions: [
            `Test the non-functioning light fixtures, tube ballasts/drivers, or wall sockets reported at ${loc}.`,
            'Check switchboard wiring continuity and loose neutral/live connections safely with circuit isolated.',
            'Replace burned-out fixtures, flickering drivers, or damaged wall outlets and test every repaired point.',
            'Update the report status to Resolved once full lighting or socket operation is confirmed.',
          ],
        };
      }

      return {
        suggestedDepartment: 'Electrical',
        subIssueLabel: 'Electrical Maintenance Fault',
        proposedSolution: `Electrical maintenance team should inspect the power supply, distribution panel, switches, and electrical fixtures at ${loc} to diagnose and safely repair the reported issue.`,
        expectedNextAction: `Electrical maintenance should perform an on-site electrical safety and voltage inspection at ${loc}.`,
        suggestedActions: [
          `Inspect breakers, wiring, sockets, and fixtures at ${loc} for electrical faults or voltage instability.`,
          'Isolate any unsafe circuit immediately if heat, arcing, or loose connections are discovered.',
          'Repair or replace defective electrical components according to campus safety standards.',
          'Confirm stable power operation and document work completed in resolution notes.',
        ],
      };
    }

    case 'Water Supply': {
      const hasCooler = /cooler|drinking|purifier|filter|chilled|dispenser/.test(text);
      const hasLeak = /leak|leaking|overflow|flood|burst|drip|puddle|wet floor/.test(text);
      const hasQuality = /dirty|muddy|brown|yellow|smell|taste|contaminat|rust|unclean water/.test(text);

      if (hasQuality) {
        return {
          suggestedDepartment: 'Plumbing',
          subIssueLabel: 'Water Quality / Contamination Concern',
          proposedSolution: `Plumbing and water maintenance team should temporarily take the affected water point at ${loc} out of service, inspect filters and supply tanks, and flush/test water quality before reopening.`,
          expectedNextAction: `Plumbing team should place an out-of-service notice at ${loc}, inspect the inlet filter and storage tank, and collect a clarity/quality check.`,
          suggestedActions: [
            `Temporarily mark the affected tap or drinking station at ${loc} out of service until water quality is verified.`,
            'Inspect purifier filter cartridges, sediment traps, and the connected overhead storage tank for contamination.',
            'Flush the affected supply line and replace fouled filter elements or schedule tank cleaning.',
            'Reopen and mark resolved only after clean, odor-free water flow is verified.',
          ],
        };
      }

      if (hasLeak) {
        return {
          suggestedDepartment: 'Plumbing',
          subIssueLabel: 'Water Pipe / Fixture Leak',
          proposedSolution: `Plumbing team should shut off the local isolation valve at ${loc}, inspect the leaking pipe joint, tap, or cooler drain line, and repair or replace the damaged fitting to prevent water waste and slip hazards.`,
          expectedNextAction: `Plumbing technician should close the local valve at ${loc} to stop active leakage, inspect the damaged joint/valve, and coordinate floor drying.`,
          suggestedActions: [
            `Locate and shut off the local isolation valve serving ${loc} to contain active leakage immediately.`,
            'Inspect the leaking pipe joint, tap spindle/washer, float valve, or drain trap to pinpoint the failure.',
            'Replace worn seals, cracked fittings, or faulty valves and pressure-test the line for further drips.',
            'Coordinate with Housekeeping to dry wet flooring and confirm leak containment in resolution notes.',
          ],
        };
      }

      if (hasCooler) {
        return {
          suggestedDepartment: 'Plumbing',
          subIssueLabel: 'Drinking Water Cooler Malfunction',
          proposedSolution: `Plumbing and maintenance team should inspect the drinking water cooler inlet valve, filter unit, pressure line, and cooling system at ${loc} to restore clean drinking water.`,
          expectedNextAction: `Plumbing/maintenance technician should inspect the water cooler supply valve, filter blockage, and power/cooling unit at ${loc}.`,
          suggestedActions: [
            `Check the water supply inlet valve, riser pressure, and float switch feeding the cooler at ${loc}.`,
            'Inspect internal filter cartridges for clogging and clean the dispensing spouts and drip tray.',
            'Test cooling unit power/thermostat (escalating to Electrical if an electrical fault is present).',
            'Arrange a temporary drinking water alternative if repair takes longer than a few hours, and confirm restoration once verified.',
          ],
        };
      }

      return {
        suggestedDepartment: 'Plumbing',
        subIssueLabel: 'Water Supply Outage / Low Pressure',
        proposedSolution: `Plumbing team should inspect the building overhead tank levels, riser valves, booster pump, and tap aerators serving ${loc} to restore normal water pressure.`,
        expectedNextAction: `Plumbing team should check building tank levels, floor isolation valves, and booster pump pressure serving ${loc}.`,
        suggestedActions: [
          `Inspect building water tank levels, floor riser valves, and booster pump operation serving ${loc}.`,
          'Check for pipeline airlocks, partially closed gate valves, or clogged tap strainers/aerators.',
          'Verify consistent water pressure across adjacent taps on the same floor after adjustment.',
          'Notify affected students via admin feedback if temporary supply shutoff is required during maintenance.',
        ],
      };
    }

    case 'Lab Equipment': {
      const hasSoftware = /software|os |windows|linux|boot|login|license|crash|install|compiler|ide|freeze|slow pc/.test(text);
      const hasCablesOrPeripherals = /cable|cord|mouse|keyboard|monitor|hdmi|usb|missing|chair|bench/.test(text);
      const hasInstrument = /oscilloscope|microscope|multimeter|spectrometer|soldering|kit|sensor|board|apparatus|generator|machine|calibrat/.test(text);

      if (hasSoftware) {
        return {
          suggestedDepartment: 'Lab Technical',
          subIssueLabel: 'Lab Workstation Software / OS Failure',
          proposedSolution: `Lab technical staff (with IT support if licensing or network login is involved) should inspect the affected workstations at ${loc}, diagnose the software or OS fault, and restore a working lab image.`,
          expectedNextAction: `Lab technician should inspect the affected PCs at ${loc}, verify software license/OS error logs, and test a student login.`,
          suggestedActions: [
            `Inspect the reported workstations at ${loc} and record exact OS, login, or application error messages.`,
            'Verify required software licenses, environment paths, or network server connectivity with IT if needed.',
            'Repair or re-image faulty workstations and test required lab tools before the next scheduled practical.',
            'Inform students and faculty via admin feedback if backup systems are temporarily assigned.',
          ],
        };
      }

      if (hasInstrument) {
        return {
          suggestedDepartment: 'Lab Technical',
          subIssueLabel: 'Faulty Laboratory Instrument / Apparatus',
          proposedSolution: `Lab technician should inspect and bench-test the reported laboratory instruments at ${loc}, tag defective units out of service, and arrange calibration, repair, or backup apparatus.`,
          expectedNextAction: `Lab technician should inspect the specific faulty instruments at ${loc}, log serial/bench condition, and tag unsafe or inaccurate units out of service.`,
          suggestedActions: [
            `Bench-test the reported laboratory instruments at ${loc} (checking power supply, probes/leads, and calibration accuracy).`,
            'Tag non-functional or inaccurate units clearly as Out of Service to prevent failed experiments or safety issues.',
            'Provide spare instruments or reassign student groups to working benches before upcoming practical sessions.',
            'Log repair or vendor replacement requests and update CampusPulse once verified equipment is back online.',
          ],
        };
      }

      if (hasCablesOrPeripherals) {
        return {
          suggestedDepartment: 'Lab Technical',
          subIssueLabel: 'Missing or Damaged Lab Peripherals & Workstations',
          proposedSolution: `Lab technical staff should audit the affected benches at ${loc}, replace damaged or missing cables, monitors, or peripherals from lab stock, and test each workstation.`,
          expectedNextAction: `Lab technician should inventory the affected benches at ${loc} and replace missing cables or faulty peripherals from stores.`,
          suggestedActions: [
            `Audit all reported benches in ${loc} to list missing power/display cables or damaged keyboards, mice, and monitors.`,
            'Issue replacement peripherals or cords from lab/IT inventory and secure cable management.',
            'Power on and verify display, input devices, and network connectivity at each repaired station.',
            'Document replaced items in resolution notes once all affected stations pass testing.',
          ],
        };
      }

      return {
        suggestedDepartment: 'Lab Technical',
        subIssueLabel: 'Laboratory Equipment Fault',
        proposedSolution: `Lab technician should inspect the reported laboratory equipment at ${loc}, document its physical and functional condition, and coordinate repair or replacement.`,
        expectedNextAction: `Lab technician should perform an on-site hardware check at ${loc} and log the condition of the faulty unit(s).`,
        suggestedActions: [
          `Inspect and test the reported laboratory equipment at ${loc} and document its exact defect.`,
          'Tag faulty units out of service until repaired or replaced so scheduled lab work is not disrupted.',
          'Prepare backup workstations or apparatus if practical exams or labs are scheduled soon.',
          'Post status updates and confirm operational readiness in resolution notes after testing.',
        ],
      };
    }

    case 'Classroom Maintenance': {
      const hasAv = /projector|hdmi|vga|screen|smartboard|mic|microphone|speaker|audio|podium/.test(text);
      const hasHvac = /ac |air conditioner|cooling|hot|heat|ceiling fan|fan |ventilation|stuffy/.test(text);
      const hasDoorWindow = /door|lock|latch|hinge|window|glass|shutter|curtain|blind/.test(text);
      const hasFurniture = /desk|bench|chair|table|whiteboard|blackboard|board|broken|seat/.test(text);

      if (hasAv) {
        return {
          suggestedDepartment: 'Maintenance',
          subIssueLabel: 'Classroom AV / Projector Fault',
          proposedSolution: `Maintenance and AV/IT support should inspect the projector, podium HDMI/VGA cables, wall-plate connector, or audio system in ${loc} and restore reliable display/sound before upcoming lectures.`,
          expectedNextAction: `Maintenance AV technician should test the podium cable, projector input, and audio equipment in ${loc} with a diagnostic laptop.`,
          suggestedActions: [
            `Inspect the podium HDMI/VGA cable, wall coupler, and projector input ports in ${loc} for loose or damaged connectors.`,
            'Check projector lamp brightness, filter dust, or microphone/speaker battery and amplifier connections.',
            'Replace faulty cables or recalibrate display/audio output and verify stability for at least 10 minutes.',
            'Confirm classroom AV readiness in resolution notes before closing the report.',
          ],
        };
      }

      if (hasHvac) {
        const isFanOnly = /fan/.test(text) && !/ac |air conditioner|cooling/.test(text);
        return {
          suggestedDepartment: isFanOnly ? 'Electrical' : 'Maintenance',
          subIssueLabel: isFanOnly ? 'Classroom Fan Fault' : 'Classroom AC / Ventilation Issue',
          proposedSolution: isFanOnly
            ? `Electrical maintenance team should inspect the non-working or noisy ceiling fan(s), regulator switch, and capacitor in ${loc} to restore safe classroom airflow.`
            : `Facilities maintenance team should inspect the air conditioning unit, thermostat controls, filter cleanliness, and power supply in ${loc} to restore proper cooling and ventilation.`,
          expectedNextAction: isFanOnly
            ? `Electrical technician should inspect the fan regulator, capacitor, and mounting bolts in ${loc} and repair or replace faulty parts.`
            : `Maintenance HVAC technician should inspect the AC filters, thermostat, breaker, and refrigerant/condenser operation in ${loc}.`,
          suggestedActions: isFanOnly
            ? [
                `Inspect the affected ceiling fan switch, speed regulator, capacitor, and power circuit in ${loc}.`,
                'Check fan mounting and bearings if wobbling or loud noise was reported, isolating the fan if unsafe.',
                'Replace defective capacitor, regulator, or fan unit and test all speed settings.',
                'Confirm smooth, quiet operation in CampusPulse resolution notes.',
              ]
            : [
                `Inspect the AC unit power breaker, remote/thermostat settings, and air intake filters in ${loc}.`,
                'Clean clogged filters and check condensate drain line or outdoor condenser operation.',
                'Schedule specialized HVAC servicing if refrigerant or compressor repair is needed and advise faculty on room ventilation.',
                'Verify stable classroom temperature and document work completed before marking resolved.',
              ],
        };
      }

      if (hasDoorWindow) {
        return {
          suggestedDepartment: 'Maintenance',
          subIssueLabel: 'Classroom Door / Window / Lock Repair',
          proposedSolution: `Facilities maintenance team should inspect the damaged door, lock, hinges, or window hardware in ${loc} to restore room security and safe operation.`,
          expectedNextAction: `Maintenance carpenter/technician should inspect the door/window hardware at ${loc} and secure any loose glass or faulty locks.`,
          suggestedActions: [
            `Inspect the reported door lock, hinges, window latch, or glass panes in ${loc} for immediate safety risks.`,
            'Secure or cordon off cracked glass or jammed doors to prevent student injury.',
            'Repair or replace the damaged lockset, hinge, or window pane and test smooth opening/closing.',
            'Confirm secure operation in resolution notes once completed.',
          ],
        };
      }

      if (hasFurniture) {
        return {
          suggestedDepartment: 'Maintenance',
          subIssueLabel: 'Classroom Furniture / Board Maintenance',
          proposedSolution: `Facilities maintenance team should inspect the damaged desks, chairs, benches, or teaching board in ${loc}, remove any unsafe broken pieces, and repair or replace the furniture.`,
          expectedNextAction: `Facilities maintenance should inspect the damaged classroom fixtures in ${loc}, tag unsafe seats, and schedule carpentry/welding repair.`,
          suggestedActions: [
            `Inspect broken desks, benches, chairs, or board mounts in ${loc} for protruding screws, sharp edges, or collapse hazards.`,
            'Move unsafe furniture out of active seating rows immediately before the next lecture.',
            'Repair welded frames/wooden tops or swap in spare classroom furniture from inventory.',
            'Verify classroom seating capacity and usability before marking the report resolved.',
          ],
        };
      }

      return {
        suggestedDepartment: 'Maintenance',
        subIssueLabel: 'Classroom Facility Maintenance',
        proposedSolution: `Facilities maintenance team should perform an on-site inspection in ${loc} to repair the reported classroom defect and verify usability before scheduled lectures.`,
        expectedNextAction: `Facilities maintenance should visit ${loc} between lecture slots to inspect the reported classroom issue and log required parts.`,
        suggestedActions: [
          `Dispatch a facilities maintenance technician to inspect the reported defect in ${loc}.`,
          'Assess whether temporary classroom reallocation is needed if lectures are disrupted.',
          'Complete required repairs or log replacement parts with an estimated completion date.',
          'Confirm classroom usability and post resolution details once verified.',
        ],
      };
    }

    case 'Cleanliness & Sanitation': {
      const hasWashroom = /washroom|restroom|toilet|urinal|basin|sink|flush|soap|tissue/.test(text);
      const hasWaste = /garbage|trash|bin|dustbin|waste|overflow|litter|pile/.test(text);
      const hasPestOrSpill = /spill|vomit|mud|water on floor|slippery|pest|rat|cockroach|mosquito|insect/.test(text);

      if (hasWashroom) {
        return {
          suggestedDepartment: 'Housekeeping',
          subIssueLabel: 'Washroom Sanitation & Restocking',
          proposedSolution: `Housekeeping department should dispatch staff to deeply clean, disinfect, deodorize, and restock hygiene supplies in the washroom at ${loc} (and escalate any broken flush or tap to Plumbing).`,
          expectedNextAction: `Housekeeping supervisor should assign sanitation staff to clean and restock ${loc} immediately and inspect drainage/flush functionality.`,
          suggestedActions: [
            `Dispatch housekeeping staff for immediate scrubbing, disinfection, and odor control at ${loc}.`,
            'Restock handwash soap, tissue, and sanitation supplies and empty washroom bins.',
            'Check whether blocked drains, leaking taps, or faulty flushes are contributing and log a Plumbing handoff if needed.',
            'Increase peak-hour cleaning checklist rounds and confirm completion via admin update.',
          ],
        };
      }

      if (hasWaste) {
        return {
          suggestedDepartment: 'Housekeeping',
          subIssueLabel: 'Overflowing Waste / Garbage Accumulation',
          proposedSolution: `Housekeeping department should clear the accumulated garbage at ${loc}, sanitize the bin zone, and adjust bin capacity or collection frequency during peak student breaks.`,
          expectedNextAction: `Housekeeping team should clear overflowing bins at ${loc}, sanitize the surrounding area, and verify spare liners are installed.`,
          suggestedActions: [
            `Clear all overflowing dustbins and surrounding litter at ${loc} immediately.`,
            'Wash and disinfect the bin area to eliminate foul odor and prevent pest attraction.',
            'Replace bin liners and evaluate adding an extra bin or mid-day collection pass during rush hours.',
            'Confirm cleared area in CampusPulse resolution notes after supervisor inspection.',
          ],
        };
      }

      if (hasPestOrSpill) {
        return {
          suggestedDepartment: 'Housekeeping',
          subIssueLabel: 'Spill Cleanup / Pest Hygiene Issue',
          proposedSolution: `Housekeeping department should promptly clean and sanitize the spill or hygiene hazard at ${loc}, place wet-floor caution signage if slippery, and schedule pest-control inspection if pests were reported.`,
          expectedNextAction: `Housekeeping staff should deploy caution signage, clean and disinfect ${loc}, and escalate to pest control if infestation signs exist.`,
          suggestedActions: [
            `Place caution signage if the surface at ${loc} is wet or slippery to prevent student falls.`,
            'Clean, mop, and disinfect the affected area thoroughly using appropriate sanitation supplies.',
            'Inspect nearby drains, bins, or food storage points if pests/insects were mentioned and schedule targeted pest control.',
            'Verify clean, dry, and hygienic conditions before updating the report to Resolved.',
          ],
        };
      }

      return {
        suggestedDepartment: 'Housekeeping',
        subIssueLabel: 'Area Cleaning & Sanitation',
        proposedSolution: `Housekeeping department should inspect and thoroughly clean ${loc}, remove accumulated dust or litter, and verify hygiene standards.`,
        expectedNextAction: `Housekeeping supervisor should inspect ${loc} and assign cleaning staff to restore sanitation standards.`,
        suggestedActions: [
          `Dispatch housekeeping staff to sweep, mop, and sanitize ${loc}.`,
          'Empty waste containers and wipe down high-touch surfaces and desks.',
          'Review routine cleaning frequency for this location if complaints are recurring.',
          'Confirm inspection completion in CampusPulse resolution notes.',
        ],
      };
    }

    case 'Canteen Overcrowding': {
      const hasQueue = /queue|line|billing|counter|wait|token|payment|cash|upi|slow service/.test(text);
      const hasSeating = /seat|chair|table|standing|space|dining|crowd/.test(text);

      if (hasQueue) {
        return {
          suggestedDepartment: 'Canteen',
          subIssueLabel: 'Canteen Billing Queue Congestion',
          proposedSolution: `Canteen operations team should inspect peak-hour billing counter bottlenecks at ${loc}, deploy an additional cash/UPI express counter during lunch breaks, and separate quick-pickup items from cooked meal queues.`,
          expectedNextAction: `Canteen manager should observe peak-hour queue wait times at ${loc} and plan an express billing/pickup counter for rush periods.`,
          suggestedActions: [
            `Observe queue length and average billing wait time at ${loc} during peak lunch and break windows.`,
            'Open an additional billing counter or dedicated UPI quick-token lane during synchronized class breaks.',
            'Separate pre-packed snacks/beverages from hot-meal pickup to speed up queue throughput.',
            'Share operational changes with students via admin feedback and monitor queues over the next 3 days.',
          ],
        };
      }

      if (hasSeating) {
        return {
          suggestedDepartment: 'Canteen',
          subIssueLabel: 'Canteen Seating & Dining Space Shortage',
          proposedSolution: `Canteen operations team should review seating layout, table clearing speed, and overflow capacity at ${loc} to reduce dining overcrowding during peak breaks.`,
          expectedNextAction: `Canteen supervisor should audit seating utilization and table turnover at ${loc} during peak lunch hours.`,
          suggestedActions: [
            `Audit available tables, broken chairs, and peak-hour seating turnover at ${loc}.`,
            'Assign dedicated clearing staff during lunch breaks so vacated tables are cleaned and reusable quickly.',
            'Evaluate adding high-top overflow tables or covered outdoor seating if dining space is saturated.',
            'Coordinate with campus administration on staggered break timings if overcrowding persists.',
          ],
        };
      }

      return {
        suggestedDepartment: 'Canteen',
        subIssueLabel: 'Canteen Peak-Hour Overcrowding',
        proposedSolution: `Canteen operations team should inspect peak-hour queue flow, counter staffing, and seating layout at ${loc} to reduce wait times and congestion.`,
        expectedNextAction: `Canteen management should conduct a peak-hour walkthrough at ${loc} to identify counter and seating bottlenecks.`,
        suggestedActions: [
          `Review peak-hour crowd flow, counter staffing, and seating capacity at ${loc}.`,
          'Test a dedicated express pickup or digital payment lane during rush hours.',
          'Improve directional queue dividers so waiting lines do not block dining entrances.',
          'Record implemented improvements in admin feedback and monitor student wait times.',
        ],
      };
    }

    default: {
      const hasElevatorOrStairs = /elevator|lift|stair|railing|handrail|step|ramp|slippery|floor tile/.test(text);
      const hasOutdoorLightOrGate = /street light|corridor light|parking|gate|security|pathway|road|pothole/.test(text);

      if (hasElevatorOrStairs) {
        return {
          suggestedDepartment: 'Maintenance',
          subIssueLabel: 'Elevator / Staircase / Accessibility Safety Issue',
          proposedSolution: `Facilities maintenance team should inspect the reported elevator, staircase, handrail, or ramp at ${loc} promptly, barricade any unsafe section, and schedule certified mechanical or civil repair.`,
          expectedNextAction: `Facilities maintenance should immediately inspect the safety condition at ${loc} and restrict access if fall or entrapment risk exists.`,
          suggestedActions: [
            `Inspect the reported elevator, staircase, railing, or ramp at ${loc} for immediate physical safety hazards.`,
            'Place warning barriers or out-of-service signage if there is a trip, fall, or entrapment risk.',
            'Dispatch certified elevator vendor or civil maintenance crew to complete structural/mechanical repairs.',
            'Verify safe student accessibility before marking the issue resolved.',
          ],
        };
      }

      if (hasOutdoorLightOrGate) {
        const isLight = /light|dark|lamp/.test(text);
        const dept: CampusDepartment = isLight ? 'Electrical' : 'Maintenance';
        return {
          suggestedDepartment: dept,
          subIssueLabel: isLight ? 'Campus Pathway / Corridor Lighting Issue' : 'Campus Grounds & Access Maintenance',
          proposedSolution: isLight
            ? `Electrical maintenance team should inspect the non-working corridor or campus pathway lighting at ${loc} to restore evening visibility and student safety.`
            : `Campus facilities maintenance should inspect the reported pathway, gate, or parking infrastructure defect at ${loc} and plan civil/maintenance repair.`,
          expectedNextAction: `${dept} team should perform an on-site inspection at ${loc} and log required repair materials and schedule.`,
          suggestedActions: [
            `Conduct an on-site inspection at ${loc} to verify the exact infrastructure defect and safety impact.`,
            isLight
              ? 'Check fixture wiring, timer/photocell switch, and lamp units and replace failed lighting.'
              : 'Mark any hazardous pavement, gate, or barrier defect clearly until repaired.',
            'Complete corrective maintenance or assign specialized campus trade support as needed.',
            'Verify safe, normal operation and document completion in CampusPulse resolution notes.',
          ],
        };
      }

      return {
        suggestedDepartment: defaultDept,
        subIssueLabel: 'General Campus Infrastructure Issue',
        proposedSolution: `${defaultDept} team should conduct an on-site inspection at ${loc} to evaluate the reported problem, identify root causes, and execute corrective maintenance.`,
        expectedNextAction: `${defaultDept} supervisor should inspect ${loc} on site, verify scope and safety impact, and post an action timeline.`,
        suggestedActions: [
          `Schedule a targeted on-site inspection at ${loc} based on the submitted report description.`,
          'Assess immediate safety, accessibility, or academic impact for students and staff.',
          'Assign the appropriate technical unit with required tools/parts and track repair progress.',
          'Confirm verified completion in resolution notes before updating status to Resolved.',
        ],
      };
    }
  }
}

export function detectRuleBasedDuplicate(
  title: string,
  location: string,
  category: IssueCategory,
  existingReports: ExistingReportBrief[],
): { possibleDuplicate: boolean; duplicateReason: string; matchCount: number } {
  const normalizedLocation = location.toLowerCase().trim();
  const titleTokens = new Set(
    title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w)),
  );

  const matches = existingReports.filter((rep) => {
    if (rep.status === 'Resolved' || rep.status === 'Rejected') return false;
    const sameCategory = rep.category.toLowerCase() === category.toLowerCase();
    const repLoc = rep.location.toLowerCase();
    const locationOverlap =
      normalizedLocation.length >= 3 &&
      (repLoc.includes(normalizedLocation) || normalizedLocation.includes(repLoc));

    const repTokens = rep.title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
    const sharedTokens = repTokens.filter((t) => titleTokens.has(t)).length;

    return (sameCategory && locationOverlap) || (sameCategory && sharedTokens >= 2);
  });

  if (matches.length > 0) {
    const sample = matches[0];
    return {
      possibleDuplicate: true,
      duplicateReason: `Matched ${matches.length} open report(s) in ${sample.category} near "${sample.location}" (e.g., "${sample.title}").`.slice(
        0,
        FIELD_LIMITS.DUPLICATE_REASON_MAX,
      ),
      matchCount: matches.length,
    };
  }

  return {
    possibleDuplicate: false,
    duplicateReason: 'No matching open reports found in the same category and location.',
    matchCount: 0,
  };
}

function buildGroundedSummary(params: {
  title: string;
  description: string;
  location: string;
  category: IssueCategory;
  affectedPeople: number;
}): string {
  const cleanDesc = params.description.replace(/\s+/g, ' ').trim();
  const sentences = cleanDesc
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);

  let coreDetail = sentences[0] || cleanDesc;
  if (sentences.length >= 2 && coreDetail.length < 130) {
    const second = sentences[1];
    if (coreDetail.length + second.length + 1 <= 260) {
      coreDetail = `${coreDetail} ${second}`;
    }
  }
  coreDetail = coreDetail.replace(/\.+$/, '');

  const descLower = coreDetail.toLowerCase();
  const locMentioned =
    params.location.length >= 3 &&
    descLower.includes(params.location.toLowerCase().split(',')[0].trim());

  const prefix = locMentioned
    ? `${params.category} report: `
    : `${params.category} issue at ${params.location}: `;

  const affectedPhrase =
    params.affectedPeople > 0
      ? ` Reported impact: ~${params.affectedPeople} ${params.affectedPeople === 1 ? 'student/person' : 'students/people'}.`
      : '';

  return `${prefix}${coreDetail}.${affectedPhrase}`.slice(0, FIELD_LIMITS.AI_SUMMARY_MAX);
}

function evaluateUrgencyWithReason(params: {
  combinedText: string;
  severity: SeverityLevel;
  affectedPeople: number;
  category: IssueCategory;
}): { urgency: SeverityLevel; urgencyReason: string } {
  const criticalHazardTerms = [
    'spark', 'shock', 'fire', 'smoke', 'short circuit', 'burning', 'melted',
    'exposed wire', 'flood', 'gas leak', 'stuck in lift', 'elevator stuck', 'emergency', 'unsafe', 'hazard',
  ];
  const highDisruptionTerms = [
    'outage', 'blackout', 'down', 'no water', 'no power', 'no electricity',
    'completely', 'blocked', 'exam', 'assessment', 'practical', 'cannot connect',
    'overflow', 'leaking heavily', 'broken', 'unusable', 'contaminat',
  ];

  const matchedCritical = criticalHazardTerms.filter((k) => params.combinedText.includes(k));
  const matchedDisruption = highDisruptionTerms.filter((k) => params.combinedText.includes(k));

  let urgency: SeverityLevel = params.severity;
  const reasons: string[] = [];

  if (matchedCritical.length > 0) {
    urgency = params.severity === 'Low' ? 'High' : 'Critical';
    reasons.push(
      `Safety/hazard indicators detected in the report ("${matchedCritical.slice(0, 3).join('", "')}")`,
    );
  } else if (matchedDisruption.length > 0) {
    if (params.severity === 'Medium') {
      urgency = 'High';
      reasons.push(
        `Escalated from Medium to High due to active service/academic disruption cues ("${matchedDisruption.slice(0, 3).join('", "')}")`,
      );
    } else if (params.severity === 'High' && params.affectedPeople >= 50) {
      urgency = 'Critical';
      reasons.push(
        `Escalated to Critical due to active disruption ("${matchedDisruption.slice(0, 2).join('", "')}") impacting ${params.affectedPeople} reported people`,
      );
    } else {
      reasons.push(
        `Service disruption terms detected ("${matchedDisruption.slice(0, 3).join('", "')}") reinforcing ${urgency} urgency`,
      );
    }
  } else {
    reasons.push(`Aligned with reporter-assessed ${params.severity} severity for this ${params.category.toLowerCase()} issue`);
  }

  if (params.affectedPeople >= 100) {
    if (urgency === 'Low') urgency = 'Medium';
    reasons.push(`large reported impact scope (${params.affectedPeople} students/people affected)`);
  } else if (params.affectedPeople >= 30) {
    reasons.push(`moderate-to-wide impact (${params.affectedPeople} students/people affected)`);
  } else if (params.affectedPeople > 0) {
    reasons.push(`localized impact (${params.affectedPeople} ${params.affectedPeople === 1 ? 'person' : 'people'} reported affected)`);
  } else {
    reasons.push('affected student count was not specified by the reporter');
  }

  const urgencyReason = `${urgency} urgency: ${reasons.join('; ')}.`.slice(
    0,
    FIELD_LIMITS.URGENCY_REASON_MAX,
  );

  return { urgency, urgencyReason };
}

/**
 * Comprehensive, problem-specific Rule-Based Analysis engine grounded strictly in the
 * submitted report description and fields. Used automatically when Gemini AI is unavailable
 * (e.g., HTTP 429 or 503) and ALWAYS clearly labelled as "Rule-Based Analysis" (never Gemini AI).
 */
export function runRuleBasedAnalysis(
  input: ReportSubmissionInput,
  existingReports: ExistingReportBrief[],
  options?: {
    fallbackNotice?: string;
    fallbackReasonCode?: FallbackReasonCode;
    attemptsMade?: number;
  },
): ReportAnalysisResponse {
  const title = input.title.trim().slice(0, FIELD_LIMITS.TITLE_MAX);
  const description = input.description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX);
  const location = input.location.trim().slice(0, FIELD_LIMITS.LOCATION_MAX);
  const rawAffected = Number(input.affectedPeople);
  const affectedPeople =
    Number.isFinite(rawAffected) && rawAffected > 0
      ? Math.min(FIELD_LIMITS.AFFECTED_MAX, Math.round(rawAffected))
      : 0;

  const combined = ` ${title} ${description} `.toLowerCase();
  const detected = detectIssueCategory(title, description, input.category);
  const detectedCategory = detected.category;

  const solutionPlan = buildProposedSolutionAndActions({
    category: detectedCategory,
    location,
    title,
    description,
  });

  const { urgency, urgencyReason } = evaluateUrgencyWithReason({
    combinedText: combined,
    severity: input.severity,
    affectedPeople,
    category: detectedCategory,
  });

  const dup = detectRuleBasedDuplicate(title, location, detectedCategory, existingReports);

  const priorityResult = calculatePriority({
    severity: input.severity,
    affectedPeople,
    aiUrgency: urgency,
    possibleDuplicate: dup.possibleDuplicate,
    similarReportsCount: dup.matchCount,
  });

  const keywords = extractImportantKeywords(title, description, detectedCategory);
  const summary = buildGroundedSummary({
    title,
    description,
    location,
    category: detectedCategory,
    affectedPeople,
  });

  const mainProblem = `${solutionPlan.subIssueLabel} — ${title}`.slice(
    0,
    FIELD_LIMITS.AI_MAIN_PROBLEM_MAX,
  );
  const priorityReason = priorityResult.priorityReasons
    .join('; ')
    .slice(0, FIELD_LIMITS.PRIORITY_REASON_MAX);

  const signalSummary =
    detected.matchedTerms.length > 0
      ? `identified "${solutionPlan.subIssueLabel}" under ${detectedCategory} via description signals (${detected.matchedTerms.slice(0, 4).join(', ')})`
      : `classified under ${detectedCategory} (${solutionPlan.subIssueLabel}) based on the submitted report`;

  const reasoning = `Rule-Based Analysis ${signalSummary}, recommended ${solutionPlan.suggestedDepartment} department, and assigned ${urgencyReason}`.slice(
    0,
    FIELD_LIMITS.AI_REASONING_MAX,
  );

  return {
    category: detectedCategory,
    summary,
    mainProblem,
    location,
    affectedPeople,
    urgency,
    urgencyReason,
    suggestedDepartment: solutionPlan.suggestedDepartment,
    proposedSolution: solutionPlan.proposedSolution.slice(0, FIELD_LIMITS.PROPOSED_SOLUTION_MAX),
    expectedNextAction: solutionPlan.expectedNextAction.slice(0, FIELD_LIMITS.EXPECTED_NEXT_ACTION_MAX),
    suggestedActions: solutionPlan.suggestedActions
      .slice(0, 4)
      .map((a) => a.slice(0, FIELD_LIMITS.ARRAY_ITEM_MAX)),
    keywords,
    possibleDuplicate: dup.possibleDuplicate,
    duplicateReason: dup.duplicateReason,
    reasoning,
    analysisSource: 'rule-fallback',
    analysisProvider: 'Rule-Based Analysis',
    analysisStatus: 'Fallback Completed',
    fallbackReasonCode: options?.fallbackReasonCode ?? 'UPSTREAM_ERROR',
    fallbackNotice:
      options?.fallbackNotice ||
      'Gemini AI was unavailable. Rule-Based Analysis evaluated your report description and fields to generate a problem-specific summary, urgency reason, department recommendation, expected next action, and practical resolution steps.',
    attemptsMade: options?.attemptsMade ?? 0,
    priority: priorityResult.priority,
    priorityScore: priorityResult.priorityScore,
    priorityReason,
    priorityReasons: priorityResult.priorityReasons,
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Deterministic client-side safety-net fallback used ONLY if the server analysis endpoint
 * itself is unreachable, ensuring report submission to Firestore is never blocked.
 */
export function buildClientRuleBasedFallback(
  input: ReportSubmissionInput,
  existingReports: ExistingReportBrief[],
  reasonMessage?: string,
): ReportAnalysisResponse {
  return runRuleBasedAnalysis(input, existingReports, {
    fallbackReasonCode: 'UPSTREAM_ERROR',
    fallbackNotice:
      reasonMessage ||
      'Server analysis endpoint was unreachable. Rule-Based Analysis ran automatically from your submitted fields so your report could be saved without interruption.',
    attemptsMade: 0,
  });
}
