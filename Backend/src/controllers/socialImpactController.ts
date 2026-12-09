import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import SocialDrive, { SocialPillar } from '../models/SocialDrive';
import SocialParticipation from '../models/SocialParticipation';
import UserActivity from '../models/UserActivity';
import { CURATED_SOCIAL_DRIVES, STARTER_PARTICIPANTS } from '../data/socialDrivesSeed';

const PILLAR_LABELS: Record<SocialPillar, string> = {
  education: 'Education & Digital Literacy',
  wellness: 'Health, Hygiene & Mental Well-being',
  environment: 'Environment & Sustainability'
};

const PILLAR_IMAGES: Record<SocialPillar, string> = {
  education: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80',
  wellness: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80',
  environment: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=900&q=80'
};

// In-memory fallback store when MongoDB is disconnected
const memoryDrives: any[] = CURATED_SOCIAL_DRIVES.map((d, idx) => ({
  _id: `mem-drive-${idx + 1}`,
  ...d,
  createdAt: new Date(),
  updatedAt: new Date()
}));

const memoryParticipations: any[] = STARTER_PARTICIPANTS.map((p, idx) => ({
  _id: `mem-part-${idx + 1}`,
  ...p
}));

const isDbConnected = (): boolean => mongoose.connection.readyState === 1;

const generateCertificateId = (): string => {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `ES-IMP-${year}-${suffix}`;
};

