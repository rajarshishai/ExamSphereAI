import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import {
  AnalyticsService,
  AttemptReviewDetail,
  HeatmapCellStat,
  PerformanceHeatmapData,
  StrengthLabel,
  SubjectHeatmapItem
} from '../../../core/services/analytics.service';
import { ToastService } from '../../../core/services/toast.service';
import { ProfileService } from '../../../core/services/profile.service';
import { AuthService } from '../../../core/services/auth.service/auth.service';

@Component({
  selector: 'app-performance',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './performance.html',
  styleUrls: ['./performance.css']
})
export class Performance implements OnInit {
  private analyticsService = inject(AnalyticsService);
  private profileService = inject(ProfileService);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);

  isLoading = signal<boolean>(true);
  errorMessage = signal<string>('');
  selectedExam = signal<string>('All');
  activeHeatmapView = signal<'subject' | 'matrix' | 'topic'>('subject');
  selectedSubjectFilter = signal<string>('All');
  strengthFilter = signal<'All' | 'Weak' | 'Moderate' | 'Strong'>('All');

  heatmapData = signal<PerformanceHeatmapData | null>(null);

  isReviewModalOpen = signal<boolean>(false);
  isReviewLoading = signal<boolean>(false);
  selectedAttemptReview = signal<AttemptReviewDetail | null>(null);

  studentName = computed(() => {
    return (
      this.profileService.profile()?.personal?.fullName ||
      this.authService.getUser()?.name ||
      'Student'
    );
  });

  filteredTopics = computed(() => {
    const data = this.heatmapData();
    if (!data) return [];
    const subj = this.selectedSubjectFilter();
    const strength = this.strengthFilter();

    return data.topicHeatmap.filter((item) => {
      const matchesSubj = subj === 'All' || item.subject === subj;
      const matchesStrength = strength === 'All' || item.strength === strength;
      return matchesSubj && matchesStrength;
    });
  });

  filteredSubjects = computed(() => {
    const data = this.heatmapData();
    if (!data) return [];
    const strength = this.strengthFilter();
    if (strength === 'All') return data.subjectHeatmap;
    return data.subjectHeatmap.filter((s) => s.strength === strength);
  });

  ngOnInit(): void {
    this.loadPerformance();
  }

  loadPerformance(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.analyticsService.getPerformanceHeatmap(this.selectedExam()).subscribe({
      next: (data) => {
        this.heatmapData.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('Could not load mock test performance from the server. Please ensure the backend is running.');
        this.isLoading.set(false);
      }
    });
  }

  onExamFilterChange(exam: string): void {
    this.selectedExam.set(exam);
    this.selectedSubjectFilter.set('All');
    this.loadPerformance();
  }

  inspectSubjectTopics(subject: SubjectHeatmapItem): void {
    this.selectedSubjectFilter.set(subject.subject);
    this.activeHeatmapView.set('topic');
  }

  getHeatTileClass(cell: Pick<HeatmapCellStat, 'strength' | 'heatLevel'>): string {
    switch (cell.strength) {
      case 'Strong':
        return cell.heatLevel >= 4
          ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
          : 'bg-emerald-50/70 border-emerald-200 text-emerald-900';
      case 'Moderate':
        return 'bg-amber-50/85 border-amber-300 text-amber-950';
      case 'Weak':
        return 'bg-rose-50/90 border-rose-300 text-rose-950';
      default:
        return 'bg-slate-50 border-slate-200 text-slate-500';
    }
  }

  getMatrixCellClass(cell: HeatmapCellStat): string {
    if (cell.attempted === 0) {
      return 'bg-slate-50 text-slate-400 border-slate-200/70';
    }
    if (cell.accuracy >= 80) {
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    }
    if (cell.accuracy >= 75) {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    if (cell.accuracy >= 50) {
      return 'bg-amber-100/80 text-amber-900 border-amber-300';
    }
    return 'bg-rose-100/90 text-rose-900 border-rose-300';
  }

  getStrengthBadgeClass(strength: StrengthLabel): string {
    switch (strength) {
      case 'Strong':
        return 'bg-emerald-600 text-white';
      case 'Moderate':
        return 'bg-amber-500 text-white';
      case 'Weak':
        return 'bg-rose-600 text-white';
      default:
        return 'bg-slate-200 text-slate-600';
    }
  }

  getStrengthDisplayLabel(strength: StrengthLabel): string {
    switch (strength) {
      case 'Strong':
        return 'Strong';
      case 'Moderate':
        return 'Moderate';
      case 'Weak':
        return 'Weak • Needs Focus';
      default:
        return 'No Attempts';
    }
  }

  getBarPct(part: number, total: number): number {
    if (!total || total <= 0) return 0;
    return Math.round((part / total) * 100);
  }

  formatDuration(seconds: number): string {
    if (!seconds || seconds <= 0) return '0m';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  }

  openAttemptReview(attemptId: string): void {
    this.isReviewModalOpen.set(true);
    this.isReviewLoading.set(true);
    this.selectedAttemptReview.set(null);

    this.analyticsService.getAttemptReview(attemptId).subscribe({
      next: (review) => {
        this.selectedAttemptReview.set(review);
        this.isReviewLoading.set(false);
      },
      error: () => {
        this.isReviewLoading.set(false);
        this.isReviewModalOpen.set(false);
        this.toastService.error('Could not load question review for this mock test attempt.');
      }
    });
  }

  closeAttemptReview(): void {
    this.isReviewModalOpen.set(false);
    this.selectedAttemptReview.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isReviewModalOpen()) {
      this.closeAttemptReview();
    }
  }
}
