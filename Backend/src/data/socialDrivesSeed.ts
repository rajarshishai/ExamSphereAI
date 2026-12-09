import { SocialPillar } from '../models/SocialDrive';

export interface SeedSocialDrive {
  slug: string;
  pillar: SocialPillar;
  pillarLabel: string;
  badge: string;
  title: string;
  tagline: string;
  description: string;
  impactMetric: string;
  commitment: string;
  format: string;
  city: string;
  imageUrl: string;
  imageAlt: string;
  volunteersCount: number;
  skillsGained: string[];
  actionSteps: string[];
  partnerSuggestion: string;
  status: 'approved';
  isCurated: boolean;
}

export const CURATED_SOCIAL_DRIVES: SeedSocialDrive[] = [
  {
    slug: 'edu-weekend-tutoring',
    pillar: 'education',
    pillarLabel: 'Education & Digital Literacy',
    badge: 'Flagship Mentoring',
    title: 'Weekend Free Tutoring & Exam Mentoring',
    tagline: 'Two hours every Saturday to uplift first-generation learners',
    description:
      'Conduct structured weekend doubt-clearing and foundational Math, Science, and English sessions for underserved Class 6–12 students and competitive exam beginners.',
    impactMetric: '1,420+ Students Mentored',
    commitment: '2 hrs / weekend',
    format: 'In-Person / Live Hybrid',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Students collaborating and mentoring together in a bright study room',
    volunteersCount: 184,
    skillsGained: ['Teaching & Communication', 'Curriculum Design', 'Leadership'],
    actionSteps: [
      'Partner with a nearby government school, library, or community NGO for a 2-hour Saturday slot.',
      'Group students by learning level and focus on concept clarity plus weekly practice sheets.',
      'Track attendance and monthly score improvements to measure real academic growth.'
    ],
    partnerSuggestion: 'Local Municipal Schools, NGO Study Centers, or College NSS Units',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'edu-book-notes-bank',
    pillar: 'education',
    pillarLabel: 'Education & Digital Literacy',
    badge: 'Resource Equity',
    title: 'Community Book & Study-Notes Bank',
    tagline: 'Turn graduated seniors’ books into someone’s dream rank',
    description:
      'Collect gently used NCERTs, competitive reference guides, and verified handwritten/printed revision notes, catalog them by exam, and distribute them free to rural libraries.',
    impactMetric: '4,800+ Books Circulated',
    commitment: '1 drive / month',
    format: 'Campus & Neighborhood Drop-off',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Organized shelves of textbooks and study resources in a bright library',
    volunteersCount: 142,
    skillsGained: ['Supply Chain & Cataloging', 'Community Mobilization', 'Outreach'],
    actionSteps: [
      'Place labeled collection boxes in hostels, coaching hubs, and apartment lobbies after exam seasons.',
      'Sort books by stream (Class 10/12, JEE, NEET, UPSC, Banking) and repair torn covers.',
      'Deliver curated bundles to rural reading rooms and maintain a transparent checkout log.'
    ],
    partnerSuggestion: 'Public Libraries, Hostel Committees & Local Bookstores',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'edu-digital-safety',
    pillar: 'education',
    pillarLabel: 'Education & Digital Literacy',
    badge: 'Cyber Empowerment',
    title: 'Digital Safety & UPI Literacy Camps',
    tagline: 'Protect seniors and small vendors from online financial fraud',
    description:
      'Host hands-on neighborhood workshops helping senior citizens and small shopkeepers spot OTP/phishing scams, configure UPI safely, and access DigiLocker & public portals.',
    impactMetric: '950+ Citizens Trained',
    commitment: '3 hrs / bi-weekly',
    format: 'Neighborhood Workshop',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'People learning safe digital skills together on a laptop',
    volunteersCount: 118,
    skillsGained: ['Cyber Hygiene Education', 'Public Speaking', 'Empathy'],
    actionSteps: [
      'Prepare simple visual checklists in local languages covering fake QR codes, screen-share scams, and 2FA.',
      'Run 1-on-1 help desks at resident welfare halls, parks, or local markets.',
      'Help attendees enable bank transaction alerts and bookmark official government URLs.'
    ],
    partnerSuggestion: 'Resident Welfare Associations (RWAs) & Local Market Unions',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'edu-regional-aids',
    pillar: 'education',
    pillarLabel: 'Education & Digital Literacy',
    badge: 'Language Inclusion',
    title: 'Regional-Language Study Aids Collective',
    tagline: 'Break the English barrier for rural & vernacular aspirants',
    description:
      'Translate high-yield formula sheets, concept maps, and scholarship guides into regional languages so non-English-medium students can prepare with equal confidence.',
    impactMetric: '320+ Bilingual Guides Published',
    commitment: '2 hrs / week',
    format: 'Remote / Async Collaboration',
    city: 'Remote / Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Open notebooks and multilingual study guides on a bright desk',
    volunteersCount: 96,
    skillsGained: ['Technical Translation', 'Content Structuring', 'Open-Source Publishing'],
    actionSteps: [
      'Select core syllabus chapters where regional-language material is scarce.',
      'Pair subject-matter volunteers with fluent bilingual reviewers for accuracy.',
      'Publish downloadable PDFs and audio explainers under an open free-to-share license.'
    ],
    partnerSuggestion: 'Vernacular Medium Schools & Student Literary Clubs',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'well-peer-circle',
    pillar: 'wellness',
    pillarLabel: 'Health, Hygiene & Mental Well-being',
    badge: 'Mental Resilience',
    title: 'Exam-Stress & Mental Health Peer Circle',
    tagline: 'Safe, stigma-free spaces for students under pressure',
    description:
      'Build student-led peer support circles offering guided mindfulness, anti-burnout routines, study-life balance workshops, and warm referrals to qualified counselors.',
    impactMetric: '680+ Students Supported',
    commitment: '90 mins / week',
    format: 'Safe-Space Circle / Online',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Young students smiling and supporting each other outdoors',
    volunteersCount: 165,
    skillsGained: ['Active Listening', 'Peer Facilitation', 'Emotional Intelligence'],
    actionSteps: [
      'Train student moderators in empathetic listening and clear escalation boundaries (when to refer to professionals).',
      'Host weekly themed check-ins on mock-test anxiety, sleep hygiene, and comparison fatigue.',
      'Share a verified directory of free/low-cost helplines and campus counselors.'
    ],
    partnerSuggestion: 'Campus Counseling Cells & Youth Mental Health NGOs',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'well-blood-health-camps',
    pillar: 'wellness',
    pillarLabel: 'Health, Hygiene & Mental Well-being',
    badge: 'Preventive Care',
    title: 'Blood Donation & Preventive Health Camps',
    tagline: 'Mobilize youth donors & bring free checkups to doorsteps',
    description:
      'Coordinate with licensed hospitals and Red Cross chapters to host transparent blood donation drives alongside free vision, hemoglobin, and BMI screenings.',
    impactMetric: '1,150+ Units & Screenings',
    commitment: '1 camp / quarter',
    format: 'Campus / Community Hall',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Healthcare volunteer preparing medical checkup supplies in a clean clinic',
    volunteersCount: 129,
    skillsGained: ['Event Logistics', 'Hospital Coordination', 'Public Health Outreach'],
    actionSteps: [
      'Partner exclusively with certified blood banks and licensed medical teams for donor safety.',
      'Pre-register eligible donors, run myth-busting Q&As, and arrange hydration/recovery stations.',
      'Follow up with digital thank-you certificates and next-eligibility reminders.'
    ],
    partnerSuggestion: 'Indian Red Cross Society, Government Hospitals & Rotary Chapters',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'well-hygiene-nutrition',
    pillar: 'wellness',
    pillarLabel: 'Health, Hygiene & Mental Well-being',
    badge: 'Dignity & Care',
    title: 'Menstrual Hygiene & Nutrition Awareness',
    tagline: 'Empowering schoolgirls with facts, kits, and confidence',
    description:
      'Partner with women-led NGOs and community health workers to conduct respectful menstrual health workshops, debunk taboos, and distribute eco-friendly hygiene kits.',
    impactMetric: '2,300+ Hygiene Kits Delivered',
    commitment: '2 sessions / month',
    format: 'School & Rural Outreach',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Medical and community care outreach team preparing wellness kits',
    volunteersCount: 110,
    skillsGained: ['Health Advocacy', 'Grant & Kit Fundraising', 'Community Trust'],
    actionSteps: [
      'Co-design age-appropriate sessions with female doctors or trained NGO educators.',
      'Assemble kits containing biodegradable pads, hygiene guides, and iron-rich nutrition tips.',
      'Advocate with school authorities for clean washrooms and safe disposal bins.'
    ],
    partnerSuggestion: 'Women Self-Help Groups (SHGs) & Local Health NGOs',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'env-adopt-a-tree',
    pillar: 'environment',
    pillarLabel: 'Environment & Sustainability',
    badge: 'Long-Term Ecology',
    title: 'Adopt-a-Tree Drives & Survival Tracking',
    tagline: 'Beyond planting: 12-month care so every sapling thrives',
    description:
      'Plant native, drought-resilient saplings and assign each volunteer an adopted tree with geo-tagged monthly hydration, mulching, and protective guard checks.',
    impactMetric: '2,640+ Surviving Trees (89% Rate)',
    commitment: '1 hr / week',
    format: 'Parks, Campuses & Roadsides',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Hands carefully planting and watering a young green sapling in sunlight',
    volunteersCount: 215,
    skillsGained: ['Urban Forestry', 'Geo-Tagging & Data Tracking', 'Team Stewardship'],
    actionSteps: [
      'Choose native species (Neem, Peepal, Jamun, Arjun) vetted by local horticulturists.',
      'Tag each sapling with a volunteer guardian ID and log monthly height/health photos.',
      'Install bamboo tree guards and organize summer watering rosters.'
    ],
    partnerSuggestion: 'Municipal Horticulture Departments & Eco-Clubs',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'env-ewaste-plastic',
    pillar: 'environment',
    pillarLabel: 'Environment & Sustainability',
    badge: 'Circular Economy',
    title: 'E-Waste & Single-Use Plastic Collection',
    tagline: 'Keep toxic batteries and e-waste out of neighborhood landfills',
    description:
      'Establish clean drop-off hubs for broken chargers, dead batteries, old keyboards, and segregated plastics, ensuring 100% handover to authorized recyclers.',
    impactMetric: '1,850 kg E-Waste Recycled',
    commitment: '1 collection weekend / month',
    format: 'Campus & Apartment Hubs',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Sorted recyclable materials ready for eco-friendly processing',
    volunteersCount: 154,
    skillsGained: ['Waste Auditing', 'Recycler Compliance', 'Behavior Change Campaigns'],
    actionSteps: [
      'Partner with a government-authorized e-waste recycler who provides a disposal certificate.',
      'Set up color-coded collection bins for cables/gadgets, batteries, and clean dry plastics.',
      'Publish monthly weight recovered and CO2/landfill impact scorecards.'
    ],
    partnerSuggestion: 'CPCB/SPCB Authorized Recyclers & Housing Societies',
    status: 'approved',
    isCurated: true
  },
  {
    slug: 'env-water-energy-audit',
    pillar: 'environment',
    pillarLabel: 'Environment & Sustainability',
    badge: 'Resource Conservation',
    title: 'Campus & Neighborhood Water-Energy Audits',
    tagline: 'Fix silent leaks, cut waste, and champion rainwater harvesting',
    description:
      'Conduct student-led audits of dripping taps, uninsulated pipelines, daytime corridor lighting, and rooftop rainwater capture potential—delivering actionable reports.',
    impactMetric: '420,000+ Liters Water Saved',
    commitment: '2 hrs / fortnight',
    format: 'Field Audit & Proposal',
    city: 'Pan-India',
    imageUrl: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Clean sunlight and green sustainable infrastructure representing energy conservation',
    volunteersCount: 98,
    skillsGained: ['Environmental Auditing', 'Data Reporting', 'Civic Advocacy'],
    actionSteps: [
      'Walk campus blocks, hostels, or local schools with a checklist for leak rates and idle appliances.',
      'Calculate monthly water/electricity cost savings from aerator taps and LED/motion timers.',
      'Present a concise 2-page action proposal to school/society management.'
    ],
    partnerSuggestion: 'College Infrastructure Teams, Eco-Auditors & RWAs',
    status: 'approved',
    isCurated: true
  }
];

