import { Request, Response } from 'express';
import mongoose from 'mongoose';
import TestAttempt from '../models/TestAttempt';
import MockTest from '../models/MockTest';
import SyllabusProgress from '../models/SyllabusProgress';

type StrengthLabel = 'Strong' | 'Moderate' | 'Weak' | 'Unattempted';
type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

interface BucketStats {
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  marksEarned: number;
}

const getUserId = (req: Request): string | undefined => {
  const user = (req as any).user;
  return user?.id ?? user?._id?.toString();
};

const createEmptyBucket = (): BucketStats => ({
  totalQuestions: 0,
  attempted: 0,
  correct: 0,
  wrong: 0,
  skipped: 0,
  marksEarned: 0
});

const classifyStrength = (accuracy: number, attempted: number): StrengthLabel => {
  if (attempted === 0) return 'Unattempted';
  if (accuracy >= 75) return 'Strong';
  if (accuracy >= 50) return 'Moderate';
  return 'Weak';
};

const computeHeatLevel = (accuracy: number, attempted: number): number => {
  if (attempted === 0) return 0;
  if (accuracy >= 80) return 4;
  if (accuracy >= 65) return 3;
  if (accuracy >= 45) return 2;
  return 1;
};

const formatCellStat = (bucket: BucketStats) => {
  const accuracy = bucket.attempted > 0 ? Math.round((bucket.correct / bucket.attempted) * 100) : 0;
  const attemptRate =
    bucket.totalQuestions > 0 ? Math.round((bucket.attempted / bucket.totalQuestions) * 100) : 0;
  return {
    totalQuestions: bucket.totalQuestions,
    attempted: bucket.attempted,
    correct: bucket.correct,
    wrong: bucket.wrong,
    skipped: bucket.skipped,
    marksEarned: Math.round(bucket.marksEarned * 10) / 10,
    accuracy,
    attemptRate,
    strength: classifyStrength(accuracy, bucket.attempted),
    heatLevel: computeHeatLevel(accuracy, bucket.attempted)
  };
};

export const getStudentDashboardAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const attempts = await TestAttempt.find({ userId: userObjectId }).sort({ completedAt: -1, createdAt: -1 });

    const totalTests = attempts.length;
    let totalQuestionsAttempted = 0;
    let totalCorrect = 0;

    const subjectStatsMap: Record<string, { attempted: number; correct: number }> = {};

    attempts.forEach(att => {
      totalQuestionsAttempted += att.attemptedCount;
      totalCorrect += att.correctCount;

      att.answers.forEach(ans => {
        const isAttempted = ans.isAttempted !== undefined ? ans.isAttempted : ans.selectedOptionIndex >= 0;
        if (!isAttempted) return;

        const subj = (ans.subject || 'General').trim();
        if (!subjectStatsMap[subj]) {
          subjectStatsMap[subj] = { attempted: 0, correct: 0 };
        }
        subjectStatsMap[subj].attempted++;
        if (ans.isCorrect) {
          subjectStatsMap[subj].correct++;
        }
      });
    });

    const averageAccuracy = totalQuestionsAttempted > 0
      ? Math.round((totalCorrect / totalQuestionsAttempted) * 100)
      : 0;

    const progressDocs = await SyllabusProgress.find({ userId: userObjectId });
    let totalTopicsCount = 0;
    let completedTopicsCount = 0;

    progressDocs.forEach(p => {
      totalTopicsCount += p.topics.length;
      completedTopicsCount += p.topics.filter(t => t.completed).length;
    });

    const syllabusCoverage = totalTopicsCount > 0
      ? Math.round((completedTopicsCount / totalTopicsCount) * 100)
      : 0;

    const subjectBreakdown = Object.keys(subjectStatsMap).map(subj => {
      const s = subjectStatsMap[subj];
      const acc = s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0;
      return {
        subject: subj,
        accuracy: acc,
        questionsAttempted: s.attempted,
        status: acc >= 75 ? 'Strong' : acc >= 50 ? 'Moderate' : 'Needs Practice'
      };
    });

    const readinessIndex = totalTests === 0 && completedTopicsCount === 0
      ? 0
      : Math.min(98, Math.max(15, Math.round(averageAccuracy * 0.55 + syllabusCoverage * 0.45)));

    return res.status(200).json({
      success: true,
      data: {
        totalTestsAttempted: totalTests,
        totalQuestionsSolved: totalQuestionsAttempted,
        averageAccuracy,
        syllabusCoverage,
        readinessIndex,
        subjectBreakdown,
        recentAttempts: attempts.slice(0, 5).map(a => ({
          id: a._id,
          testTitle: a.testTitle,
          examName: a.examName,
          score: a.score,
          maxScore: a.maxScore,
          accuracy: a.accuracyPercentage,
          completedAt: a.completedAt
        }))
      }
    });
  } catch (error) {
    console.error('Analytics Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch student analytics' });
  }
};

