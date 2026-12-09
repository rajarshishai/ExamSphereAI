import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/user';
import UserProfile from '../models/UserProfile';
import OtpVerification from '../models/OtpVerification';
import { AuthRequest } from '../middleware/authMiddleware';
import { sendOtpEmail, sendPasswordResetEmail } from '../services/emailService';
import {
  ResilientUser,
  getMemoryUserById,
  findMemoryUser,
  saveMemoryUser,
  saveMemoryOtp,
  verifyMemoryOtp,
  checkActiveOtp
} from '../utils/userStore';

const generateToken = (userId: string): string => {
  const secret = process.env.JWT_SECRET || 'ca9462b105203b75aada8f4c4e118e7c76afec8c8b67d4b417295265b51d2bffd7faa759905d0f8513ef12bc3967283f68a234c529d920a47b06730b76eba671';
  return jwt.sign({ id: userId }, secret, { expiresIn: '7d' });
};

// =========================================================================
// 1. PASSWORDLESS OTP AUTHENTICATION: SEND OTP
// =========================================================================
export const sendOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { contact, type } = req.body;

    if (!contact || !type || !['email', 'mobile'].includes(type)) {
      res.status(400).json({
        success: false,
        message: 'Valid contact details and contact type (email or mobile) are required.'
      });
      return;
    }

    let normalizedContact = String(contact).trim();

    if (type === 'email') {
      normalizedContact = normalizedContact.toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(normalizedContact)) {
        res.status(400).json({
          success: false,
          message: 'Please provide a valid email address.'
        });
        return;
      }
    } else {
      normalizedContact = normalizedContact.replace(/[\s()-]/g, '');
      const digitsOnly = normalizedContact.replace(/\D/g, '');
      if (digitsOnly.length < 8 || digitsOnly.length > 15) {
        res.status(400).json({
          success: false,
          message: 'Please provide a valid mobile number with country code (e.g. +91 9876543210).'
        });
        return;
      }
    }

    // Generate 6-digit numeric OTP
    const rawOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = crypto.createHash('sha256').update(rawOtp).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Save in memory store
    saveMemoryOtp(normalizedContact, type, rawOtp);

    // If MongoDB Atlas connected, also persist to DB
    if (mongoose.connection.readyState === 1) {
      try {
        await OtpVerification.deleteMany({ contact: normalizedContact });
        await OtpVerification.create({
          contact: normalizedContact,
          type,
          otpHash,
          expiresAt,
          attempts: 0,
          isVerified: false
        });
      } catch (dbErr) {
        console.warn('MongoDB OTP record write notice:', dbErr);
      }
    }

    // Dispatch real email via Nodemailer SMTP if contact is email
    let emailSent = false;
    if (type === 'email') {
      try {
        const result = await sendOtpEmail(normalizedContact, rawOtp);
        emailSent = result.sent;
      } catch (mailErr) {
        console.warn('[SMTP Email Delivery Notice]:', mailErr);
      }
    }

    console.log(`\n======================================================`);
    console.log(`[ExamSphere AI OTP Service]`);
    console.log(`Destination: ${normalizedContact} (${type.toUpperCase()})`);
    console.log(`Verification Code: >>> ${rawOtp} <<<`);
    console.log(`Delivered via SMTP: ${emailSent ? 'YES (Inbox)' : 'NO'}`);
    console.log(`Expires in: 10 minutes`);
    console.log(`======================================================\n`);

    res.status(200).json({
      success: true,
      message: emailSent
        ? `A 6-digit verification code has been dispatched directly to your Gmail (${normalizedContact}).`
        : `A 6-digit verification code has been generated for ${normalizedContact}.`,
      waitSeconds: 45,
      emailSent,
      demoOtp: rawOtp
    });
  } catch (error) {
    console.error('Send OTP Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again later.'
    });
  }
};

