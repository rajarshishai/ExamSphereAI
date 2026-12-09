
import { Request, Response } from 'express';
import Exam from '../models/Exam';
import { AuthRequest } from '../middleware/authMiddleware';
import { examsCatalog } from '../data/examsCatalog';
import { isDatabaseConnected } from '../config/database';

// GET ALL EXAMS WITH SEARCH, FILTER AND PAGINATION
export const getAllExams = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      search,
      category,
      mode,
      page = '1',
      limit = '12',
      sort = 'newest'
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(500, Math.max(1, Number(limit) || 12));

    const filter: Record<string, unknown> = {
      isActive: true
    };

    if (category && category !== 'All' && category !== 'All Categories') {
      const catStr = String(category).trim();
      if (catStr === 'Government' || catStr === 'Government & Civil Services') {
        filter.category = { $in: ['Government', 'Civil Services', 'State PSC'] };
      } else if (catStr === 'Railway' || catStr === 'Railways') {
        filter.category = { $in: ['Railway', 'Railways'] };
      } else if (catStr === 'Banking' || catStr === 'Banking & Finance') {
        filter.category = { $in: ['Banking'] };
      } else if (catStr === 'Engineering' || catStr === 'Engineering Entrance') {
        filter.category = { $in: ['Engineering'] };
      } else if (catStr === 'Medical' || catStr === 'Medical Entrance') {
        filter.category = { $in: ['Medical'] };
      } else if (catStr === 'Management' || catStr === 'Management Entrance') {
        filter.category = { $in: ['Management'] };
      } else if (catStr === 'Defence' || catStr === 'Defence & Military') {
        filter.category = { $in: ['Defence'] };
      } else {
        filter.category = { $regex: new RegExp(`^${catStr}$`, 'i') };
      }
    }

    if (mode && mode !== 'All') {
      filter.mode = { $regex: new RegExp(String(mode).trim(), 'i') };
    }

    if (search && String(search).trim()) {
      const term = String(search).trim();
      const regex = new RegExp(term, 'i');
      filter.$or = [
        { name: regex },
        { slug: regex },
        { conductingBody: regex },
        { category: regex },
        { subCategory: regex },
        { overview: regex },
        { subjects: { $in: [regex] } }
      ];
    }

    let sortOption: Record<string, 1 | -1> = {
      createdAt: -1
    };

    if (sort === 'upcoming') {
      sortOption = { examDate: 1 };
    } else if (sort === 'oldest') {
      sortOption = { createdAt: 1 };
    } else if (sort === 'name') {
      sortOption = { name: 1 };
    }

    let totalExams = await Exam.countDocuments(filter);

    let exams: any[] = await Exam.find(filter)
      .sort(sortOption)
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize)
      .lean();

    // If database has no matches, fall back to examsCatalog
    if (totalExams === 0 && exams.length === 0) {
      let filtered = examsCatalog.filter(e => e.isActive !== false);

      if (category && category !== 'All' && category !== 'All Categories') {
        const catLower = String(category).toLowerCase();
        filtered = filtered.filter(e => e.category.toLowerCase().includes(catLower));
      }

      if (mode && mode !== 'All') {
        const modeLower = String(mode).toLowerCase();
        filtered = filtered.filter(e => e.mode.toLowerCase().includes(modeLower));
      }

      if (search && String(search).trim()) {
        const q = String(search).toLowerCase();
        filtered = filtered.filter(e =>
          e.name.toLowerCase().includes(q) ||
          e.slug.toLowerCase().includes(q) ||
          (e.conductingBody && e.conductingBody.toLowerCase().includes(q))
        );
      }

      totalExams = filtered.length;
      const startIndex = (currentPage - 1) * pageSize;
      exams = filtered.slice(startIndex, startIndex + pageSize).map((e: any) => ({
        ...e,
        _id: e.slug
      }));
    }

    res.status(200).json({
      success: true,
      message: 'Exams fetched successfully',
      pagination: {
        currentPage,
        pageSize,
        totalExams,
        totalPages: Math.ceil(totalExams / pageSize),
        hasNextPage: currentPage * pageSize < totalExams,
        hasPreviousPage: currentPage > 1
      },
      data: exams
    });

  } catch (error) {
    console.warn('MongoDB query notice (using local exams catalog):', error);

    // Resilient local fallback using examsCatalog
    const {
      search,
      category,
      mode,
      page = '1',
      limit = '12'
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(500, Math.max(1, Number(limit) || 12));

    let filtered = examsCatalog.filter(e => e.isActive !== false);

    if (category && category !== 'All' && category !== 'All Categories') {
      const catLower = String(category).toLowerCase();
      filtered = filtered.filter(e => e.category.toLowerCase().includes(catLower));
    }

    if (mode && mode !== 'All') {
      const modeLower = String(mode).toLowerCase();
      filtered = filtered.filter(e => e.mode.toLowerCase().includes(modeLower));
    }

    if (search && String(search).trim()) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter(e =>
        e.name.toLowerCase().includes(q) ||
        e.slug.toLowerCase().includes(q) ||
        (e.conductingBody && e.conductingBody.toLowerCase().includes(q))
      );
    }

    const totalExams = filtered.length;
    const startIndex = (currentPage - 1) * pageSize;
    const paginated = filtered.slice(startIndex, startIndex + pageSize);

    res.status(200).json({
      success: true,
      message: 'Exams fetched successfully (resilient catalog)',
      pagination: {
        currentPage,
        pageSize,
        totalExams,
        totalPages: Math.ceil(totalExams / pageSize),
        hasNextPage: currentPage * pageSize < totalExams,
        hasPreviousPage: currentPage > 1
      },
      data: paginated
    });
  }
};

