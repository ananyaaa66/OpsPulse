const mongoose = require('mongoose');

const SERVICE_ENVIRONMENTS = ['development', 'staging', 'production'];
const SERVICE_OPERATIONAL_STATUSES = [
  'operational',
  'degraded',
  'outage',
  'maintenance',
];

const serviceSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner user ID is required'],
    },
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [80, 'Service name cannot exceed 80 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    environment: {
      type: String,
      enum: {
        values: SERVICE_ENVIRONMENTS,
        message: 'Environment must be development, staging, or production',
      },
      required: [true, 'Environment is required'],
    },
    operationalStatus: {
      type: String,
      enum: {
        values: SERVICE_OPERATIONAL_STATUSES,
        message:
          'Operational status must be operational, degraded, outage, or maintenance',
      },
      default: 'operational',
    },
    owner: {
      type: String,
      required: [true, 'Service owner/team is required'],
      trim: true,
      minlength: [2, 'Service owner must be at least 2 characters'],
      maxlength: [80, 'Service owner cannot exceed 80 characters'],
    },
    repositoryUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Repository URL cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.ownerId = ret.ownerId.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.ownerId = ret.ownerId.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

serviceSchema.index({ ownerId: 1, name: 1 }, { unique: true });
serviceSchema.index({ ownerId: 1, environment: 1, operationalStatus: 1, createdAt: -1 });
serviceSchema.index({ ownerId: 1, createdAt: -1 });

const Service = mongoose.model('Service', serviceSchema);

module.exports = {
  Service,
  SERVICE_ENVIRONMENTS,
  SERVICE_OPERATIONAL_STATUSES,
};