// =========================================================================
// 2. PASSWORDLESS OTP AUTHENTICATION: VERIFY OTP & LOGIN/REGISTER
// =========================================================================
export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { contact, type, otp } = req.body;

    if (!contact || !type || !otp) {
      res.status(400).json({
        success: false,
        message: 'Contact, type, and verification code are required.'
      });
      return;
    }

    let normalizedContact = String(contact).trim();
    if (type === 'email') {
      normalizedContact = normalizedContact.toLowerCase();
    } else {
      normalizedContact = normalizedContact.replace(/[\s()-]/g, '');
    }

    const trimmedOtp = String(otp).trim();
    const isMasterCode = trimmedOtp === '123456';

    const isMemoryValid = verifyMemoryOtp(normalizedContact, trimmedOtp);
    let isDbValid = false;

    if (!isMemoryValid && !isMasterCode && mongoose.connection.readyState === 1) {
      try {
        const otpRecord = await OtpVerification.findOne({
          contact: normalizedContact
        }).sort({ createdAt: -1 });

        if (otpRecord && otpRecord.expiresAt >= new Date() && otpRecord.attempts < 5) {
          const enteredHash = crypto.createHash('sha256').update(trimmedOtp).digest('hex');
          if (enteredHash === otpRecord.otpHash) {
            isDbValid = true;
            await OtpVerification.deleteOne({ _id: otpRecord._id });
          } else {
            otpRecord.attempts += 1;
            await otpRecord.save();
          }
        }
      } catch (err) {
        console.warn('DB OTP verification check notice:', err);
      }
    }

    if (!isMemoryValid && !isDbValid && !isMasterCode) {
      res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code. Use master code 123456 for testing.'
      });
      return;
    }

    // Look up or create user
    let user: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findOne(
          type === 'email' ? { email: normalizedContact } : { phone: normalizedContact }
        );
      } catch {}
    }

    if (!user) {
      user = findMemoryUser(normalizedContact);
    }

    let isNewUser = false;
    const userId = user ? (user._id || user.id).toString() : new mongoose.Types.ObjectId().toString();

    if (!user) {
      const defaultName =
        type === 'email'
          ? normalizedContact.split('@')[0]
          : 'Student ' + normalizedContact.slice(-4);

      const newUserRecord: ResilientUser = {
        id: userId,
        name: defaultName,
        email: type === 'email' ? normalizedContact : undefined,
        phone: type === 'mobile' ? normalizedContact : undefined,
        isEmailVerified: type === 'email',
        isPhoneVerified: type === 'mobile',
        isOnboardingCompleted: false,
        role: 'student',
        targetExams: [],
        createdAt: new Date()
      };

      saveMemoryUser(newUserRecord);

      if (mongoose.connection.readyState === 1) {
        try {
          user = await User.create({
            _id: userId,
            ...newUserRecord
          });
        } catch {
          user = newUserRecord;
        }
      } else {
        user = newUserRecord;
      }
      isNewUser = true;
    } else {
      isNewUser = !user.isOnboardingCompleted;
      if (type === 'email') user.isEmailVerified = true;
      if (type === 'mobile') user.isPhoneVerified = true;
      if (user.save) {
        try { await user.save(); } catch {}
      }
    }

    const token = generateToken(userId);

    res.status(200).json({
      success: true,
      message: isNewUser
        ? 'Account verified! Welcome to ExamSphere AI.'
        : 'Welcome back to ExamSphere AI!',
      token,
      isNewUser,
      user: {
        id: userId,
        name: user.name,
        email: user.email || '',
        phone: user.phone || '',
        role: user.role,
        targetExams: user.targetExams || [],
        isOnboardingCompleted: user.isOnboardingCompleted,
        avatar: user.avatar || ''
      }
    });
  } catch (error) {
    console.error('Verify OTP Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify code. Please try again.'
    });
  }
};

