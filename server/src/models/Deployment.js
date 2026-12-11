const mongoose = require('mongoose');
const { SERVICE_ENVIRONMENTS } = require('./Service');

const DEPLOYMENT_ENVIRONMENTS = SERVICE_ENVIRONMENTS;

const DEPLOYMENT_STATUSES = [
  'pending',
  'in_progress',
  'succeeded',
  'failed',
  'rolled_back',
];

const ALLOWED_DEPLOYMENT_TRANSITIONS = Object.freeze({
  pending: ['in_progress', 'failed'],
  in_progress: ['succeeded', 'failed'],
  succeeded: ['rolled_back'],
  failed: ['rolled_back'],
  rolled_back: [],
});

const deploymentSchema = new mongoose.Schema(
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
    version: {
      type: String,
      required: [true, 'Deployment version is required'],
      trim: true,
      minlength: [1, 'Version must be at least 1 character'],
      maxlength: [80, 'Version cannot exceed 80 characters'],
    },
    environment: {
      type: String,
      enum: {
        values: DEPLOYMENT_ENVIRONMENTS,
        message: 'Environment must be development, staging, or production',
      },
      required: [true, 'Environment is required'],
    },
    status: {
      type: String,
      enum: {
        values: DEPLOYMENT_STATUSES,
        message:
          'Status must be pending, in_progress, succeeded, failed, or rolled_back',
      },
      default: 'pending',
    },
    releaseNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Release notes cannot exceed 2000 characters'],
      default: '',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    rolledBackAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Failure reason cannot exceed 500 characters'],
      default: '',
    },
    rollbackReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rollback reason cannot exceed 500 characters'],
      default: '',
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
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.ownerId = ret.ownerId.toString();
        if (ret.serviceId && typeof ret.serviceId === 'object' && ret.serviceId._id) {
          ret.serviceId = ret.serviceId._id.toString();
        } else if (ret.serviceId) {
          ret.serviceId = ret.serviceId.toString();
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

deploymentSchema.index({ ownerId: 1, createdAt: -1 });
deploymentSchema.index({ ownerId: 1, serviceId: 1, createdAt: -1 });
deploymentSchema.index({ ownerId: 1, environment: 1, status: 1, createdAt: -1 });

const Deployment = mongoose.model('Deployment', deploymentSchema);

module.exports = {
  Deployment,
  DEPLOYMENT_ENVIRONMENTS,
  DEPLOYMENT_STATUSES,
  ALLOWED_DEPLOYMENT_TRANSITIONS,
};
