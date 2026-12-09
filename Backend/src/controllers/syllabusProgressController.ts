
import { Request, Response } from 'express';
import mongoose from 'mongoose';

import Syllabus from '../models/Syllabus';
import SyllabusProgress from '../models/SyllabusProgress';
import Exam from '../models/Exam';
import { examsCatalog } from '../data/examsCatalog';

// Helper: safely get topic ID from Mongoose subdocuments.
const getTopicId = (topic: unknown): string => {
  const topicDocument = topic as {
    _id?: mongoose.Types.ObjectId;
    id?: string;
    title?: string;
  };

  return topicDocument._id ? topicDocument._id.toString() : (topicDocument.id || topicDocument.title || '');
};

// Helper: collect all syllabus topic IDs and titles.
const getTopicIds = (syllabus: any): string[] => {
  return syllabus.subjects.flatMap((subject: any) =>
    subject.topics.map((topic: unknown) => getTopicId(topic))
  );
};

// Helper: resolve an exam ID or slug to a valid mongoose ObjectId
const resolveExamObjectId = async (examIdOrSlug: string): Promise<mongoose.Types.ObjectId | null> => {
  if (mongoose.Types.ObjectId.isValid(examIdOrSlug)) {
    return new mongoose.Types.ObjectId(examIdOrSlug);
  }

  const clean = String(examIdOrSlug).toLowerCase().trim();
  let exam = await Exam.findOne({
    $or: [
      { slug: clean },
      { slug: new RegExp(`^${clean}$`, 'i') },
      { name: new RegExp(`^${clean.replace(/[-_]/g, ' ')}$`, 'i') }
    ]
  });

  if (!exam) {
    const catalogExam = examsCatalog.find(
      e => e.slug.toLowerCase() === clean || e.name.toLowerCase().includes(clean)
    );
    if (catalogExam) {
      exam = await Exam.create({
        name: catalogExam.name,
        slug: catalogExam.slug,
        category: catalogExam.category as any,
        isActive: true
      });
    }
  }

  return exam ? (exam._id as mongoose.Types.ObjectId) : null;
};


// GET STUDENT PROGRESS
export const getStudentProgress = async (
  req: Request,
  res: Response
) => {
  try {
    const examId = req.params.examId;

    // Get authenticated student ID.
    const userId = (req as any).user?.id;

    // Validate authentication.
    if (
      !userId ||
      typeof userId !== 'string' &&
      !(userId instanceof mongoose.Types.ObjectId) ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    // Validate exam ID (accepts ObjectId or string slug)
    if (typeof examId !== 'string' || !examId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid exam ID'
      });
    }

    const examObjectId = await resolveExamObjectId(examId);
    if (!examObjectId) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found'
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    // Find syllabus.
    let syllabus = await Syllabus.findOne({
      examId: examObjectId
    });

    if (!syllabus) {
      const examDoc = await Exam.findById(examObjectId);
      const catalogExam = examsCatalog.find(
        e => (examDoc && e.slug.toLowerCase() === examDoc.slug.toLowerCase()) ||
             (examDoc && e.name.toLowerCase() === examDoc.name.toLowerCase()) ||
             e.slug.toLowerCase() === examId.toLowerCase()
      );
      if (catalogExam) {
        syllabus = await Syllabus.create({
          examId: examObjectId,
          examName: catalogExam.name,
          category: catalogExam.category,
          subjects: (catalogExam.subjects || ['Core Fundamentals', 'Advanced Topics', 'Revision']).map(s => ({
            name: s,
            topics: [
              { title: `${s} - Fundamental Principles & Core Concepts`, importance: 'High', estimatedHours: 8 },
              { title: `${s} - Problem Solving & Numerical Practice`, importance: 'High', estimatedHours: 12 },
              { title: `${s} - High-Yield Previous Year Questions`, importance: 'High', estimatedHours: 10 },
              { title: `${s} - Formula Review & Speed Drills`, importance: 'Medium', estimatedHours: 6 }
            ]
          }))
        });
      }
    }

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found'
      });
    }

    const topicIds = getTopicIds(syllabus);

    // Find existing student progress.
    let progress = await SyllabusProgress.findOne({
      userId: userObjectId,
      examId: examObjectId
    });

    // Initialize progress if it does not exist.
    if (!progress) {
      progress = await SyllabusProgress.create({
        userId: userObjectId,
        examId: examObjectId,
        topics: topicIds.map(topicId => ({
          topicId,
          completed: false
        }))
      });
    }

    // Synchronize new and deleted syllabus topics.
    const validIds = new Set(topicIds);

    const existingIds = new Set(
      progress.topics.map(topic => topic.topicId)
    );

    const newTopics = topicIds
      .filter(id => !existingIds.has(id))
      .map(topicId => ({
        topicId,
        completed: false
      }));

    progress.topics = [
      ...progress.topics.filter(topic =>
        validIds.has(topic.topicId)
      ),
      ...newTopics
    ] as any;

    await progress.save();

    // Calculate overall progress.
    const completedCount = progress.topics.filter(
      topic => topic.completed
    ).length;

    const totalTopics = topicIds.length;

    const percentage = totalTopics
      ? Math.round((completedCount / totalTopics) * 100)
      : 0;

    // Calculate subject-wise progress.
    const subjects = syllabus.subjects.map((subject: any) => {
      const completed = subject.topics.filter((topic: unknown) => {
        const currentTopicId = getTopicId(topic);

        return progress!.topics.some(
          item =>
            item.topicId === currentTopicId &&
            item.completed
        );
      }).length;

      const total = subject.topics.length;

      return {
        subjectName: subject.name,
        totalTopics: total,
        completedTopics: completed,
        completionPercentage: total
          ? Math.round((completed / total) * 100)
          : 0
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        examName: syllabus.examName,
        totalTopics,
        completedTopics: completedCount,
        pendingTopics: totalTopics - completedCount,
        completionPercentage: percentage,
        completedTopicIds: progress.topics.filter(t => t.completed).map(t => t.topicId),
        subjects
      }
    });

  } catch (error) {
    console.error('Progress Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch student progress'
    });
  }
};