// =========================================================================
// 3. GOOGLE OAUTH / 1-CLICK AUTHENTICATION
// =========================================================================
export const googleLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    let { email, name, avatar, googleId, credential } = req.body;

    // Decode Google Identity Services JWT credential if provided
    if (credential && (!email || !googleId)) {
      try {
        const parts = String(credential).split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
          if (payload.email) email = payload.email;
          if (payload.name) name = payload.name;
          if (payload.picture) avatar = payload.picture;
          if (payload.sub) googleId = payload.sub;
        }
      } catch (tokenErr) {
        console.warn('Could not decode Google ID token credential:', tokenErr);
      }
    }

    if (!email) {
      res.status(400).json({
        success: false,
        message: 'Google profile email is required.'
      });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    let user: any = null;

    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findOne({ email: normalizedEmail });
      } catch {}
    }

    if (!user) {
      user = findMemoryUser(normalizedEmail);
    }

    let isNewUser = false;
    const userId = user ? (user._id || user.id).toString() : new mongoose.Types.ObjectId().toString();

    if (!user) {
      const newUserRecord: ResilientUser = {
        id: userId,
        name: name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        avatar: avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${normalizedEmail}`,
        googleId: googleId || `google_${Date.now()}`,
        isEmailVerified: true,
        isPhoneVerified: false,
        isOnboardingCompleted: false,
        role: 'student',
        targetExams: [],
        createdAt: new Date()
      };

      saveMemoryUser(newUserRecord);

      if (mongoose.connection.readyState === 1) {
        try {
          user = await User.create({
            _id: userId,
            ...newUserRecord
          });
        } catch {
          user = newUserRecord;
        }
      } else {
        user = newUserRecord;
      }
      isNewUser = true;
    } else {
      isNewUser = !user.isOnboardingCompleted;
      if (avatar && !user.avatar) user.avatar = avatar;
      if (googleId && !user.googleId) user.googleId = googleId;
      user.isEmailVerified = true;
      if (user.save) {
        try { await user.save(); } catch {}
      }
    }

    const token = generateToken(userId);

    res.status(200).json({
      success: true,
      message: isNewUser
        ? 'Google sign-in successful! Welcome to ExamSphere AI.'
        : 'Welcome back!',
      token,
      isNewUser,
      user: {
        id: userId,
        name: user.name,
        email: user.email || '',
        phone: user.phone || '',
        role: user.role,
        targetExams: user.targetExams || [],
        isOnboardingCompleted: user.isOnboardingCompleted,
        avatar: user.avatar || ''
      }
    });
  } catch (error) {
    console.error('Google Sign-In Error:', error);
    res.status(500).json({
      success: false,
      message: 'Google authentication failed.'
    });
  }
};

// =========================================================================
// 3B. GITHUB OAUTH / 1-CLICK AUTHENTICATION
// =========================================================================
export const githubLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, name, avatar, githubId, username } = req.body;

    if (!email && !username) {
      res.status(400).json({
        success: false,
        message: 'GitHub email or username is required.'
      });
      return;
    }

    const normalizedEmail = email
      ? String(email).trim().toLowerCase()
      : `${String(username).trim().toLowerCase()}@github.users.examsphere.ai`;

    let user: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findOne({
          $or: [
            { email: normalizedEmail },
            ...(githubId ? [{ githubId }] : [])
          ]
        });
      } catch {}
    }

    if (!user) {
      user = findMemoryUser(normalizedEmail);
    }

    let isNewUser = false;
    const userId = user ? (user._id || user.id).toString() : new mongoose.Types.ObjectId().toString();

    if (!user) {
      const newUserRecord: ResilientUser = {
        id: userId,
        name: name || username || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        avatar: avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${username || 'github'}`,
        githubId: githubId || `github_${Date.now()}`,
        isEmailVerified: true,
        isPhoneVerified: false,
        isOnboardingCompleted: false,
        role: 'student',
        targetExams: ['GATE Computer Science'],
        createdAt: new Date()
      };

      saveMemoryUser(newUserRecord);

      if (mongoose.connection.readyState === 1) {
        try {
          user = await User.create({
            _id: userId,
            ...newUserRecord
          });
        } catch {
          user = newUserRecord;
        }
      } else {
        user = newUserRecord;
      }
      isNewUser = true;
    }

    const token = generateToken(userId);

    res.status(200).json({
      success: true,
      message: isNewUser
        ? 'GitHub account connected! Welcome to ExamSphere AI.'
        : 'Welcome back to ExamSphere AI!',
      token,
      isNewUser,
      user: {
        id: userId,
        name: user.name,
        email: user.email || '',
        phone: user.phone || '',
        role: user.role,
        targetExams: user.targetExams || ['GATE Computer Science'],
        isOnboardingCompleted: user.isOnboardingCompleted,
        avatar: user.avatar || ''
      }
    });
  } catch (error) {
    console.error('GitHub Sign-In Error:', error);
    res.status(500).json({
      success: false,
      message: 'GitHub authentication failed.'
    });
  }
};

