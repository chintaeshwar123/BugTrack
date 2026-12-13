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

issueSchema.pre('save', function (next) {
  // reportedBy is immutable. Capture the original the first time the
  // document is loaded (or created) so later saves can restore it.
  if (this.isNew) {
    this.$__code0OriginalReportedBy = this.reportedBy;
  } else if (this.$__code0OriginalReportedBy == null && this.reportedBy) {
    // First save after loading from the database: this.reportedBy is the
    // value currently in memory; if it was just modified, $__original
    // holds what was loaded.
    this.$__code0OriginalReportedBy =
      this.$__original?.reportedBy ?? this.reportedBy;
  }

  if (
    !this.isNew &&
    this.$__code0OriginalReportedBy != null &&
    !this.reportedBy?.equals?.(this.$__code0OriginalReportedBy)
  ) {
    this.reportedBy = this.$__code0OriginalReportedBy;
  }

  next();
});

issueSchema.index({ createdAt: -1 });
issueSchema.index({ status: 1, priority: 1 });
issueSchema.index({ assignedTo: 1 });

export default mongoose.model('Issue', issueSchema);
