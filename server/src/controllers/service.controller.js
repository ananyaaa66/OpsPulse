const serviceService = require('../services/service.service');
const { asyncHandler } = require('../utils/asyncHandler');

const createService = asyncHandler(async (req, res) => {
  const service = await serviceService.createService(req.user, req.body);

  return res.status(201).json({
    success: true,
    data: { service },
  });
});

const listServices = asyncHandler(async (req, res) => {
  const { services, meta } = await serviceService.listServices(req.user.id, req.query);

  return res.status(200).json({
    success: true,
    data: { services },
    meta,
  });
});

const getServiceById = asyncHandler(async (req, res) => {
  const service = await serviceService.getServiceById(req.user.id, req.params.id);

  return res.status(200).json({
    success: true,
    data: { service },
  });
});

const updateService = asyncHandler(async (req, res) => {
  const service = await serviceService.updateService(
    req.user.id,
    req.params.id,
    req.body
  );

  return res.status(200).json({
    success: true,
    data: { service },
  });
});

const deleteService = asyncHandler(async (req, res) => {
  const result = await serviceService.deleteService(req.user.id, req.params.id);

  return res.status(200).json({
    success: true,
    data: {
      message: 'Service deleted successfully',
      id: result.id,
    },
  });
});

module.exports = {
  createService,
  listServices,
  getServiceById,
  updateService,
  deleteService,
};