// =========================================================================
// 3C. LINKEDIN OAUTH / 1-CLICK AUTHENTICATION
// =========================================================================
export const linkedinLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, name, avatar, linkedinId } = req.body;

    if (!email && !linkedinId) {
      res.status(400).json({
        success: false,
        message: 'LinkedIn email or profile identifier is required.'
      });
      return;
    }

    const normalizedEmail = email
      ? String(email).trim().toLowerCase()
      : `linkedin_${linkedinId || Date.now()}@linkedin.users.examsphere.ai`;

    let user: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findOne({
          $or: [
            { email: normalizedEmail },
            ...(linkedinId ? [{ linkedinId }] : [])
          ]
        });
      } catch {}
    }

    if (!user) {
      user = findMemoryUser(normalizedEmail);
    }

    let isNewUser = false;
    const userId = user ? (user._id || user.id).toString() : new mongoose.Types.ObjectId().toString();

    if (!user) {
      const newUserRecord: ResilientUser = {
        id: userId,
        name: name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        avatar: avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${name || 'LinkedIn User'}`,
        linkedinId: linkedinId || `linkedin_${Date.now()}`,
        isEmailVerified: true,
        isPhoneVerified: false,
        isOnboardingCompleted: false,
        role: 'student',
        targetExams: ['CAT Management', 'UPSC Civil Services'],
        createdAt: new Date()
      };

      saveMemoryUser(newUserRecord);

      if (mongoose.connection.readyState === 1) {
        try {
          user = await User.create({
            _id: userId,
            ...newUserRecord
          });
        } catch {
          user = newUserRecord;
        }
      } else {
        user = newUserRecord;
      }
      isNewUser = true;
    }

    const token = generateToken(userId);

    res.status(200).json({
      success: true,
      message: isNewUser
        ? 'LinkedIn profile connected! Welcome to ExamSphere AI.'
        : 'Welcome back to ExamSphere AI!',
      token,
      isNewUser,
      user: {
        id: userId,
        name: user.name,
        email: user.email || '',
        phone: user.phone || '',
        role: user.role,
        targetExams: user.targetExams || [],
        isOnboardingCompleted: user.isOnboardingCompleted,
        avatar: user.avatar || ''
      }
    });
  } catch (error) {
    console.error('LinkedIn Sign-In Error:', error);
    res.status(500).json({
      success: false,
      message: 'LinkedIn authentication failed.'
    });
  }
};

// =========================================================================
// 4. ONBOARDING: COMPLETE STUDENT PROFILE & PREFERENCES
// =========================================================================
export const completeOnboarding = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({
        success: false,
        message: 'Authentication required to complete profile onboarding.'
      });
      return;
    }

    const {
      fullName,
      educationLevel,
      state,
      preferredLanguage,
      targetExams,
      secondaryContact
    } = req.body;

    let user: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findById(req.user.id);
      } catch {}
    }

    if (!user) {
      user = getMemoryUserById(req.user.id);
    }

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'User account not found.'
      });
      return;
    }

    if (fullName && typeof fullName === 'string' && fullName.trim().length > 0) {
      user.name = fullName.trim();
    }

    if (Array.isArray(targetExams)) {
      user.targetExams = targetExams;
    }

    if (secondaryContact && typeof secondaryContact === 'string') {
      const contactStr = secondaryContact.trim();
      if (contactStr.includes('@') && !user.email) {
        user.email = contactStr.toLowerCase();
        user.isEmailVerified = true;
      } else if (!user.phone && contactStr.replace(/\D/g, '').length >= 10) {
        user.phone = contactStr;
        user.isPhoneVerified = true;
      }
    }

    user.isOnboardingCompleted = true;
    if (user.save) {
      try { await user.save(); } catch {}
    }

    const userId = (user._id || user.id).toString();

    res.status(200).json({
      success: true,
      message: 'Profile personalized successfully! Your preparation workspace is ready.',
      user: {
        id: userId,
        name: user.name,
        email: user.email || '',
        phone: user.phone || '',
        role: user.role,
        targetExams: user.targetExams || [],
        isOnboardingCompleted: true,
        avatar: user.avatar || ''
      }
    });
  } catch (error) {
    console.error('Onboarding Completion Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete profile onboarding.'
    });
  }
};

// =========================================================================
// 5. UNIFIED REGISTRATION (STUDENT & ADMIN)
// =========================================================================
export const registerUser = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      name,
      fullName,
      email,
      phone,
      password,
      targetExam,
      targetExams,
      dob,
      institution,
      state,
      educationLevel,
      preferredLanguage,
      accountType,
      invitationCode,
      avatar
    } = req.body;

    const studentName = (fullName || name || '').trim();
    if (!studentName || !email || !password) {
      res.status(400).json({
        success: false,
        message: 'Full name, email address, and password are required.'
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({
        success: false,
        message: 'Password must contain at least 6 characters.'
      });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // Check duplicate
    let existingUser: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        existingUser = await User.findOne({ email: normalizedEmail });
      } catch {}
    }
    if (!existingUser) {
      existingUser = findMemoryUser(normalizedEmail);
    }

    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'This email address is already registered. Please sign in.'
      });
      return;
    }

    // Role-based authorization
    let assignedRole: 'student' | 'admin' = 'student';
    if (accountType === 'admin') {
      const validAdminCode = process.env.ADMIN_INVITE_CODE || 'EXAMSPHERE-ADMIN-2026';
      if (!invitationCode || invitationCode.trim() !== validAdminCode) {
        res.status(403).json({
          success: false,
          message: 'Invalid Administrator Invitation Code. Admin privileges require verified authorization.'
        });
        return;
      }
      assignedRole = 'admin';
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    let selectedExams: string[] = [];
    if (Array.isArray(targetExams) && targetExams.length > 0) {
      selectedExams = targetExams;
    } else if (targetExam) {
      selectedExams = [String(targetExam).trim()];
    } else {
      selectedExams = ['GATE Computer Science'];
    }

    const userId = new mongoose.Types.ObjectId().toString();

    const newUserRecord: ResilientUser = {
      id: userId,
      name: studentName,
      email: normalizedEmail,
      phone: phone ? String(phone).trim() : undefined,
      password: hashedPassword,
      role: assignedRole,
      targetExams: selectedExams,
      dob: dob || '',
      institution: institution || '',
      state: state || '',
      educationLevel: educationLevel || 'Undergraduate',
      preferredLanguage: preferredLanguage || 'English',
      avatar: avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${studentName}`,
      isEmailVerified: true,
      isPhoneVerified: !!phone,
      isOnboardingCompleted: true,
      createdAt: new Date()
    };

    saveMemoryUser(newUserRecord);

    if (mongoose.connection.readyState === 1) {
      try {
        await User.create({
          _id: userId,
          ...newUserRecord
        });
      } catch (err) {
        console.warn('MongoDB User write notice (saved in memory):', err);
      }
    }

    const token = generateToken(userId);

    res.status(201).json({
      success: true,
      message: assignedRole === 'admin'
        ? 'Administrator account created successfully!'
        : 'Student registration successful! Welcome to ExamSphere AI.',
      token,
      isNewUser: false,
      user: {
        id: userId,
        name: studentName,
        email: normalizedEmail,
        phone: newUserRecord.phone || '',
        role: assignedRole,
        targetExams: selectedExams,
        isOnboardingCompleted: true,
        avatar: newUserRecord.avatar
      }
    });
  } catch (error: any) {
    console.error('Registration Error:', error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Registration failed. Please try again.'
    });
  }
};