export const STARTER_PARTICIPANTS = [
  {
    studentName: 'Ananya Verma',
    city: 'Pune • COEP Campus',
    driveSlug: 'edu-weekend-tutoring',
    driveTitle: 'Weekend Free Tutoring & Exam Mentoring',
    pillar: 'education' as SocialPillar,
    role: 'Weekend Mentor',
    weeklyHours: 4,
    status: 'pledged' as const,
    certificateId: 'ES-IMP-2026-4812',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 5)
  },
  {
    studentName: 'Rohan Deshmukh',
    city: 'Bengaluru • HSR Sector',
    driveSlug: 'env-adopt-a-tree',
    driveTitle: 'Adopt-a-Tree Drives & Survival Tracking',
    pillar: 'environment' as SocialPillar,
    role: 'Drive Coordinator',
    weeklyHours: 3,
    status: 'pledged' as const,
    certificateId: 'ES-IMP-2026-3194',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 18)
  },
  {
    studentName: 'Meera Nair',
    city: 'Kochi • CUSAT',
    driveSlug: 'well-peer-circle',
    driveTitle: 'Exam-Stress & Mental Health Peer Circle',
    pillar: 'wellness' as SocialPillar,
    role: 'Peer Facilitator',
    weeklyHours: 2,
    status: 'joined' as const,
    certificateId: 'ES-IMP-2026-7740',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 30)
  },
  {
    studentName: 'Kabir Malhotra',
    city: 'New Delhi • North Campus',
    driveSlug: 'edu-book-notes-bank',
    driveTitle: 'Community Book & Study-Notes Bank',
    pillar: 'education' as SocialPillar,
    role: 'Resource / Book Donor',
    weeklyHours: 2,
    status: 'pledged' as const,
    certificateId: 'ES-IMP-2026-6052',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 44)
  }
];
