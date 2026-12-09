import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service/auth.service';
import { ProfileService } from '../../../core/services/profile.service';
import {
  PillarId,
  SocialDriveItem,
  SocialImpactService,
  SocialParticipantItem
} from '../../../core/services/social-impact.service';

@Component({
  selector: 'app-social-impact',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './social-impact.html',
  styleUrls: ['./social-impact.css']
})
export class SocialImpact implements OnInit {
  public socialService = inject(SocialImpactService);
  private toastService = inject(ToastService);
  private authService = inject(AuthService);
  private profileService = inject(ProfileService);

  activePillarFilter = signal<'all' | PillarId | 'joined'>('all');
  activityPillarFilter = signal<'all' | PillarId>('all');
  searchQuery = signal<string>('');

  selectedInitiative = signal<SocialDriveItem | null>(null);
  isModalOpen = signal<boolean>(false);
  isProposeModalOpen = signal<boolean>(false);
  isCertificateModalOpen = signal<boolean>(false);
  isSubmittingProposal = signal<boolean>(false);

  certificateRecipientName = '';

  pledgeForm = {
    name: '',
    city: '',
    role: 'Field Volunteer',
    weeklyHours: 2
  };

  proposeForm = {
    title: '',
    pillar: 'education' as PillarId,
    city: '',
    commitment: '2 hrs / weekend',
    format: 'In-Person / Hybrid',
    description: '',
    partnerSuggestion: '',
    actionStepsText: '',
    proposerName: ''
  };

  readonly pillars = [
    {
      id: 'education' as PillarId,
      number: '01',
      title: 'Education & Digital Literacy',
      subtitle: 'Bridge opportunity gaps with peer mentoring, open study notes, and safe digital skills.',
      accentBg: 'bg-blue-50',
      accentText: 'text-[#315FEA]',
      accentBorder: 'border-blue-200',
      pillClass: 'bg-[#315FEA] text-white',
      bannerImage:
        'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80'
    },
    {
      id: 'wellness' as PillarId,
      number: '02',
      title: 'Health, Hygiene & Mental Well-being',
      subtitle: 'Build resilient communities through peer mental health circles, preventive camps, and hygiene awareness.',
      accentBg: 'bg-rose-50',
      accentText: 'text-rose-600',
      accentBorder: 'border-rose-200',
      pillClass: 'bg-rose-600 text-white',
      bannerImage:
        'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80'
    },
    {
      id: 'environment' as PillarId,
      number: '03',
      title: 'Environment & Sustainability',
      subtitle: 'Turn campus and neighborhood action into measurable ecological survival, zero e-waste, and water savings.',
      accentBg: 'bg-emerald-50',
      accentText: 'text-emerald-700',
      accentBorder: 'border-emerald-200',
      pillClass: 'bg-emerald-600 text-white',
      bannerImage:
        'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1200&q=80'
    }
  ];

  initiatives = this.socialService.drives;
  participants = this.socialService.participants;
  myParticipations = this.socialService.myParticipations;
  joinedSlugs = this.socialService.joinedSlugs;
  totalPledgedHours = this.socialService.totalMyWeeklyHours;
  isFellow = this.socialService.isFellow;

  filteredInitiatives = computed(() => {
    const pillarFilter = this.activePillarFilter();
    const query = this.searchQuery().trim().toLowerCase();
    const joined = this.joinedSlugs();

    return this.initiatives().filter((item) => {
      const matchesTab =
        pillarFilter === 'all'
          ? true
          : pillarFilter === 'joined'
            ? joined.includes(item.slug)
            : item.pillar === pillarFilter;

      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.pillarLabel.toLowerCase().includes(query) ||
        (item.city || '').toLowerCase().includes(query) ||
        item.skillsGained.some((s) => s.toLowerCase().includes(query));

      return matchesTab && matchesSearch;
    });
  });

  filteredParticipants = computed(() => {
    const pillar = this.activityPillarFilter();
    return this.participants().filter((p) => (pillar === 'all' ? true : p.pillar === pillar));
  });

