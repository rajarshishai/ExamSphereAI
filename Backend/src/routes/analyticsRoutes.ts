import { Router } from 'express';
import {
  getAttemptReview,
  getPerformanceHeatmap,
  getStudentDashboardAnalytics
} from '../controllers/analyticsController';
import protect from '../middleware/authMiddleware';

const router = Router();

router.get('/dashboard', protect, getStudentDashboardAnalytics);
router.get('/performance-heatmap', protect, getPerformanceHeatmap);
router.get('/attempt/:attemptId', protect, getAttemptReview);

export default router;
