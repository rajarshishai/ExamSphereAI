import { Router } from 'express';
import protect, { optionalAuth, requireAdmin } from '../middleware/authMiddleware';
import {
  getSocialImpactOverview,
  joinOrPledgeDrive,
  proposeDrive,
  getMySocialImpact,
  getAdminSocialProposals,
  moderateSocialProposal
} from '../controllers/socialImpactController';

const router = Router();

// Public / Optional-auth community endpoints
router.get('/overview', optionalAuth, getSocialImpactOverview);
router.post('/join', optionalAuth, joinOrPledgeDrive);
router.post('/propose', optionalAuth, proposeDrive);

// Authenticated student endpoints
router.get('/my', protect, getMySocialImpact);

// Admin moderation endpoints
router.get('/admin/proposals', protect, requireAdmin, getAdminSocialProposals);
router.patch('/admin/proposals/:id', protect, requireAdmin, moderateSocialProposal);

export default router;
