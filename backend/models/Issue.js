import mongoose from 'mongoose';

export const priorities = ['Low', 'Medium', 'High', 'Critical'];
export const statuses = ['Open', 'In Progress', 'Resolved', 'Closed'];

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000
    },
    priority: {
      type: String,
      enum: priorities,
      default: 'Medium'
    },
    status: {
      type: String,
      enum: statuses,
      default: 'Open'
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

issueSchema.index({ createdAt: -1 });
issueSchema.index({ status: 1, priority: 1 });
issueSchema.index({ assignedTo: 1 });

export default mongoose.model('Issue', issueSchema);