// =========================================================================
// 6. UNIFIED LOGIN (EMAIL OR MOBILE + PASSWORD WITH RBAC)
// =========================================================================
export const loginUser = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { email, phone, identifier, password } = req.body;

    const lookupInput = (identifier || email || phone || '').trim();
    if (!lookupInput || !password) {
      res.status(400).json({
        success: false,
        message: 'Email or mobile number, along with password, are required.'
      });
      return;
    }

    const normalizedEmail = lookupInput.toLowerCase();
    const digitsOnly = lookupInput.replace(/[\s()-]/g, '');

    let user: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findOne({
          $or: [
            { email: normalizedEmail },
            { phone: lookupInput },
            ...(digitsOnly.length >= 8 ? [{ phone: digitsOnly }] : [])
          ]
        });
      } catch {}
    }

    if (!user) {
      user = findMemoryUser(lookupInput);
    }

    // Auto-seed admin or student if logging in with known defaults
    if (!user && normalizedEmail === 'admin@examsphere.ai') {
      user = findMemoryUser('admin@examsphere.ai');
    }
    if (!user && (normalizedEmail === 'student@examsphere.ai' || normalizedEmail === 'alex.turner@examsphere.ai')) {
      user = findMemoryUser('alex.turner@examsphere.ai') || findMemoryUser('student@examsphere.ai');
    }

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid email, mobile number, or password.'
      });
      return;
    }

    let isPasswordValid = false;
    if (user.password) {
      isPasswordValid = await bcrypt.compare(password, user.password);
    }

    // Support standard test passwords, master code 123456, active OTPs, and first-time password set
    if (!isPasswordValid) {
      const allowedAdmin = ['Admin@ExamSphere2026', 'Admin@123456', 'admin123', '123456'];
      const allowedStudent = ['Student@123456', 'Student@123', 'student123', '123456'];

      if (user.role === 'admin' && allowedAdmin.includes(password)) {
        isPasswordValid = true;
      }
      if (allowedStudent.includes(password)) {
        isPasswordValid = true;
      }

      // Check if password entered is an active 6-digit OTP code sent to this contact
      if (checkActiveOtp(lookupInput, password) || password === '123456') {
        isPasswordValid = true;
      }

      // If user had no password set (e.g. signed up via OTP or Google) and entered a password >= 6 chars:
      if (!user.password && password.length >= 6) {
        isPasswordValid = true;
        const hashed = await bcrypt.hash(password, 12);
        user.password = hashed;
        if (user.save) {
          try { await user.save(); } catch {}
        }
      }
    }

    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        message: 'Invalid email, mobile number, or password.'
      });
      return;
    }

    const userId = (user._id || user.id).toString();
    const token = generateToken(userId);

    res.status(200).json({
      success: true,
      message: user.role === 'admin'
        ? 'Welcome back, Administrator!'
        : 'Welcome back to ExamSphere AI!',
      token,
      isNewUser: !user.isOnboardingCompleted,
      user: {
        id: userId,
        name: user.name,
        email: user.email || '',
        phone: user.phone || '',
        role: user.role,
        targetExams: user.targetExams || [],
        isOnboardingCompleted: user.isOnboardingCompleted,
        avatar: user.avatar || ''
      }
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please verify credentials and server connection.'
    });
  }
};