  totalVolunteersDisplay = computed(() => {
    const apiStats = this.socialService.stats();
    const listTotal = this.initiatives().reduce((acc, item) => acc + (item.volunteersCount || 0), 0);
    return Math.max(apiStats.totalVolunteers || 0, listTotal);
  });

  primaryCertificateId = computed(() => {
    const list = this.myParticipations();
    return list[0]?.certificateId || `ES-IMP-${new Date().getFullYear()}-0101`;
  });

  todayFormatted = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  ngOnInit(): void {
    this.prefillUserDetails();
    this.socialService.loadOverview().subscribe();
  }

  private prefillUserDetails(): void {
    const user = this.authService.getUser();
    const profile = this.profileService.profile();
    const name = profile?.personal?.fullName || user?.name || '';
    const city = profile?.personal?.cityState || user?.state || '';

    if (name) {
      this.pledgeForm.name = name;
      this.proposeForm.proposerName = name;
      this.certificateRecipientName = name;
    } else {
      this.certificateRecipientName = this.myParticipations()[0]?.studentName || 'ExamSphere Student';
    }
    if (city) {
      this.pledgeForm.city = city;
      this.proposeForm.city = city;
    }
  }

  setFilter(filter: 'all' | PillarId | 'joined'): void {
    this.activePillarFilter.set(filter);
  }

  setActivityFilter(filter: 'all' | PillarId): void {
    this.activityPillarFilter.set(filter);
  }

  isJoined(slug: string): boolean {
    return this.joinedSlugs().includes(slug);
  }

  toggleJoin(initiative: SocialDriveItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    const currentlyJoined = this.isJoined(initiative.slug);
    const user = this.authService.getUser();
    const profile = this.profileService.profile();
    const fallbackName = profile?.personal?.fullName || user?.name || this.pledgeForm.name || 'ExamSphere Student';
    const fallbackCity = profile?.personal?.cityState || user?.state || this.pledgeForm.city || 'Local Community';

    this.socialService
      .joinOrPledgeDrive({
        drive: initiative,
        action: currentlyJoined ? 'leave' : 'join',
        studentName: currentlyJoined ? undefined : fallbackName,
        city: currentlyJoined ? undefined : fallbackCity
      })
      .subscribe((res) => {
        if (!res.joined) {
          this.toastService.info(`Left "${initiative.title}".`);
        } else {
          this.toastService.success(
            res.synced
              ? `Joined "${initiative.title}" and synced to your profile!`
              : `Joined "${initiative.title}"!`
          );
        }
      });
  }

  openBlueprintModal(initiative: SocialDriveItem): void {
    if (!this.pledgeForm.name) {
      this.prefillUserDetails();
    }
    this.selectedInitiative.set(initiative);
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.isModalOpen.set(false);
    this.selectedInitiative.set(null);
  }

  submitPledge(): void {
    const initiative = this.selectedInitiative();
    if (!initiative) return;

    const name = this.pledgeForm.name.trim();
    const city = this.pledgeForm.city.trim();

    if (!name) {
      this.toastService.warning('Please enter your name to register your volunteer pledge.');
      return;
    }

    this.socialService
      .joinOrPledgeDrive({
        drive: initiative,
        action: 'join',
        studentName: name,
        city: city || 'Local Community',
        role: this.pledgeForm.role,
        weeklyHours: Number(this.pledgeForm.weeklyHours) || 2
      })
      .subscribe((res) => {
        this.certificateRecipientName = name;
        this.toastService.success(
          res.synced
            ? `Volunteer pledge saved for ${initiative.title} (${this.pledgeForm.weeklyHours} hrs/wk)!`
            : `Pledge logged locally for ${initiative.title} (${this.pledgeForm.weeklyHours} hrs/wk)!`
        );
        this.closeModal();
      });
  }

  openProposeModal(): void {
    this.prefillUserDetails();
    this.isProposeModalOpen.set(true);
  }

  closeProposeModal(): void {
    this.isProposeModalOpen.set(false);
  }

