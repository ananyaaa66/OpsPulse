const deploymentService = require('../services/deployment.service');
const { asyncHandler } = require('../utils/asyncHandler');

const listDeployments = asyncHandler(async (req, res) => {
  const { deployments, meta } = await deploymentService.listDeployments(
    req.user.id,
    req.query
  );

  return res.status(200).json({
    success: true,
    data: { deployments },
    meta,
  });
});

const createDeployment = asyncHandler(async (req, res) => {
  const deployment = await deploymentService.createDeployment(req.user.id, req.body);

  return res.status(201).json({
    success: true,
    data: { deployment },
  });
});

const getDeploymentById = asyncHandler(async (req, res) => {
  const deployment = await deploymentService.getDeploymentById(
    req.user.id,
    req.params.id
  );

  return res.status(200).json({
    success: true,
    data: { deployment },
  });
});

const updateDeploymentStatus = asyncHandler(async (req, res) => {
  const deployment = await deploymentService.transitionDeploymentStatus(
    req.user.id,
    req.params.id,
    req.body
  );

  return res.status(200).json({
    success: true,
    data: { deployment },
  });
});

module.exports = {
  listDeployments,
  createDeployment,
  getDeploymentById,
  updateDeploymentStatus,
};
