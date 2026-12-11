const dashboardService = require('../services/dashboard.service');
const { asyncHandler } = require('../utils/asyncHandler');

const getSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary(req.user.id, req.query);

  return res.status(200).json({
    success: true,
    data: summary,
  });
});

module.exports = {
  getSummary,
};
