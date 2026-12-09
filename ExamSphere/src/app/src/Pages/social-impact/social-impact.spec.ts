import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { SocialImpact } from './social-impact';
import { SocialImpactService } from '../../../core/services/social-impact.service';

describe('SocialImpact', () => {
  let component: SocialImpact;
  let fixture: ComponentFixture<SocialImpact>;
  let service: SocialImpactService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SocialImpact],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();

    service = TestBed.inject(SocialImpactService);
    fixture = TestBed.createComponent(SocialImpact);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and expose all 3 community pillars', () => {
    expect(component).toBeTruthy();
    expect(component.pillars.length).toBe(3);
    expect(component.initiatives().length).toBeGreaterThanOrEqual(10);

    component.setFilter('environment');
    expect(component.filteredInitiatives().every((i) => i.pillar === 'environment')).toBe(true);
  });

  it('should build realistic certificate HTML containing logo and Rajarshi Shai signature', () => {
    const html = service.buildCertificateHtml({
      studentName: 'Ananya Verma',
      participations: [
        {
          studentName: 'Ananya Verma',
          city: 'Pune',
          driveSlug: 'edu-weekend-tutoring',
          driveTitle: 'Weekend Free Tutoring & Exam Mentoring',
          pillar: 'education',
          role: 'Weekend Mentor',
          weeklyHours: 4,
          status: 'pledged',
          certificateId: 'ES-IMP-2026-9001',
          joinedAt: new Date().toISOString()
        }
      ],
      totalWeeklyHours: 4,
      isFellow: false
    });

    expect(html).toContain('Ananya Verma');
    expect(html).toContain('ExamSphere AI Community Board');
    expect(html).toContain('Rajarshi Shai Signature');
    expect(html).toContain('ES-IMP-2026-9001');
  });
});
