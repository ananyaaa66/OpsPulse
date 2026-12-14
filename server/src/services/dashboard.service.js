const mongoose = require('mongoose');
const { Service } = require('../models/Service');
const { Deployment } = require('../models/Deployment');
const { Incident } = require('../models/Incident');
const { formatDeployment } = require('./deployment.service');

const COMPLETED_DEPLOYMENT_STATUSES = ['succeeded', 'failed', 'rolled_back'];

function mapCountsById(rows = []) {
  const counts = {};
  for (const row of rows) {
    if (row && row._id !== undefined && row._id !== null) {
      counts[row._id] = row.count;
    }
  }
  return counts;
}

/**
 * Computes aggregated dashboard metrics and recent operational feeds scoped to ownerId.
 */
async function getDashboardSummary(ownerId, options = {}) {
  const windowDays = options.windowDays ?? 30;
  const recentLimit = options.recentLimit ?? 5;

  const now = new Date();
  const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const ownerObjectId = new mongoose.Types.ObjectId(ownerId);

  const [
    serviceStatusRows,
    incidentFacetRows,
    deploymentFacetRows,
    recentDeploymentDocs,
    recentIncidentActivity,
  ] = await Promise.all([
    Service.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: '$operationalStatus', count: { $sum: 1 } } },
    ]),

    Incident.aggregate([
      { $match: { ownerId: ownerObjectId } },
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
          activeBySeverity: [
            { $match: { status: { $ne: 'resolved' } } },
            { $group: { _id: '$severity', count: { $sum: 1 } } },
          ],
        },
      },
    ]),

    Deployment.aggregate([
      { $match: { ownerId: ownerObjectId } },
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          dailyTrend: [
            {
              $match: {
                status: { $in: COMPLETED_DEPLOYMENT_STATUSES },
              },
            },
            {
              $addFields: {
                effectiveCompletedAt: {
                  $ifNull: [
                    '$completedAt',
                    { $ifNull: ['$rolledBackAt', '$createdAt'] },
                  ],
                },
              },
            },
            {
              $match: {
                effectiveCompletedAt: {
                  $gte: windowStart,
                  $lte: now,
                },
              },
            },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: '%Y-%m-%d',
                    date: '$effectiveCompletedAt',
                  },
                },
                succeeded: {
                  $sum: { $cond: [{ $eq: ['$status', 'succeeded'] }, 1, 0] },
                },
                failed: {
                  $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] },
                },
                rolledBack: {
                  $sum: { $cond: [{ $eq: ['$status', 'rolled_back'] }, 1, 0] },
                },
              },
            },
            { $sort: { _id: 1 } },
            {
              $project: {
                _id: 0,
                date: '$_id',
                succeeded: 1,
                failed: 1,
                rolledBack: 1,
                unsuccessful: { $add: ['$failed', '$rolledBack'] },
                totalCompleted: { $add: ['$succeeded', '$failed', '$rolledBack'] },
              },
            },
          ],
        },
      },
    ]),

    Deployment.find({ ownerId })
      .populate('serviceId', 'name environment operationalStatus')
      .sort({ createdAt: -1, _id: -1 })
      .limit(recentLimit)
      .lean(),

    Incident.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $unwind: '$updates' },
      { $sort: { 'updates.createdAt': -1, 'updates._id': -1 } },
      { $limit: recentLimit },
      {
        $lookup: {
          from: 'services',
          localField: 'serviceId',
          foreignField: '_id',
          as: 'serviceDoc',
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'updates.createdBy',
          foreignField: '_id',
          as: 'authorDoc',
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$updates._id' },
          incidentId: { $toString: '$_id' },
          incidentTitle: '$title',
          severity: '$severity',
          incidentStatus: '$status',
          serviceId: { $toString: '$serviceId' },
          serviceName: {
            $ifNull: [{ $arrayElemAt: ['$serviceDoc.name', 0] }, null],
          },
          message: '$updates.message',
          status: { $ifNull: ['$updates.status', null] },
          createdBy: { $toString: '$updates.createdBy' },
          authorName: {
            $ifNull: [{ $arrayElemAt: ['$authorDoc.name', 0] }, null],
          },
          createdAt: '$updates.createdAt',
        },
      },
    ]),
  ]);

  // Services summary
  const serviceCounts = mapCountsById(serviceStatusRows);
  const operational = serviceCounts.operational || 0;
  const degraded = serviceCounts.degraded || 0;
  const down = serviceCounts.outage || 0;
  const maintenance = serviceCounts.maintenance || 0;
  const totalServices = operational + degraded + down + maintenance;

  // Incidents summary
  const incidentFacets = incidentFacetRows[0] || {};
  const incidentStatusCounts = mapCountsById(incidentFacets.byStatus);
  const incidentSeverityCounts = mapCountsById(incidentFacets.bySeverity);
  const activeSeverityCounts = mapCountsById(incidentFacets.activeBySeverity);

  const openIncidents = incidentStatusCounts.open || 0;
  const investigatingIncidents = incidentStatusCounts.investigating || 0;
  const mitigatedIncidents = incidentStatusCounts.mitigated || 0;
  const resolvedIncidents = incidentStatusCounts.resolved || 0;
  const activeIncidents =
    openIncidents + investigatingIncidents + mitigatedIncidents;
  const totalIncidents = activeIncidents + resolvedIncidents;

  // Deployments summary
  const deploymentFacets = deploymentFacetRows[0] || {};
  const deploymentStatusCounts = mapCountsById(deploymentFacets.byStatus);
  const dailyTrend = deploymentFacets.dailyTrend || [];

  const pendingDeployments = deploymentStatusCounts.pending || 0;
  const inProgressDeployments = deploymentStatusCounts.in_progress || 0;
  const succeededDeployments = deploymentStatusCounts.succeeded || 0;
  const failedDeployments = deploymentStatusCounts.failed || 0;
  const rolledBackDeployments = deploymentStatusCounts.rolled_back || 0;
  const totalDeployments =
    pendingDeployments +
    inProgressDeployments +
    succeededDeployments +
    failedDeployments +
    rolledBackDeployments;

  let succeededInWindow = 0;
  let failedInWindow = 0;
  let rolledBackInWindow = 0;
  for (const bucket of dailyTrend) {
    succeededInWindow += bucket.succeeded || 0;
    failedInWindow += bucket.failed || 0;
    rolledBackInWindow += bucket.rolledBack || 0;
  }
  const unsuccessfulInWindow = failedInWindow + rolledBackInWindow;
  const completedInWindow = succeededInWindow + unsuccessfulInWindow;

  const successRate =
    completedInWindow > 0
      ? Number(((succeededInWindow / completedInWindow) * 100).toFixed(2))
      : null;

  return {
    services: {
      total: totalServices,
      operational,
      degraded,
      down,
      maintenance,
    },
    incidents: {
      total: totalIncidents,
      active: activeIncidents,
      resolved: resolvedIncidents,
      byStatus: {
        open: openIncidents,
        investigating: investigatingIncidents,
        mitigated: mitigatedIncidents,
        resolved: resolvedIncidents,
      },
      bySeverity: {
        SEV1: incidentSeverityCounts.SEV1 || 0,
        SEV2: incidentSeverityCounts.SEV2 || 0,
        SEV3: incidentSeverityCounts.SEV3 || 0,
        SEV4: incidentSeverityCounts.SEV4 || 0,
      },
      activeBySeverity: {
        SEV1: activeSeverityCounts.SEV1 || 0,
        SEV2: activeSeverityCounts.SEV2 || 0,
        SEV3: activeSeverityCounts.SEV3 || 0,
        SEV4: activeSeverityCounts.SEV4 || 0,
      },
    },
    deployments: {
      total: totalDeployments,
      byStatus: {
        pending: pendingDeployments,
        in_progress: inProgressDeployments,
        succeeded: succeededDeployments,
        failed: failedDeployments,
        rolled_back: rolledBackDeployments,
      },
      windowDays,
      windowStart,
      windowEnd: now,
      completedInWindow,
      succeededInWindow,
      failedInWindow,
      rolledBackInWindow,
      unsuccessfulInWindow,
      successRate,
      dailyTrend,
    },
    recentDeployments: recentDeploymentDocs.map(formatDeployment),
    recentIncidentActivity,
  };
}

module.exports = {
  getDashboardSummary,
  COMPLETED_DEPLOYMENT_STATUSES,
};
