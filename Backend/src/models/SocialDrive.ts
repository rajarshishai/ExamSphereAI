import mongoose, { Schema, Document } from 'mongoose';

export type SocialPillar = 'education' | 'wellness' | 'environment';
export type DriveStatus = 'approved' | 'pending' | 'rejected';

export interface ISocialDrive extends Document {
  slug: string;
  pillar: SocialPillar;
  pillarLabel: string;
  badge: string;
  title: string;
  tagline: string;
  description: string;
  impactMetric: string;
  commitment: string;
  format: string;
  city: string;
  imageUrl: string;
  imageAlt: string;
  volunteersCount: number;
  skillsGained: string[];
  actionSteps: string[];
  partnerSuggestion: string;
  status: DriveStatus;
  proposedBy?: {
    userId?: mongoose.Types.ObjectId;
    name: string;
    email?: string;
    city?: string;
  };
  isCurated: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SocialDriveSchema = new Schema<ISocialDrive>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    pillar: {
      type: String,
      enum: ['education', 'wellness', 'environment'],
      required: true,
      index: true
    },
    pillarLabel: { type: String, required: true },
    badge: { type: String, default: 'Community Drive' },
    title: { type: String, required: true, trim: true },
    tagline: { type: String, default: '' },
    description: { type: String, required: true },
    impactMetric: { type: String, default: 'New Community Initiative' },
    commitment: { type: String, default: '2 hrs / weekend' },
    format: { type: String, default: 'In-Person / Hybrid' },
    city: { type: String, default: 'Pan-India' },
    imageUrl: { type: String, default: '' },
    imageAlt: { type: String, default: 'Student social impact drive' },
    volunteersCount: { type: Number, default: 1 },
    skillsGained: { type: [String], default: [] },
    actionSteps: { type: [String], default: [] },
    partnerSuggestion: { type: String, default: 'Local NGOs, Schools & College NSS Units' },
    status: {
      type: String,
      enum: ['approved', 'pending', 'rejected'],
      default: 'approved',
      index: true
    },
    proposedBy: {
      userId: { type: Schema.Types.ObjectId, ref: 'User' },
      name: String,
      email: String,
      city: String
    },
    isCurated: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export default mongoose.model<ISocialDrive>('SocialDrive', SocialDriveSchema);