// GET /api/analytics/performance-heatmap
// Computes accurate Subject, Topic, and Difficulty Heatmaps directly from MongoDB TestAttempt + MockTest questions
export const getPerformanceHeatmap = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const examFilter = typeof req.query.examName === 'string' ? req.query.examName.trim() : '';

    const allAttempts = await TestAttempt.find({ userId: userObjectId })
      .sort({ completedAt: -1, createdAt: -1 })
      .lean();

    const availableExams = Array.from(
      new Set(allAttempts.map(a => a.examName).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    const filteredAttempts = examFilter && examFilter !== 'All'
      ? allAttempts.filter(a => a.examName === examFilter)
      : allAttempts;

    // Fetch referenced MockTests so historical attempts without topic/difficulty on answers get accurate question metadata
    const mockTestIds = Array.from(
      new Set(
        filteredAttempts
          .map(a => a.mockTestId?.toString())
          .filter((id): id is string => Boolean(id && mongoose.Types.ObjectId.isValid(id)))
      )
    ).map(id => new mongoose.Types.ObjectId(id));

    const mockTests = mockTestIds.length > 0
      ? await MockTest.find({ _id: { $in: mockTestIds } })
          .select('questions difficulty subject examName')
          .lean()
      : [];

    const mockTestMap = new Map<string, any>();
    mockTests.forEach(mt => {
      mockTestMap.set(mt._id.toString(), mt);
    });

    const subjectBuckets = new Map<string, BucketStats & { testIds: Set<string> }>();
    const topicBuckets = new Map<string, BucketStats & { subject: string; topic: string }>();
    const difficultyMatrixBuckets = new Map<string, Record<DifficultyLevel, BucketStats>>();
    const examBuckets = new Map<
      string,
      {
        examName: string;
        attemptsCount: number;
        totalAttempted: number;
        totalCorrect: number;
        bestPercent: number;
        lastAttemptAt: Date;
      }
    >();

    let totalQuestionsSeen = 0;
    let totalAttempted = 0;
    let totalCorrect = 0;
    let totalWrong = 0;
    let totalSkipped = 0;
    let totalTimeSeconds = 0;
    let bestScorePercent = 0;
    let scorePercentSum = 0;

    filteredAttempts.forEach(att => {
      const attemptIdStr = att._id.toString();
      const mt = att.mockTestId ? mockTestMap.get(att.mockTestId.toString()) : null;
      const questionsArr: any[] = mt?.questions || [];

      const maxScore = att.maxScore > 0 ? att.maxScore : 100;
      const scorePercent = Math.min(100, Math.max(0, Math.round((att.score / maxScore) * 100)));
      if (scorePercent > bestScorePercent) bestScorePercent = scorePercent;
      scorePercentSum += scorePercent;
      totalTimeSeconds += att.timeSpentSeconds || 0;

      // Exam summary bucket
      const exName = att.examName || mt?.examName || 'Competitive Exam';
      if (!examBuckets.has(exName)) {
        examBuckets.set(exName, {
          examName: exName,
          attemptsCount: 0,
          totalAttempted: 0,
          totalCorrect: 0,
          bestPercent: 0,
          lastAttemptAt: att.completedAt || new Date()
        });
      }
      const exEntry = examBuckets.get(exName)!;
      exEntry.attemptsCount++;
      if (scorePercent > exEntry.bestPercent) exEntry.bestPercent = scorePercent;
      if (att.completedAt && att.completedAt > exEntry.lastAttemptAt) {
        exEntry.lastAttemptAt = att.completedAt;
      }

      const answersList = Array.isArray(att.answers) ? att.answers : [];

      if (answersList.length === 0) {
        // Fallback if an attempt was stored without per-question answer rows
        const fallbackSubj = mt?.subject || 'Full Syllabus';
        const qSeen = att.totalQuestions || 0;
        const qAtt = att.attemptedCount || 0;
        const qCor = att.correctCount || 0;
        const qWrg = att.wrongCount || Math.max(0, qAtt - qCor);
        const qSkip = Math.max(0, qSeen - qAtt);

        totalQuestionsSeen += qSeen;
        totalAttempted += qAtt;
        totalCorrect += qCor;
        totalWrong += qWrg;
        totalSkipped += qSkip;
        exEntry.totalAttempted += qAtt;
        exEntry.totalCorrect += qCor;

        if (!subjectBuckets.has(fallbackSubj)) {
          subjectBuckets.set(fallbackSubj, { ...createEmptyBucket(), testIds: new Set() });
        }
        const sb = subjectBuckets.get(fallbackSubj)!;
        sb.totalQuestions += qSeen;
        sb.attempted += qAtt;
        sb.correct += qCor;
        sb.wrong += qWrg;
        sb.skipped += qSkip;
        sb.marksEarned += att.score || 0;
        sb.testIds.add(attemptIdStr);
        return;
      }

      answersList.forEach(ans => {
        const refQ = questionsArr[ans.questionIndex];
        const subject = (ans.subject || refQ?.subject || mt?.subject || 'General').trim() || 'General';
        const topic = (ans.topic || refQ?.topic || subject).trim() || subject;
        const rawDiff = ans.difficulty || refQ?.difficulty || mt?.difficulty || 'Medium';
        const difficulty: DifficultyLevel =
          rawDiff === 'Easy' || rawDiff === 'Hard' ? rawDiff : 'Medium';

        const isAttempted = ans.isAttempted !== undefined ? ans.isAttempted : ans.selectedOptionIndex >= 0;
        const isCorrect = isAttempted && Boolean(ans.isCorrect);
        const isWrong = isAttempted && !isCorrect;
        const marks = Number(ans.marksAwarded) || 0;

        totalQuestionsSeen++;
        if (isAttempted) {
          totalAttempted++;
          exEntry.totalAttempted++;
          if (isCorrect) {
            totalCorrect++;
            exEntry.totalCorrect++;
          } else {
            totalWrong++;
          }
        } else {
          totalSkipped++;
        }

        // Subject bucket
        if (!subjectBuckets.has(subject)) {
          subjectBuckets.set(subject, { ...createEmptyBucket(), testIds: new Set() });
        }
        const sb = subjectBuckets.get(subject)!;
        sb.totalQuestions++;
        if (isAttempted) sb.attempted++;
        else sb.skipped++;
        if (isCorrect) sb.correct++;
        if (isWrong) sb.wrong++;
        sb.marksEarned += marks;
        sb.testIds.add(attemptIdStr);

        // Topic bucket
        const topicKey = `${subject}:::${topic}`;
        if (!topicBuckets.has(topicKey)) {
          topicBuckets.set(topicKey, { ...createEmptyBucket(), subject, topic });
        }
        const tb = topicBuckets.get(topicKey)!;
        tb.totalQuestions++;
        if (isAttempted) tb.attempted++;
        else tb.skipped++;
        if (isCorrect) tb.correct++;
        if (isWrong) tb.wrong++;
        tb.marksEarned += marks;

        // Difficulty matrix bucket
        if (!difficultyMatrixBuckets.has(subject)) {
          difficultyMatrixBuckets.set(subject, {
            Easy: createEmptyBucket(),
            Medium: createEmptyBucket(),
            Hard: createEmptyBucket()
          });
        }
        const db = difficultyMatrixBuckets.get(subject)![difficulty];
        db.totalQuestions++;
        if (isAttempted) db.attempted++;
        else db.skipped++;
        if (isCorrect) db.correct++;
        if (isWrong) db.wrong++;
        db.marksEarned += marks;
      });
    });

    const subjectHeatmap = Array.from(subjectBuckets.entries())
      .map(([subject, bucket]) => ({
        subject,
        testsCount: bucket.testIds.size,
        ...formatCellStat(bucket)
      }))
      .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted);

    const topicHeatmap = Array.from(topicBuckets.values())
      .map(tb => ({
        subject: tb.subject,
        topic: tb.topic,
        ...formatCellStat(tb)
      }))
      .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted);

    const difficultyMatrix = subjectHeatmap.map(subjRow => {
      const levels = difficultyMatrixBuckets.get(subjRow.subject) || {
        Easy: createEmptyBucket(),
        Medium: createEmptyBucket(),
        Hard: createEmptyBucket()
      };
      return {
        subject: subjRow.subject,
        overallAccuracy: subjRow.accuracy,
        strength: subjRow.strength,
        levels: {
          Easy: formatCellStat(levels.Easy),
          Medium: formatCellStat(levels.Medium),
          Hard: formatCellStat(levels.Hard)
        }
      };
    });

    const examHeatmap = Array.from(examBuckets.values())
      .map(ex => ({
        examName: ex.examName,
        attemptsCount: ex.attemptsCount,
        avgAccuracy: ex.totalAttempted > 0 ? Math.round((ex.totalCorrect / ex.totalAttempted) * 100) : 0,
        bestPercent: ex.bestPercent,
        lastAttemptAt: ex.lastAttemptAt
      }))
      .sort((a, b) => b.attemptsCount - a.attemptsCount);

    const attemptTrend = filteredAttempts.slice(0, 15).map(a => {
      const maxScore = a.maxScore > 0 ? a.maxScore : 100;
      const skipped = Math.max(0, (a.totalQuestions || 0) - (a.attemptedCount || 0));
      return {
        id: a._id,
        testTitle: a.testTitle,
        examName: a.examName,
        score: a.score,
        maxScore: a.maxScore,
        scorePercent: Math.min(100, Math.max(0, Math.round((a.score / maxScore) * 100))),
        accuracyPercentage: a.accuracyPercentage,
        correctCount: a.correctCount,
        wrongCount: a.wrongCount,
        skippedCount: skipped,
        totalQuestions: a.totalQuestions,
        timeSpentSeconds: a.timeSpentSeconds,
        completedAt: a.completedAt
      };
    });

    const overallAccuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
    const avgScorePercent =
      filteredAttempts.length > 0 ? Math.round(scorePercentSum / filteredAttempts.length) : 0;

    const evaluatedSubjects = subjectHeatmap.filter(s => s.attempted > 0);
    const sortedByBest = [...evaluatedSubjects].sort((a, b) => b.accuracy - a.accuracy || b.attempted - a.attempted);
    const strongSubjects = evaluatedSubjects.filter(s => s.strength === 'Strong');
    const moderateSubjects = evaluatedSubjects.filter(s => s.strength === 'Moderate');
    const weakSubjects = evaluatedSubjects.filter(s => s.strength === 'Weak');

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalTests: filteredAttempts.length,
          totalQuestionsSeen,
          totalAttempted,
          totalCorrect,
          totalWrong,
          totalSkipped,
          overallAccuracy,
          bestScorePercent,
          avgScorePercent,
          totalTimeMinutes: Math.round(totalTimeSeconds / 60),
          strongSubjectsCount: strongSubjects.length,
          moderateSubjectsCount: moderateSubjects.length,
          weakSubjectsCount: weakSubjects.length,
          strongestSubject: sortedByBest[0] || null,
          weakestSubject: evaluatedSubjects[0] || null
        },
        availableExams,
        subjectHeatmap,
        topicHeatmap,
        difficultyMatrix,
        examHeatmap,
        attemptTrend
      }
    });
  } catch (error) {
    console.error('Performance Heatmap Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to compute mock test performance heatmap' });
  }
};

