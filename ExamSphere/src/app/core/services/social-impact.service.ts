import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EXAMSPHERE_LOGO_DATA_URI,
  RAJARSHI_SIGNATURE_DATA_URI
} from '../assets/certificate-assets';

export type PillarId = 'education' | 'wellness' | 'environment';

export interface SocialDriveItem {
  _id?: string;
  slug: string;
  pillar: PillarId;
  pillarLabel: string;
  badge: string;
  title: string;
  tagline: string;
  description: string;
  impactMetric: string;
  commitment: string;
  format: string;
  city?: string;
  imageUrl: string;
  imageAlt: string;
  volunteersCount: number;
  skillsGained: string[];
  actionSteps: string[];
  partnerSuggestion: string;
  status?: 'approved' | 'pending' | 'rejected';
  proposedBy?: {
    name?: string;
    email?: string;
    city?: string;
  };
  isCurated?: boolean;
  createdAt?: string;
}

export interface SocialParticipantItem {
  _id?: string;
  studentName: string;
  city: string;
  driveSlug: string;
  driveTitle: string;
  pillar: PillarId;
  role: string;
  weeklyHours: number;
  status: 'joined' | 'pledged' | 'completed';
  certificateId: string;
  joinedAt: string;
}

export interface SocialImpactStats {
  totalDrives: number;
  totalVolunteers: number;
  totalWeeklyHours: number;
  totalParticipants: number;
}

export interface ProposeDrivePayload {
  title: string;
  pillar: PillarId;
  tagline?: string;
  description: string;
  commitment: string;
  format: string;
  city: string;
  partnerSuggestion?: string;
  actionSteps?: string[];
  proposerName?: string;
}

const DEFAULT_DRIVES: SocialDriveItem[] = [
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
    isCurated: true
  }
];

const DEFAULT_PARTICIPANTS: SocialParticipantItem[] = [
  {
    studentName: 'Ananya Verma',
    city: 'Pune • COEP Campus',
    driveSlug: 'edu-weekend-tutoring',
    driveTitle: 'Weekend Free Tutoring & Exam Mentoring',
    pillar: 'education',
    role: 'Weekend Mentor',
    weeklyHours: 4,
    status: 'pledged',
    certificateId: 'ES-IMP-2026-4812',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString()
  },
  {
    studentName: 'Rohan Deshmukh',
    city: 'Bengaluru • HSR Sector',
    driveSlug: 'env-adopt-a-tree',
    driveTitle: 'Adopt-a-Tree Drives & Survival Tracking',
    pillar: 'environment',
    role: 'Drive Coordinator',
    weeklyHours: 3,
    status: 'pledged',
    certificateId: 'ES-IMP-2026-3194',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString()
  },
  {
    studentName: 'Meera Nair',
    city: 'Kochi • CUSAT',
    driveSlug: 'well-peer-circle',
    driveTitle: 'Exam-Stress & Mental Health Peer Circle',
    pillar: 'wellness',
    role: 'Peer Facilitator',
    weeklyHours: 2,
    status: 'joined',
    certificateId: 'ES-IMP-2026-7740',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString()
  },
  {
    studentName: 'Kabir Malhotra',
    city: 'New Delhi • North Campus',
    driveSlug: 'edu-book-notes-bank',
    driveTitle: 'Community Book & Study-Notes Bank',
    pillar: 'education',
    role: 'Resource / Book Donor',
    weeklyHours: 2,
    status: 'pledged',
    certificateId: 'ES-IMP-2026-6052',
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 44).toISOString()
  }
];