  submitProposedDrive(): void {
    if (!this.proposeForm.title.trim() || !this.proposeForm.description.trim()) {
      this.toastService.warning('Please fill in the drive title and description.');
      return;
    }

    this.isSubmittingProposal.set(true);
    const steps = this.proposeForm.actionStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    this.socialService
      .proposeDrive({
        title: this.proposeForm.title.trim(),
        pillar: this.proposeForm.pillar,
        city: this.proposeForm.city.trim() || 'Local Community',
        commitment: this.proposeForm.commitment.trim() || '2 hrs / weekend',
        format: this.proposeForm.format,
        description: this.proposeForm.description.trim(),
        partnerSuggestion: this.proposeForm.partnerSuggestion.trim(),
        actionSteps: steps,
        proposerName: this.proposeForm.proposerName.trim() || undefined
      })
      .subscribe((res) => {
        this.isSubmittingProposal.set(false);
        if (res.success) {
          this.toastService.success(res.message);
          this.proposeForm.title = '';
          this.proposeForm.description = '';
          this.proposeForm.partnerSuggestion = '';
          this.proposeForm.actionStepsText = '';
          this.closeProposeModal();
        } else {
          this.toastService.warning(res.message);
        }
      });
  }

  openCertificateModal(): void {
    if (this.myParticipations().length === 0) {
      this.toastService.info('Join at least 1 initiative first to unlock your Social Impact Certificate.');
      return;
    }
    if (!this.certificateRecipientName.trim()) {
      this.certificateRecipientName =
        this.myParticipations()[0]?.studentName ||
        this.authService.getUser()?.name ||
        'ExamSphere Student';
    }
    this.isCertificateModalOpen.set(true);
  }

  closeCertificateModal(): void {
    this.isCertificateModalOpen.set(false);
  }

  printCertificate(): void {
    if (typeof window === 'undefined') return;
    const html = this.socialService.buildCertificateHtml({
      studentName: this.certificateRecipientName.trim() || 'ExamSphere Student',
      participations: this.myParticipations(),
      totalWeeklyHours: this.totalPledgedHours(),
      isFellow: this.isFellow()
    });

    const popup = window.open('', '_blank', 'width=980,height=720');
    if (!popup) {
      this.toastService.warning('Please allow pop-ups to print or save your certificate as PDF.');
      return;
    }
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    setTimeout(() => popup.print(), 300);
  }

  downloadCertificateFile(): void {
    this.socialService.downloadCertificateFile({
      studentName: this.certificateRecipientName.trim() || 'ExamSphere Student',
      participations: this.myParticipations(),
      totalWeeklyHours: this.totalPledgedHours(),
      isFellow: this.isFellow()
    });
    this.toastService.success('Certificate downloaded! Open it in any browser or save as PDF.');
  }

  scrollToSection(sectionId: string): void {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isModalOpen()) this.closeModal();
    if (this.isProposeModalOpen()) this.closeProposeModal();
    if (this.isCertificateModalOpen()) this.closeCertificateModal();
  }

  getInitials(name: string): string {
    const parts = (name || 'ES').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return (parts[0] || 'ES').slice(0, 2).toUpperCase();
  }

  formatRelativeDate(dateStr: string): string {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    if (Number.isNaN(diffMs) || diffMs < 60000) return 'Just now';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  }

  getPillarAccent(pillar: PillarId): {
    badge: string;
    border: string;
    iconBg: string;
    button: string;
    avatarBg: string;
  } {
    switch (pillar) {
      case 'education':
        return {
          badge: 'bg-blue-50 text-[#315FEA] border-blue-200',
          border: 'hover:border-blue-300',
          iconBg: 'bg-blue-100 text-[#315FEA]',
          button: 'bg-[#315FEA] hover:bg-blue-700 text-white',
          avatarBg: 'from-[#315FEA] to-indigo-700'
        };
      case 'wellness':
        return {
          badge: 'bg-rose-50 text-rose-700 border-rose-200',
          border: 'hover:border-rose-300',
          iconBg: 'bg-rose-100 text-rose-600',
          button: 'bg-rose-600 hover:bg-rose-700 text-white',
          avatarBg: 'from-rose-500 to-pink-700'
        };
      case 'environment':
        return {
          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          border: 'hover:border-emerald-300',
          iconBg: 'bg-emerald-100 text-emerald-700',
          button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
          avatarBg: 'from-emerald-500 to-teal-700'
        };
    }
  }
}
