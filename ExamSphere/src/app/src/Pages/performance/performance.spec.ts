import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Performance } from './performance';
import { AnalyticsService, PerformanceHeatmapData } from '../../../core/services/analytics.service';
import { ProfileService } from '../../../core/services/profile.service';
import { AuthService } from '../../../core/services/auth.service/auth.service';
import { ToastService } from '../../../core/services/toast.service';

const MOCK_HEATMAP: PerformanceHeatmapData = {
  summary: {
    totalTests: 3,
    totalQuestionsSeen: 30,
    totalAttempted: 26,
    totalCorrect: 18,
    totalWrong: 8,
    totalSkipped: 4,
    overallAccuracy: 69,
    bestScorePercent: 85,
    avgScorePercent: 68,
    totalTimeMinutes: 45,
    strongSubjectsCount: 1,
    moderateSubjectsCount: 1,
    weakSubjectsCount: 1,
    strongestSubject: {
      subject: 'Physics',
      testsCount: 3,
      totalQuestions: 10,
      attempted: 10,
      correct: 9,
      wrong: 1,
      skipped: 0,
      marksEarned: 35,
      accuracy: 90,
      attemptRate: 100,
      strength: 'Strong',
      heatLevel: 4
    },
    weakestSubject: {
      subject: 'Organic Chemistry',
      testsCount: 2,
      totalQuestions: 10,
      attempted: 8,
      correct: 3,
      wrong: 5,
      skipped: 2,
      marksEarned: 7,
      accuracy: 38,
      attemptRate: 80,
      strength: 'Weak',
      heatLevel: 1
    }
  },
  availableExams: ['JEE Main'],
  subjectHeatmap: [
    {
      subject: 'Organic Chemistry',
      testsCount: 2,
      totalQuestions: 10,
      attempted: 8,
      correct: 3,
      wrong: 5,
      skipped: 2,
      marksEarned: 7,
      accuracy: 38,
      attemptRate: 80,
      strength: 'Weak',
      heatLevel: 1
    },
    {
      subject: 'Mathematics',
      testsCount: 2,
      totalQuestions: 10,
      attempted: 8,
      correct: 5,
      wrong: 3,
      skipped: 2,
      marksEarned: 17,
      accuracy: 63,
      attemptRate: 80,
      strength: 'Moderate',
      heatLevel: 2
    },
    {
      subject: 'Physics',
      testsCount: 3,
      totalQuestions: 10,
      attempted: 10,
      correct: 9,
      wrong: 1,
      skipped: 0,
      marksEarned: 35,
      accuracy: 90,
      attemptRate: 100,
      strength: 'Strong',
      heatLevel: 4
    }
  ],
  topicHeatmap: [
    {
      subject: 'Organic Chemistry',
      topic: 'Reaction Mechanisms',
      totalQuestions: 6,
      attempted: 5,
      correct: 2,
      wrong: 3,
      skipped: 1,
      marksEarned: 5,
      accuracy: 40,
      attemptRate: 83,
      strength: 'Weak',
      heatLevel: 1
    }
  ],
  difficultyMatrix: [],
  examHeatmap: [],
  attemptTrend: [
    {
      id: 'att-1',
      testTitle: 'JEE Main Full Mock #1',
      examName: 'JEE Main',
      score: 60,
      maxScore: 100,
      scorePercent: 60,
      accuracyPercentage: 70,
      correctCount: 16,
      wrongCount: 7,
      skippedCount: 2,
      totalQuestions: 25,
      timeSpentSeconds: 900,
      completedAt: new Date().toISOString()
    }
  ]
};

describe('Performance', () => {
  let component: Performance;
  let fixture: ComponentFixture<Performance>;

  const analyticsSpy = {
    getPerformanceHeatmap: () => of(MOCK_HEATMAP),
    getAttemptReview: () =>
      of({
        id: 'att-1',
        testTitle: 'JEE Main Full Mock #1',
        examName: 'JEE Main',
        score: 60,
        maxScore: 100,
        accuracyPercentage: 70,
        totalQuestions: 1,
        attemptedCount: 1,
        correctCount: 1,
        wrongCount: 0,
        timeSpentSeconds: 60,
        completedAt: new Date().toISOString(),
        questionsReview: []
      })
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Performance],
      providers: [
        provideRouter([]),
        { provide: AnalyticsService, useValue: analyticsSpy },
        { provide: ProfileService, useValue: { profile: () => ({ personal: { fullName: 'Rajarshi' } }) } },
        { provide: AuthService, useValue: { getUser: () => ({ name: 'Rajarshi' }) } },
        ToastService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Performance);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create and load heatmap summary', () => {
    expect(component).toBeTruthy();
    expect(component.heatmapData()?.summary.overallAccuracy).toBe(69);
    expect(component.heatmapData()?.summary.strongestSubject?.subject).toBe('Physics');
    expect(component.heatmapData()?.summary.weakestSubject?.subject).toBe('Organic Chemistry');
  });

  it('should filter subjects by strength and open attempt review modal', () => {
    component.strengthFilter.set('Weak');
    expect(component.filteredSubjects().map((s) => s.subject)).toEqual(['Organic Chemistry']);

    component.openAttemptReview('att-1');
    expect(component.isReviewModalOpen()).toBe(true);
    expect(component.selectedAttemptReview()?.testTitle).toBe('JEE Main Full Mock #1');

    component.onEscapeKey();
    expect(component.isReviewModalOpen()).toBe(false);
  });
});