// UPDATE TOPIC COMPLETION
export const updateTopicProgress = async (
  req: Request,
  res: Response
) => {
  try {
    const examId = req.params.examId;
    const topicId = req.params.topicId;
    const { completed } = req.body;

    // Get authenticated student ID.
    const userId = (req as any).user?.id;

    // Validate authentication.
    if (
      !userId ||
      typeof userId !== 'string' &&
      !(userId instanceof mongoose.Types.ObjectId) ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    // Validate exam ID (accepts ObjectId or string slug)
    if (typeof examId !== 'string' || !examId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid exam ID'
      });
    }

    const examObjectId = await resolveExamObjectId(examId);
    if (!examObjectId) {
      return res.status(404).json({
        success: false,
        message: 'Exam not found'
      });
    }

    // Validate topic ID.
    if (
      typeof topicId !== 'string' ||
      !topicId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid topic ID'
      });
    }

    // Validate completion status.
    if (typeof completed !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'completed must be true or false'
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    // Find syllabus.
    let syllabus = await Syllabus.findOne({
      examId: examObjectId
    });

    if (!syllabus) {
      const examDoc = await Exam.findById(examObjectId);
      const catalogExam = examsCatalog.find(
        e => (examDoc && e.slug.toLowerCase() === examDoc.slug.toLowerCase()) ||
             (examDoc && e.name.toLowerCase() === examDoc.name.toLowerCase()) ||
             e.slug.toLowerCase() === examId.toLowerCase()
      );
      if (catalogExam) {
        syllabus = await Syllabus.create({
          examId: examObjectId,
          examName: catalogExam.name,
          category: catalogExam.category,
          subjects: (catalogExam.subjects || ['Core Fundamentals', 'Advanced Topics', 'Revision']).map(s => ({
            name: s,
            topics: [
              { title: `${s} - Fundamental Principles & Core Concepts`, importance: 'High', estimatedHours: 8 },
              { title: `${s} - Problem Solving & Numerical Practice`, importance: 'High', estimatedHours: 12 },
              { title: `${s} - High-Yield Previous Year Questions`, importance: 'High', estimatedHours: 10 },
              { title: `${s} - Formula Review & Speed Drills`, importance: 'Medium', estimatedHours: 6 }
            ]
          }))
        });
      }
    }

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found'
      });
    }

    const topicIds = getTopicIds(syllabus);

    // Check whether topic belongs to this syllabus (or matches topic ID/title)
    const matchedTopicId = topicIds.find(id => id === topicId || id.toLowerCase() === topicId.toLowerCase()) || topicId;

    // Update student progress (or initialize if not yet created)
    let progress = await SyllabusProgress.findOne({
      userId: userObjectId,
      examId: examObjectId
    });

    if (!progress) {
      progress = await SyllabusProgress.create({
        userId: userObjectId,
        examId: examObjectId,
        topics: topicIds.map(tId => ({
          topicId: tId,
          completed: tId === matchedTopicId ? completed : false,
          completedAt: tId === matchedTopicId && completed ? new Date() : undefined
        }))
      });
    } else {
      const topicEntry = progress.topics.find(t => t.topicId === matchedTopicId || t.topicId.toLowerCase() === topicId.toLowerCase());
      if (topicEntry) {
        topicEntry.completed = completed;
        topicEntry.completedAt = completed ? new Date() : undefined;
      } else {
        progress.topics.push({
          topicId: matchedTopicId,
          completed,
          completedAt: completed ? new Date() : undefined
        });
      }
      await progress.save();
    }

    // Calculate updated progress.
    const completedCount = progress.topics.filter(
      topic => topic.completed
    ).length;

    const totalTopics = topicIds.length;

    return res.status(200).json({
      success: true,
      message: 'Topic progress updated successfully',
      data: {
        completed,
        totalTopics,
        completedTopics: completedCount,
        pendingTopics: totalTopics - completedCount,
        completionPercentage: totalTopics
          ? Math.round((completedCount / totalTopics) * 100)
          : 0
      }
    });

  } catch (error) {
    console.error('Update Progress Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to update topic progress'
    });
  }
};
