import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SubjectStat {
  subject: string;
  accuracy: number;
  questionsAttempted: number;
  status: 'Strong' | 'Moderate' | 'Needs Practice';
}

export interface RecentAttemptSummary {
  id: string;
  testTitle: string;
  examName: string;
  score: number;
  maxScore: number;
  accuracy: number;
  completedAt: string;
}

export interface StudentAnalytics {
  totalTestsAttempted: number;
  totalQuestionsSolved: number;
  averageAccuracy: number;
  syllabusCoverage: number;
  readinessIndex: number;
  subjectBreakdown: SubjectStat[];
  recentAttempts: RecentAttemptSummary[];
}

export type StrengthLabel = 'Strong' | 'Moderate' | 'Weak' | 'Unattempted';

export interface HeatmapCellStat {
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  marksEarned: number;
  accuracy: number;
  attemptRate: number;
  strength: StrengthLabel;
  heatLevel: number;
}

export interface SubjectHeatmapItem extends HeatmapCellStat {
  subject: string;
  testsCount: number;
}

export interface TopicHeatmapItem extends HeatmapCellStat {
  subject: string;
  topic: string;
}

export interface DifficultyMatrixRow {
  subject: string;
  overallAccuracy: number;
  strength: StrengthLabel;
  levels: {
    Easy: HeatmapCellStat;
    Medium: HeatmapCellStat;
    Hard: HeatmapCellStat;
  };
}

export interface ExamHeatmapItem {
  examName: string;
  attemptsCount: number;
  avgAccuracy: number;
  bestPercent: number;
  lastAttemptAt: string;
}

export interface AttemptTrendItem {
  id: string;
  testTitle: string;
  examName: string;
  score: number;
  maxScore: number;
  scorePercent: number;
  accuracyPercentage: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  completedAt: string;
}

export interface AttemptReviewQuestion {
  questionIndex: number;
  questionText: string;
  options: string[];
  selectedOptionIndex: number;
  correctOptionIndex: number;
  isCorrect: boolean;
  isAttempted: boolean;
  marksAwarded: number;
  explanation: string;
  subject: string;
  topic: string;
  difficulty: string;
}

export interface AttemptReviewDetail {
  id: string;
  testTitle: string;
  examName: string;
  score: number;
  maxScore: number;
  accuracyPercentage: number;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  wrongCount: number;
  timeSpentSeconds: number;
  completedAt: string;
  questionsReview: AttemptReviewQuestion[];
}

export interface PerformanceHeatmapData {
  summary: {
    totalTests: number;
    totalQuestionsSeen: number;
    totalAttempted: number;
    totalCorrect: number;
    totalWrong: number;
    totalSkipped: number;
    overallAccuracy: number;
    bestScorePercent: number;
    avgScorePercent: number;
    totalTimeMinutes: number;
    strongSubjectsCount: number;
    moderateSubjectsCount: number;
    weakSubjectsCount: number;
    strongestSubject: SubjectHeatmapItem | null;
    weakestSubject: SubjectHeatmapItem | null;
  };
  availableExams: string[];
  subjectHeatmap: SubjectHeatmapItem[];
  topicHeatmap: TopicHeatmapItem[];
  difficultyMatrix: DifficultyMatrixRow[];
  examHeatmap: ExamHeatmapItem[];
  attemptTrend: AttemptTrendItem[];
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/analytics`;

  getDashboardAnalytics(): Observable<StudentAnalytics> {
    return this.http.get<{ success: boolean; data: StudentAnalytics }>(`${this.apiUrl}/dashboard`).pipe(
      map(res => res.data)
    );
  }

  getPerformanceHeatmap(examName?: string): Observable<PerformanceHeatmapData> {
    let params = new HttpParams();
    if (examName && examName !== 'All') {
      params = params.set('examName', examName);
    }
    return this.http
      .get<{ success: boolean; data: PerformanceHeatmapData }>(`${this.apiUrl}/performance-heatmap`, { params })
      .pipe(map(res => res.data));
  }

  getAttemptReview(attemptId: string): Observable<AttemptReviewDetail> {
    return this.http
      .get<{ success: boolean; data: AttemptReviewDetail }>(`${this.apiUrl}/attempt/${attemptId}`)
      .pipe(map(res => res.data));
  }
}
