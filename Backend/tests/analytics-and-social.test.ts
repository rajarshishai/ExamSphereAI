import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAttemptReview,
  getPerformanceHeatmap
} from '../src/controllers/analyticsController';
import {
  getSocialImpactOverview,
  joinOrPledgeDrive,
  proposeDrive
} from '../src/controllers/socialImpactController';

const createMockRes = () => {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    }
  };
  return res;
};

test('analyticsController rejects unauthenticated performance heatmap and review requests', async () => {
  const resHeatmap = createMockRes();
  await getPerformanceHeatmap({ query: {} } as any, resHeatmap);
  assert.equal(resHeatmap.statusCode, 401);
  assert.equal(resHeatmap.body.success, false);

  const resReview = createMockRes();
  await getAttemptReview({ params: { attemptId: '123' } } as any, resReview);
  assert.equal(resReview.statusCode, 401);
  assert.equal(resReview.body.success, false);
});

test('socialImpactController serves overview, joins a drive, and validates proposals in memory mode', async () => {
  const overviewRes = createMockRes();
  await getSocialImpactOverview({ query: { clientKey: 'test-client-1' } } as any, overviewRes);
  assert.equal(overviewRes.statusCode, 200);
  assert.equal(overviewRes.body.success, true);
  assert.ok(overviewRes.body.data.drives.length >= 10);

  const joinRes = createMockRes();
  await joinOrPledgeDrive(
    {
      body: {
        driveSlug: 'edu-weekend-tutoring',
        studentName: 'Test Learner',
        city: 'Pune',
        role: 'Weekend Mentor',
        weeklyHours: 4,
        clientKey: 'test-client-1'
      }
    } as any,
    joinRes
  );
  assert.equal(joinRes.statusCode, 201);
  assert.equal(joinRes.body.joined, true);
  assert.equal(joinRes.body.data.studentName, 'Test Learner');

  const invalidProposalRes = createMockRes();
  await proposeDrive({ body: { title: 'Hi', pillar: 'education', description: 'Too short' } } as any, invalidProposalRes);
  assert.equal(invalidProposalRes.statusCode, 400);
  assert.equal(invalidProposalRes.body.success, false);

  const validProposalRes = createMockRes();
  await proposeDrive(
    {
      body: {
        title: 'Sunday Community Math Lab',
        pillar: 'education',
        city: 'Jaipur',
        description: 'Weekly hands-on mathematics mentoring for Class 9 and 10 government school students.'
      }
    } as any,
    validProposalRes
  );
  assert.equal(validProposalRes.statusCode, 201);
  assert.equal(validProposalRes.body.success, true);
  assert.equal(validProposalRes.body.data.status, 'pending');
});
