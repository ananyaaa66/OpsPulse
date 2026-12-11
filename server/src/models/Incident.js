const mongoose = require('mongoose');

const INCIDENT_SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];

const ALLOWED_INCIDENT_TRANSITIONS = Object.freeze({
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['open', 'mitigated', 'resolved'],
  mitigated: ['investigating', 'resolved'],
  resolved: ['investigating'],
});

const incidentUpdateSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: [true, 'Update message is required'],
      trim: true,
      minlength: [1, 'Update message cannot be empty'],
      maxlength: [1000, 'Update message cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: [...INCIDENT_STATUSES, null],
        message: 'Status must be open, investigating, mitigated, resolved, or null',
      },
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Update author is required'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    timestamps: false,
  }
);

const incidentSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner user ID is required'],
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Service ID is required'],
    },
    deploymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Incident title must be at least 3 characters'],
      maxlength: [160, 'Incident title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [3, 'Incident description must be at least 3 characters'],
      maxlength: [2000, 'Incident description cannot exceed 2000 characters'],
    },
    severity: {
      type: String,
      enum: {
        values: INCIDENT_SEVERITIES,
        message: 'Severity must be SEV1, SEV2, SEV3, or SEV4',
      },
      required: [true, 'Severity is required'],
    },
    status: {
      type: String,
      enum: {
        values: INCIDENT_STATUSES,
        message: 'Status must be open, investigating, mitigated, or resolved',
      },
      default: 'open',
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    updates: {
      type: [incidentUpdateSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.ownerId = ret.ownerId.toString();
        if (ret.serviceId && typeof ret.serviceId === 'object' && ret.serviceId._id) {
          ret.serviceId = ret.serviceId._id.toString();
        } else if (ret.serviceId) {
          ret.serviceId = ret.serviceId.toString();
        }
        if (ret.deploymentId) {
          ret.deploymentId = ret.deploymentId.toString();
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

incidentSchema.index({ ownerId: 1, createdAt: -1 });
incidentSchema.index({ ownerId: 1, status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ ownerId: 1, serviceId: 1, createdAt: -1 });

const Incident = mongoose.model('Incident', incidentSchema);

module.exports = {
  Incident,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  ALLOWED_INCIDENT_TRANSITIONS,
};