// GET SINGLE EXAM BY SLUG OR ID
export const getExamBySlug = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const param = String(req.params.slug || '').trim();
    let exam = null;

    // 1. Try finding by slug
    exam = await Exam.findOne({
      slug: param.toLowerCase(),
      isActive: true
    }).lean();

    // 2. If not found and param looks like ObjectId, try by _id
    if (!exam && param.match(/^[0-9a-fA-F]{24}$/)) {
      exam = await Exam.findOne({
        _id: param,
        isActive: true
      }).lean();
    }

    // 3. If still not found, try finding by name case-insensitively
    if (!exam) {
      exam = await Exam.findOne({
        name: { $regex: new RegExp(`^${param}$`, 'i') },
        isActive: true
      }).lean();
    }

    if (!exam) {
      exam = examsCatalog.find(e =>
        e.slug.toLowerCase() === param.toLowerCase() ||
        e.name.toLowerCase() === param.toLowerCase()
      ) || null;
    }

    if (!exam) {
      res.status(404).json({
        success: false,
        message: 'Examination not found.'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Exam details fetched successfully',
      data: exam
    });

  } catch (error) {
    console.warn('MongoDB Exam details query notice (using catalog fallback):', error);
    const param = String(req.params.slug || '').trim();
    const fallbackExam = examsCatalog.find(e =>
      e.slug.toLowerCase() === param.toLowerCase() ||
      e.name.toLowerCase() === param.toLowerCase()
    );

    if (fallbackExam) {
      res.status(200).json({
        success: true,
        message: 'Exam details fetched successfully (catalog)',
        data: fallbackExam
      });
      return;
    }

    res.status(404).json({
      success: false,
      message: 'Examination not found.'
    });
  }
};

// CREATE NEW EXAM - ADMIN ONLY
export const createExam = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Only administrators can create examinations.'
      });
      return;
    }

    const {
      name,
      category,
      conductingBody,
      overview,
      eligibility,
      pattern
    } = req.body;

    if (
      !name ||
      !category ||
      !conductingBody ||
      !overview ||
      !eligibility ||
      !pattern
    ) {
      res.status(400).json({
        success: false,
        message: 'Please provide all required exam details.'
      });
      return;
    }

    const slug = String(name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const existingExam = await Exam.findOne({ slug });

    if (existingExam) {
      res.status(409).json({
        success: false,
        message: 'This examination already exists.'
      });
      return;
    }

    const exam = await Exam.create({
      ...req.body,
      name: String(name).trim(),
      slug
    });

    res.status(201).json({
      success: true,
      message: 'Examination created successfully!',
      data: exam
    });

  } catch (error) {
    console.error('Create Exam Error:', error);

    res.status(500).json({
      success: false,
      message: 'Unable to create examination.'
    });
  }
};