const slugifyTitle = (title: string): string => {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'community-drive'}-${Math.floor(100 + Math.random() * 900)}`;
};

const ensureSeeded = async (): Promise<void> => {
  if (!isDbConnected()) return;

  const drivesCount = await SocialDrive.countDocuments();
  if (drivesCount === 0) {
    await SocialDrive.insertMany(CURATED_SOCIAL_DRIVES);
  }

  const partsCount = await SocialParticipation.countDocuments();
  if (partsCount === 0) {
    await SocialParticipation.insertMany(STARTER_PARTICIPANTS);
  }
};

// GET /api/social-impact/overview
export const getSocialImpactOverview = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const clientKey = typeof req.query.clientKey === 'string' ? req.query.clientKey : '';

    if (!isDbConnected()) {
      const approvedDrives = memoryDrives.filter((d) => d.status === 'approved');
      const myParticipations = req.user
        ? memoryParticipations.filter((p) => p.userId === req.user?.id)
        : clientKey
          ? memoryParticipations.filter((p) => p.clientKey === clientKey)
          : [];

      const totalVolunteers = approvedDrives.reduce((acc, d) => acc + (d.volunteersCount || 0), 0);
      const totalWeeklyHours = memoryParticipations.reduce((acc, p) => acc + (p.weeklyHours || 0), 0);

      res.status(200).json({
        success: true,
        data: {
          drives: approvedDrives,
          participants: memoryParticipations.slice(0, 25),
          myParticipations,
          stats: {
            totalDrives: approvedDrives.length,
            totalVolunteers,
            totalWeeklyHours,
            totalParticipants: memoryParticipations.length
          }
        }
      });
      return;
    }

    await ensureSeeded();

    const drives = await SocialDrive.find({ status: 'approved' }).sort({ isCurated: -1, createdAt: -1 }).lean();
    const participants = await SocialParticipation.find()
      .sort({ joinedAt: -1 })
      .limit(30)
      .select('studentName city driveSlug driveTitle pillar role weeklyHours status certificateId joinedAt')
      .lean();

    let myParticipations: any[] = [];
    if (req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id)) {
      myParticipations = await SocialParticipation.find({
        userId: new mongoose.Types.ObjectId(req.user.id)
      })
        .sort({ joinedAt: -1 })
        .lean();
    } else if (clientKey) {
      myParticipations = await SocialParticipation.find({ clientKey })
        .sort({ joinedAt: -1 })
        .lean();
    }

    const totalVolunteers = drives.reduce((acc, d) => acc + (d.volunteersCount || 0), 0);
    const totalParticipantsCount = await SocialParticipation.countDocuments();
    const hoursAgg = await SocialParticipation.aggregate([
      { $group: { _id: null, total: { $sum: '$weeklyHours' } } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        drives,
        participants,
        myParticipations,
        stats: {
          totalDrives: drives.length,
          totalVolunteers,
          totalWeeklyHours: hoursAgg[0]?.total || 0,
          totalParticipants: totalParticipantsCount
        }
      }
    });
  } catch (error) {
    console.error('getSocialImpactOverview Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load social impact overview.' });
  }
};

// POST /api/social-impact/join
export const joinOrPledgeDrive = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      driveSlug,
      action,
      studentName,
      city,
      role,
      weeklyHours,
      clientKey
    } = req.body;

    if (!driveSlug) {
      res.status(400).json({ success: false, message: 'driveSlug is required.' });
      return;
    }

    const resolvedName = String(studentName || req.user?.name || 'ExamSphere Student').trim().slice(0, 80);
    const resolvedCity = String(city || 'Local Community').trim().slice(0, 80);
    const resolvedRole = String(role || 'Field Volunteer').trim().slice(0, 60);
    const resolvedHours = Math.max(1, Math.min(40, Number(weeklyHours) || 2));
    const isPledgeSubmission = Boolean(studentName || role || weeklyHours);

    if (!isDbConnected()) {
      const drive = memoryDrives.find((d) => d.slug === driveSlug);
      if (!drive) {
        res.status(404).json({ success: false, message: 'Initiative not found.' });
        return;
      }

      const matchFn = (p: any) =>
        p.driveSlug === driveSlug &&
        ((req.user?.id && p.userId === req.user.id) || (clientKey && p.clientKey === clientKey));

      const existingIdx = memoryParticipations.findIndex(matchFn);

      if (action === 'leave' || (!isPledgeSubmission && existingIdx > -1)) {
        if (existingIdx > -1) {
          memoryParticipations.splice(existingIdx, 1);
          drive.volunteersCount = Math.max(0, (drive.volunteersCount || 1) - 1);
        }
        res.status(200).json({
          success: true,
          joined: false,
          message: `Left "${drive.title}".`
        });
        return;
      }

      if (existingIdx > -1) {
        memoryParticipations[existingIdx] = {
          ...memoryParticipations[existingIdx],
          studentName: resolvedName,
          city: resolvedCity,
          role: resolvedRole,
          weeklyHours: resolvedHours,
          status: isPledgeSubmission ? 'pledged' : 'joined',
          joinedAt: new Date()
        };
        res.status(200).json({
          success: true,
          joined: true,
          data: memoryParticipations[existingIdx],
          message: `Updated participation for "${drive.title}".`
        });
        return;
      }

      const created = {
        _id: `mem-part-${Date.now()}`,
        userId: req.user?.id,
        clientKey,
        studentName: resolvedName,
        studentEmail: req.user?.email,
        city: resolvedCity,
        driveSlug: drive.slug,
        driveTitle: drive.title,
        pillar: drive.pillar,
        role: resolvedRole,
        weeklyHours: resolvedHours,
        status: isPledgeSubmission ? 'pledged' : 'joined',
        certificateId: generateCertificateId(),
        joinedAt: new Date()
      };
      memoryParticipations.unshift(created);
      drive.volunteersCount = (drive.volunteersCount || 0) + 1;

      res.status(201).json({
        success: true,
        joined: true,
        data: created,
        message: `Joined "${drive.title}"!`
      });
      return;
    }

    await ensureSeeded();

    const drive = await SocialDrive.findOne({ slug: driveSlug, status: 'approved' });
    if (!drive) {
      res.status(404).json({ success: false, message: 'Initiative not found.' });
      return;
    }

    const identityFilter: any = { driveSlug };
    if (req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id)) {
      identityFilter.userId = new mongoose.Types.ObjectId(req.user.id);
    } else if (clientKey) {
      identityFilter.clientKey = clientKey;
    } else {
      identityFilter.studentName = resolvedName;
    }

    const existing = await SocialParticipation.findOne(identityFilter);

    if (action === 'leave' || (!isPledgeSubmission && existing)) {
      if (existing) {
        await SocialParticipation.deleteOne({ _id: existing._id });
        await SocialDrive.updateOne(
          { _id: drive._id, volunteersCount: { $gt: 0 } },
          { $inc: { volunteersCount: -1 } }
        );
      }
      res.status(200).json({
        success: true,
        joined: false,
        message: `Left "${drive.title}".`
      });
      return;
    }

    if (existing) {
      existing.studentName = resolvedName;
      existing.city = resolvedCity;
      existing.role = resolvedRole;
      existing.weeklyHours = resolvedHours;
      existing.status = isPledgeSubmission ? 'pledged' : existing.status;
      existing.joinedAt = new Date();
      await existing.save();

      res.status(200).json({
        success: true,
        joined: true,
        data: existing,
        message: `Volunteer pledge updated for "${drive.title}".`
      });
      return;
    }

    const participation = await SocialParticipation.create({
      userId:
        req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id)
          ? new mongoose.Types.ObjectId(req.user.id)
          : undefined,
      clientKey: clientKey || undefined,
      studentName: resolvedName,
      studentEmail: req.user?.email || undefined,
      city: resolvedCity,
      driveSlug: drive.slug,
      driveTitle: drive.title,
      pillar: drive.pillar,
      role: resolvedRole,
      weeklyHours: resolvedHours,
      status: isPledgeSubmission ? 'pledged' : 'joined',
      certificateId: generateCertificateId(),
      joinedAt: new Date()
    });

    await SocialDrive.updateOne({ _id: drive._id }, { $inc: { volunteersCount: 1 } });

    if (req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id)) {
      await UserActivity.create({
        userId: new mongoose.Types.ObjectId(req.user.id),
        activityType: 'social_impact',
        title: `Social Impact: ${drive.title}`,
        description: `Joined as ${resolvedRole} (${resolvedHours} hrs/week) in ${resolvedCity}.`,
        metadata: {
          driveSlug: drive.slug,
          pillar: drive.pillar,
          weeklyHours: resolvedHours,
          certificateId: participation.certificateId
        }
      });
    }

    res.status(201).json({
      success: true,
      joined: true,
      data: participation,
      message: `Joined "${drive.title}"!`
    });
  } catch (error) {
    console.error('joinOrPledgeDrive Error:', error);
    res.status(500).json({ success: false, message: 'Failed to update social impact participation.' });
  }
};

// POST /api/social-impact/propose
export const proposeDrive = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      title,
      pillar,
      tagline,
      description,
      commitment,
      format,
      city,
      partnerSuggestion,
      actionSteps,
      proposerName
    } = req.body;

    if (!title || !pillar || !description) {
      res.status(400).json({
        success: false,
        message: 'Title, pillar, and description are required to propose a drive.'
      });
      return;
    }

    const cleanTitle = String(title).trim().slice(0, 140);
    const cleanDescription = String(description).trim().slice(0, 1500);
    if (cleanTitle.length < 4 || cleanDescription.length < 15) {
      res.status(400).json({
        success: false,
        message: 'Please provide a descriptive title (min 4 chars) and description (min 15 chars).'
      });
      return;
    }

    const validPillar: SocialPillar = ['education', 'wellness', 'environment'].includes(pillar)
      ? pillar
      : 'education';

    const cleanSteps = (Array.isArray(actionSteps)
      ? actionSteps.map((s: string) => String(s).trim()).filter(Boolean)
      : typeof actionSteps === 'string'
        ? actionSteps
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : []
    ).slice(0, 8);

    const payload = {
      slug: slugifyTitle(cleanTitle),
      pillar: validPillar,
      pillarLabel: PILLAR_LABELS[validPillar],
      badge: 'Student-Proposed Drive',
      title: cleanTitle,
      tagline: String(tagline || `Community initiative in ${String(city || 'your neighborhood').slice(0, 60)}`).trim().slice(0, 180),
      description: cleanDescription,
      impactMetric: 'New Local Drive',
      commitment: String(commitment || '2 hrs / weekend').trim().slice(0, 60),
      format: String(format || 'In-Person / Hybrid').trim().slice(0, 60),
      city: String(city || 'Local Community').trim().slice(0, 80),
      imageUrl: PILLAR_IMAGES[validPillar],
      imageAlt: `${cleanTitle} community initiative`,
      volunteersCount: 1,
      skillsGained: ['Community Leadership', 'Project Execution', 'Social Impact'],
      actionSteps:
        cleanSteps.length > 0
          ? cleanSteps
          : [
              'Coordinate with local student volunteers and community partners.',
              'Host the kickoff session and document participant attendance.',
              'Share measurable community outcomes on ExamSphere AI.'
            ],
      partnerSuggestion: String(partnerSuggestion || 'Local Schools, NGOs & Campus Clubs').trim().slice(0, 140),
      status: req.user?.role === 'admin' ? ('approved' as const) : ('pending' as const),
      proposedBy: {
        userId:
          req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id)
            ? new mongoose.Types.ObjectId(req.user.id)
            : undefined,
        name: String(proposerName || req.user?.name || 'ExamSphere Student').trim().slice(0, 80),
        email: req.user?.email || undefined,
        city: String(city || '').trim().slice(0, 80)
      },
      isCurated: false
    };

    if (!isDbConnected()) {
      const memDrive = {
        _id: `mem-prop-${Date.now()}`,
        ...payload,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      memoryDrives.unshift(memDrive);
      res.status(201).json({
        success: true,
        data: memDrive,
        message:
          memDrive.status === 'approved'
            ? 'Drive published immediately!'
            : 'Drive proposal submitted for Admin review!'
      });
      return;
    }

    const created = await SocialDrive.create(payload);

    if (req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id)) {
      await UserActivity.create({
        userId: new mongoose.Types.ObjectId(req.user.id),
        activityType: 'social_impact',
        title: `Proposed Drive: ${created.title}`,
        description: `Submitted a new ${created.pillarLabel} initiative for ${created.city}.`,
        metadata: { driveSlug: created.slug, status: created.status }
      });
    }

    res.status(201).json({
      success: true,
      data: created,
      message:
        created.status === 'approved'
          ? 'Drive published to Social Impact hub!'
          : 'Drive proposal submitted and queued for Admin approval!'
    });
  } catch (error) {
    console.error('proposeDrive Error:', error);
    res.status(500).json({ success: false, message: 'Failed to submit drive proposal.' });
  }
};

// GET /api/social-impact/my (Authenticated student summary + certificate metadata)
export const getMySocialImpact = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    if (!isDbConnected()) {
      const participations = memoryParticipations.filter((p) => p.userId === req.user?.id);
      const proposals = memoryDrives.filter((d) => d.proposedBy?.userId === req.user?.id);
      const totalWeeklyHours = participations.reduce((acc, p) => acc + (p.weeklyHours || 0), 0);

      res.status(200).json({
        success: true,
        data: {
          participations,
          proposals,
          totalWeeklyHours,
          certificateEligible: participations.length >= 1,
          isFellow: participations.length >= 2 && totalWeeklyHours >= 4
        }
      });
      return;
    }

    const userObjId = mongoose.Types.ObjectId.isValid(req.user.id)
      ? new mongoose.Types.ObjectId(req.user.id)
      : null;

    const participations = userObjId
      ? await SocialParticipation.find({ userId: userObjId }).sort({ joinedAt: -1 }).lean()
      : [];
    const proposals = userObjId
      ? await SocialDrive.find({ 'proposedBy.userId': userObjId }).sort({ createdAt: -1 }).lean()
      : [];

    const totalWeeklyHours = participations.reduce((acc, p) => acc + (p.weeklyHours || 0), 0);

    res.status(200).json({
      success: true,
      data: {
        participations,
        proposals,
        totalWeeklyHours,
        certificateEligible: participations.length >= 1,
        isFellow: participations.length >= 2 && totalWeeklyHours >= 4
      }
    });
  } catch (error) {
    console.error('getMySocialImpact Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load your social impact summary.' });
  }
};

// GET /api/social-impact/admin/proposals
export const getAdminSocialProposals = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!isDbConnected()) {
      const proposals = memoryDrives.filter((d) => !d.isCurated);
      res.status(200).json({
        success: true,
        data: {
          proposals,
          recentParticipants: memoryParticipations.slice(0, 20)
        }
      });
      return;
    }

    const proposals = await SocialDrive.find({ isCurated: false })
      .sort({ createdAt: -1 })
      .lean();
    const recentParticipants = await SocialParticipation.find()
      .sort({ joinedAt: -1 })
      .limit(20)
      .lean();

    res.status(200).json({
      success: true,
      data: {
        proposals,
        recentParticipants
      }
    });
  } catch (error) {
    console.error('getAdminSocialProposals Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load admin social impact proposals.' });
  }
};

// PATCH /api/social-impact/admin/proposals/:id
export const moderateSocialProposal = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || '');
    const { status } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Status must be approved or rejected.' });
      return;
    }

    if (!isDbConnected()) {
      const target = memoryDrives.find((d) => d._id === id);
      if (!target) {
        res.status(404).json({ success: false, message: 'Proposal not found.' });
        return;
      }
      target.status = status;
      res.status(200).json({
        success: true,
        data: target,
        message: `Drive proposal ${status}.`
      });
      return;
    }

    const updated = await SocialDrive.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    );

    if (!updated) {
      res.status(404).json({ success: false, message: 'Proposal not found.' });
      return;
    }

    res.status(200).json({
      success: true,
      data: updated,
      message: `Drive "${updated.title}" marked as ${status}.`
    });
  } catch (error) {
    console.error('moderateSocialProposal Error:', error);
    res.status(500).json({ success: false, message: 'Failed to moderate drive proposal.' });
  }
};