@Injectable({
  providedIn: 'root'
})
export class SocialImpactService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/social-impact`;
  private readonly clientKeyStorage = 'examsphere_social_client_key';
  private readonly localMyStorage = 'examsphere_social_my_participations';

  drives = signal<SocialDriveItem[]>(DEFAULT_DRIVES);
  participants = signal<SocialParticipantItem[]>(DEFAULT_PARTICIPANTS);
  myParticipations = signal<SocialParticipantItem[]>(this.loadLocalMy());
  stats = signal<SocialImpactStats>({
    totalDrives: DEFAULT_DRIVES.length,
    totalVolunteers: DEFAULT_DRIVES.reduce((acc, d) => acc + d.volunteersCount, 0),
    totalWeeklyHours: DEFAULT_PARTICIPANTS.reduce((acc, p) => acc + p.weeklyHours, 0),
    totalParticipants: DEFAULT_PARTICIPANTS.length
  });

  isLoading = signal<boolean>(false);
  isBackendSynced = signal<boolean>(false);

  joinedSlugs = computed(() => this.myParticipations().map((p) => p.driveSlug));
  totalMyWeeklyHours = computed(() =>
    this.myParticipations().reduce((acc, p) => acc + (Number(p.weeklyHours) || 0), 0)
  );
  isFellow = computed(() => this.myParticipations().length >= 2 && this.totalMyWeeklyHours() >= 4);

  private getClientKey(): string {
    if (typeof localStorage === 'undefined') return 'ssr-client';
    let key = localStorage.getItem(this.clientKeyStorage);
    if (!key) {
      key = `es-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(this.clientKeyStorage, key);
    }
    return key;
  }

  private loadLocalMy(): SocialParticipantItem[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.localMyStorage);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore parse errors
    }
    return [];
  }

  private saveLocalMy(list: SocialParticipantItem[]): void {
    this.myParticipations.set(list);
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.localMyStorage, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  loadOverview(): Observable<boolean> {
    this.isLoading.set(true);
    const params = new HttpParams().set('clientKey', this.getClientKey());

    return this.http.get<{ success: boolean; data: any }>(`${this.apiUrl}/overview`, { params }).pipe(
      tap((res) => {
        if (res?.success && res.data) {
          if (Array.isArray(res.data.drives) && res.data.drives.length > 0) {
            this.drives.set(res.data.drives);
          }
          if (Array.isArray(res.data.participants)) {
            this.participants.set(res.data.participants);
          }
          if (Array.isArray(res.data.myParticipations)) {
            this.saveLocalMy(res.data.myParticipations);
          }
          if (res.data.stats) {
            this.stats.set(res.data.stats);
          }
          this.isBackendSynced.set(true);
        }
        this.isLoading.set(false);
      }),
      map(() => true),
      catchError(() => {
        this.isLoading.set(false);
        this.isBackendSynced.set(false);
        return of(false);
      })
    );
  }

  joinOrPledgeDrive(payload: {
    drive: SocialDriveItem;
    action?: 'join' | 'leave';
    studentName?: string;
    city?: string;
    role?: string;
    weeklyHours?: number;
  }): Observable<{ joined: boolean; participation?: SocialParticipantItem; synced: boolean }> {
    const body = {
      driveSlug: payload.drive.slug,
      action: payload.action,
      studentName: payload.studentName,
      city: payload.city,
      role: payload.role,
      weeklyHours: payload.weeklyHours,
      clientKey: this.getClientKey()
    };

    return this.http
      .post<{ success: boolean; joined: boolean; data?: SocialParticipantItem }>(`${this.apiUrl}/join`, body)
      .pipe(
        tap((res) => {
          this.isBackendSynced.set(true);
          if (!res.joined) {
            this.saveLocalMy(this.myParticipations().filter((p) => p.driveSlug !== payload.drive.slug));
          } else if (res.data) {
            const others = this.myParticipations().filter((p) => p.driveSlug !== payload.drive.slug);
            this.saveLocalMy([res.data, ...others]);
          }
          this.loadOverview().subscribe();
        }),
        map((res) => ({
          joined: res.joined,
          participation: res.data,
          synced: true
        })),
        catchError(() => {
          // Offline / local fallback
          this.isBackendSynced.set(false);
          const existing = this.myParticipations().find((p) => p.driveSlug === payload.drive.slug);
          const isPledge = Boolean(payload.studentName || payload.role || payload.weeklyHours);

          if (payload.action === 'leave' || (!isPledge && existing)) {
            this.saveLocalMy(this.myParticipations().filter((p) => p.driveSlug !== payload.drive.slug));
            this.participants.update((list) =>
              list.filter((p) => !(p.driveSlug === payload.drive.slug && p.studentName === existing?.studentName))
            );
            return of({ joined: false, synced: false });
          }

          const localItem: SocialParticipantItem = {
            studentName: (payload.studentName || 'ExamSphere Student').trim(),
            city: (payload.city || 'Local Community').trim(),
            driveSlug: payload.drive.slug,
            driveTitle: payload.drive.title,
            pillar: payload.drive.pillar,
            role: payload.role || 'Field Volunteer',
            weeklyHours: Number(payload.weeklyHours) || 2,
            status: isPledge ? 'pledged' : 'joined',
            certificateId:
              existing?.certificateId ||
              `ES-IMP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
            joinedAt: new Date().toISOString()
          };

          const others = this.myParticipations().filter((p) => p.driveSlug !== payload.drive.slug);
          this.saveLocalMy([localItem, ...others]);
          this.participants.update((list) => [localItem, ...list.filter((p) => p.certificateId !== localItem.certificateId)]);

          return of({ joined: true, participation: localItem, synced: false });
        })
      );
  }

  proposeDrive(payload: ProposeDrivePayload): Observable<{ success: boolean; data?: SocialDriveItem; message: string }> {
    return this.http
      .post<{ success: boolean; data: SocialDriveItem; message: string }>(`${this.apiUrl}/propose`, payload)
      .pipe(
        tap((res) => {
          if (res?.data?.status === 'approved') {
            this.loadOverview().subscribe();
          }
        }),
        catchError(() =>
          of({
            success: false,
            message: 'Backend is currently offline. Please start the backend server to submit proposals for admin review.'
          })
        )
      );
  }

  getAdminProposals(): Observable<{ proposals: SocialDriveItem[]; recentParticipants: SocialParticipantItem[] }> {
    return this.http
      .get<{ success: boolean; data: { proposals: SocialDriveItem[]; recentParticipants: SocialParticipantItem[] } }>(
        `${this.apiUrl}/admin/proposals`
      )
      .pipe(
        map((res) => res.data || { proposals: [], recentParticipants: [] }),
        catchError(() => of({ proposals: [], recentParticipants: [] }))
      );
  }

  moderateProposal(id: string, status: 'approved' | 'rejected'): Observable<{ success: boolean; message: string }> {
    return this.http.patch<{ success: boolean; message: string }>(`${this.apiUrl}/admin/proposals/${id}`, {
      status
    });
  }

  downloadCertificateFile(params: {
    studentName: string;
    participations: SocialParticipantItem[];
    totalWeeklyHours: number;
    isFellow: boolean;
  }): void {
    if (typeof document === 'undefined') return;
    const html = this.buildCertificateHtml(params);
    const certId = params.participations[0]?.certificateId || 'ES';
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ExamSphere-Social-Impact-Certificate-${certId}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  buildCertificateHtml(params: {
    studentName: string;
    participations: SocialParticipantItem[];
    totalWeeklyHours: number;
    isFellow: boolean;
  }): string {
    const safeName = this.escapeHtml(params.studentName || 'ExamSphere Student');
    const primaryCode = params.participations[0]?.certificateId || `ES-IMP-${new Date().getFullYear()}-0001`;
    const issueDate = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
    const tierTitle = params.isFellow
      ? 'ExamSphere Social Impact Fellow'
      : 'ExamSphere Community Volunteer';

    const drivesRowsHtml = params.participations
      .map(
        (p) =>
          `<tr>
            <td style="padding:8px 12px;border-bottom:1px solid #e7e2d3;font-weight:700;color:#172F61;">${this.escapeHtml(p.driveTitle)}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e7e2d3;color:#475569;">${this.escapeHtml(p.role)}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #e7e2d3;text-align:right;font-weight:800;color:#047857;">${p.weeklyHours} hrs/wk</td>
          </tr>`
      )
      .join('');

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ExamSphere AI - Official Social Impact Certificate</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      background: #f1f5f9;
      font-family: Georgia, 'Times New Roman', serif;
      color: #0f172a;
    }
    .sans { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
    .sheet {
      max-width: 980px;
      margin: 0 auto;
      background: #fffefb;
      border: 6px solid #172F61;
      padding: 10px;
      box-shadow: 0 24px 60px rgba(23, 47, 97, 0.16);
      position: relative;
    }
    .gold-frame {
      border: 2px solid #c49a45;
      padding: 8px;
      background: radial-gradient(circle at top center, #ffffff 0%, #fcfaf3 65%, #f7f3e4 100%);
      position: relative;
    }
    .inner-frame {
      border: 1px dashed #d6be85;
      padding: 32px 42px 28px;
      position: relative;
      overflow: hidden;
    }
    .corner {
      position: absolute;
      width: 26px;
      height: 26px;
      border-color: #b48a3e;
      border-style: solid;
      pointer-events: none;
    }
    .tl { top: 10px; left: 10px; border-width: 3px 0 0 3px; }
    .tr { top: 10px; right: 10px; border-width: 3px 3px 0 0; }
    .bl { bottom: 10px; left: 10px; border-width: 0 0 3px 3px; }
    .br { bottom: 10px; right: 10px; border-width: 0 3px 3px 0; }
    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 280px;
      height: 280px;
      opacity: 0.045;
      pointer-events: none;
      border-radius: 50%;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px solid #e2dcc9;
      padding-bottom: 16px;
      position: relative;
      z-index: 2;
    }
    .brand-wrap {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .logo-medallion {
      width: 60px;
      height: 60px;
      border-radius: 14px;
      background: #050a18;
      border: 2px solid #c49a45;
      padding: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 6px 16px rgba(23, 47, 97, 0.22);
    }
    .logo-medallion img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      border-radius: 10px;
    }
    .brand-title { font-size: 20px; font-weight: 900; color: #172F61; letter-spacing: 0.02em; }
    .brand-title span { color: #315FEA; }
    .brand-sub { font-size: 10px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #64748b; margin-top: 2px; }
    .tier-pill {
      padding: 7px 16px;
      border-radius: 999px;
      background: linear-gradient(135deg, #fef9ec, #f7ebd0);
      border: 1.5px solid #c49a45;
      color: #7c5812;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .hero {
      text-align: center;
      padding: 22px 0 14px;
      position: relative;
      z-index: 2;
    }
    .eyebrow {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #9f792c;
    }
    h1 {
      margin: 8px 0 6px;
      font-size: 38px;
      font-weight: 700;
      color: #172F61;
      letter-spacing: 0.03em;
    }
    .presented {
      font-size: 14px;
      font-style: italic;
      color: #64748b;
      margin-top: 10px;
    }
    .recipient {
      font-size: 36px;
      font-weight: 700;
      color: #0f172a;
      margin: 8px auto 10px;
      display: inline-block;
      padding: 0 32px 6px;
      border-bottom: 2px solid #c49a45;
    }
    .citation {
      max-width: 680px;
      margin: 6px auto 0;
      font-size: 13px;
      line-height: 1.65;
      color: #334155;
    }
    .ledger {
      margin: 18px 0;
      background: rgba(255, 255, 255, 0.9);
      border: 1px solid #dfd7c0;
      border-radius: 10px;
      overflow: hidden;
      position: relative;
      z-index: 2;
    }
    .ledger table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    .ledger th {
      background: #f5f1e4;
      color: #172F61;
      text-align: left;
      padding: 8px 12px;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      border-bottom: 1px solid #dfd7c0;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1.5px solid #e2dcc9;
      position: relative;
      z-index: 2;
    }
    .meta {
      font-size: 11px;
      line-height: 1.7;
      color: #475569;
    }
    .seal {
      width: 96px;
      height: 96px;
      border-radius: 50%;
      background: radial-gradient(circle at 30% 30%, #f7e3a3 0%, #d4a843 55%, #9f741c 100%);
      border: 3px double #fff8dc;
      box-shadow: 0 8px 20px rgba(159, 116, 28, 0.35);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: #463003;
      padding: 8px;
    }
    .seal-ring {
      width: 100%;
      height: 100%;
      border: 1.5px dashed rgba(70, 48, 3, 0.55);
      border-radius: 50%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-weight: 900;
      letter-spacing: 0.06em;
    }
    .sig-block {
      text-align: center;
      min-width: 230px;
    }
    .sig-img {
      height: 54px;
      width: auto;
      max-width: 210px;
      object-fit: contain;
      display: block;
      margin: 0 auto -6px;
    }
    .sig-line {
      width: 220px;
      border-top: 1.5px solid #172F61;
      margin: 4px auto 6px;
    }
    .sig-title {
      font-size: 12px;
      font-weight: 800;
      color: #172F61;
    }
    .sig-sub {
      font-size: 10px;
      color: #64748b;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="gold-frame">
      <div class="inner-frame">
        <div class="corner tl"></div>
        <div class="corner tr"></div>
        <div class="corner bl"></div>
        <div class="corner br"></div>
        <img class="watermark" src="${EXAMSPHERE_LOGO_DATA_URI}" alt="" />

        <div class="header">
          <div class="brand-wrap">
            <div class="logo-medallion">
              <img src="${EXAMSPHERE_LOGO_DATA_URI}" alt="ExamSphere AI Logo" />
            </div>
            <div class="sans">
              <div class="brand-title">ExamSphere <span>AI</span></div>
              <div class="brand-sub">Social Impact &amp; Community Wing</div>
            </div>
          </div>
          <div class="tier-pill sans">${tierTitle}</div>
        </div>

        <div class="hero">
          <div class="eyebrow sans">Official Certificate of Community Service</div>
          <h1>Certificate of Recognition</h1>
          <div class="presented">This certificate is proudly presented to</div>
          <div class="recipient">${safeName}</div>
          <p class="citation sans">
            In appreciation of outstanding civic responsibility and dedicated service of
            <strong>${params.totalWeeklyHours} hours/week</strong> across
            <strong>${params.participations.length}</strong> verified social impact initiative(s)
            spanning Education &amp; Digital Literacy, Health &amp; Well-being, and Environmental Sustainability.
          </p>
        </div>

        <div class="ledger sans">
          <table>
            <thead>
              <tr>
                <th>Verified Community Drive</th>
                <th>Assigned Role</th>
                <th style="text-align:right;">Commitment</th>
              </tr>
            </thead>
            <tbody>${drivesRowsHtml}</tbody>
          </table>
        </div>

        <div class="footer sans">
          <div class="meta">
            <div><strong>Certificate ID:</strong> <span style="font-family:monospace;">${this.escapeHtml(primaryCode)}</span></div>
            <div><strong>Date of Issue:</strong> ${issueDate}</div>
            <div><strong>Verification:</strong> Authenticated via ExamSphere AI</div>
          </div>

          <div class="seal" aria-hidden="true">
            <div class="seal-ring">
              <div style="font-size:8px;">OFFICIAL SEAL</div>
              <div style="font-size:11px;margin:2px 0;">VERIFIED</div>
              <div style="font-size:8px;">EXAMSPHERE</div>
            </div>
          </div>

          <div class="sig-block">
            <img class="sig-img" src="${RAJARSHI_SIGNATURE_DATA_URI}" alt="Rajarshi Shai Signature" />
            <div class="sig-line"></div>
            <div class="sig-title">ExamSphere AI Community Board</div>
            <div class="sig-sub">Authorized Signatory &bull; Student Impact Directorate</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
