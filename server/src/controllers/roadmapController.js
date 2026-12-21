const { buildRoadmap } = require('../services/roadmap.service');
exports.getRoadmap = async (req, res, next) => {
  try { res.json({ phases: await buildRoadmap({ user: req.user, ...req.query }) }); } catch (error) { next(error); }
};