// GET /api/analytics/attempt/:attemptId
// Returns full question-by-question review for a student's past mock test attempt
export const getAttemptReview = async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const attemptId = String(req.params.attemptId || '');

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (!mongoose.Types.ObjectId.isValid(attemptId)) {
      return res.status(400).json({ success: false, message: 'Invalid attempt ID' });
    }

    const attempt = await TestAttempt.findOne({
      _id: new mongoose.Types.ObjectId(attemptId),
      userId: new mongoose.Types.ObjectId(userId)
    }).lean();

    if (!attempt) {
      return res.status(404).json({ success: false, message: 'Mock test attempt not found' });
    }

    const mockTest = attempt.mockTestId
      ? await MockTest.findById(attempt.mockTestId).lean()
      : null;
    const questions = mockTest?.questions || [];

    const questionsReview = (attempt.answers || []).map((ans) => {
      const refQ: any = questions[ans.questionIndex];
      const isAttempted = ans.isAttempted !== undefined ? ans.isAttempted : ans.selectedOptionIndex >= 0;
      return {
        questionIndex: ans.questionIndex,
        questionText: refQ?.questionText || `Question #${ans.questionIndex + 1}`,
        options: Array.isArray(refQ?.options) ? refQ.options : [],
        selectedOptionIndex: isAttempted ? ans.selectedOptionIndex : -1,
        correctOptionIndex: typeof refQ?.correctOptionIndex === 'number' ? refQ.correctOptionIndex : -1,
        isCorrect: isAttempted && Boolean(ans.isCorrect),
        isAttempted,
        marksAwarded: ans.marksAwarded || 0,
        explanation: refQ?.explanation || 'Explanation available in the corresponding mock test module.',
        subject: ans.subject || refQ?.subject || mockTest?.subject || 'General',
        topic: ans.topic || refQ?.topic || ans.subject || 'General',
        difficulty: ans.difficulty || refQ?.difficulty || mockTest?.difficulty || 'Medium'
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        id: attempt._id,
        testTitle: attempt.testTitle,
        examName: attempt.examName,
        score: attempt.score,
        maxScore: attempt.maxScore,
        accuracyPercentage: attempt.accuracyPercentage,
        totalQuestions: attempt.totalQuestions,
        attemptedCount: attempt.attemptedCount,
        correctCount: attempt.correctCount,
        wrongCount: attempt.wrongCount,
        timeSpentSeconds: attempt.timeSpentSeconds,
        completedAt: attempt.completedAt,
        questionsReview
      }
    });
  } catch (error) {
    console.error('Get Attempt Review Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load mock test attempt review' });
  }
};
