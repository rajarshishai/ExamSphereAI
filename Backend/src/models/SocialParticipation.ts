import mongoose, { Schema, Document } from 'mongoose';
import { SocialPillar } from './SocialDrive';

export interface ISocialParticipation extends Document {
  userId?: mongoose.Types.ObjectId;
  clientKey?: string;
  studentName: string;
  studentEmail?: string;
  city: string;
  driveSlug: string;
  driveTitle: string;
  pillar: SocialPillar;
  role: string;
  weeklyHours: number;
  status: 'joined' | 'pledged' | 'completed';
  certificateId: string;
  joinedAt: Date;
}

const SocialParticipationSchema = new Schema<ISocialParticipation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    clientKey: { type: String, index: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, trim: true },
    city: { type: String, default: 'Local Community', trim: true },
    driveSlug: { type: String, required: true, index: true },
    driveTitle: { type: String, required: true },
    pillar: {
      type: String,
      enum: ['education', 'wellness', 'environment'],
      required: true
    },
    role: { type: String, default: 'Field Volunteer' },
    weeklyHours: { type: Number, default: 2, min: 1, max: 40 },
    status: {
      type: String,
      enum: ['joined', 'pledged', 'completed'],
      default: 'joined'
    },
    certificateId: { type: String, required: true },
    joinedAt: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true }
);

SocialParticipationSchema.index({ userId: 1, driveSlug: 1 });

export default mongoose.model<ISocialParticipation>('SocialParticipation', SocialParticipationSchema);