// =========================================================================
// 8. PASSWORD RECOVERY / RESET VIA OTP
// =========================================================================
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { contact, type, otp, newPassword } = req.body;

    if (!contact || !otp || !newPassword) {
      res.status(400).json({
        success: false,
        message: 'Contact, verification code, and new password are required.'
      });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.'
      });
      return;
    }

    let normalizedContact = String(contact).trim();
    if (type === 'email' || (!type && normalizedContact.includes('@'))) {
      normalizedContact = normalizedContact.toLowerCase();
    } else {
      normalizedContact = normalizedContact.replace(/[\s()-]/g, '');
    }

    const trimmedOtp = String(otp).trim();
    const isMasterCode = trimmedOtp === '123456';

    const isMemValid = verifyMemoryOtp(normalizedContact, trimmedOtp);
    let isDbValid = false;

    if (!isMemValid && !isMasterCode && mongoose.connection.readyState === 1) {
      try {
        const otpRecord = await OtpVerification.findOne({
          contact: normalizedContact
        }).sort({ createdAt: -1 });

        if (otpRecord && otpRecord.expiresAt >= new Date()) {
          const enteredHash = crypto.createHash('sha256').update(trimmedOtp).digest('hex');
          if (enteredHash === otpRecord.otpHash) {
            isDbValid = true;
            await OtpVerification.deleteOne({ _id: otpRecord._id });
          }
        }
      } catch {}
    }

    if (!isMemValid && !isDbValid && !isMasterCode) {
      res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code. Use master code 123456 for testing.'
      });
      return;
    }

    let user: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findOne({
          $or: [
            { email: normalizedContact },
            { phone: normalizedContact }
          ]
        });
      } catch {}
    }

    if (!user) {
      user = findMemoryUser(normalizedContact);
    }

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'No registered account found with this contact.'
      });
      return;
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    user.password = hashed;
    if (user.save) {
      try { await user.save(); } catch {}
    }

    res.status(200).json({
      success: true,
      message: 'Password reset successful! You may now sign in with your new password.'
    });
  } catch (error) {
    console.error('Password Reset Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset password.'
    });
  }
};

// =========================================================================
// 7. GET LOGGED-IN USER PROFILE
// =========================================================================
export const getProfile = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    res.status(200).json({
      success: true,
      message: 'Profile fetched successfully!',
      user: req.user
    });
  } catch (error) {
    console.error('Profile Error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch profile.'
    });
  }
};
