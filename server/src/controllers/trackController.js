const Course = require('../models/Course');
const TestSeries = require('../models/TestSeries');
const ApiError = require('../utils/ApiError');
exports.listCompanies = async (req, res, next) => {
  try {
    const [courses, series] = await Promise.all([Course.find({ status: 'published' }).select('companyTags').lean(), TestSeries.find({ status: 'published' }).select('companyTags').lean()]);
    const map = new Map();
    for (const [items, type] of [[courses, 'courses'], [series, 'testSeries']]) for (const item of items) for (const tag of new Set(item.companyTags || [])) { const row = map.get(tag) || { companyTag: tag, courses: 0, testSeries: 0 }; row[type]++; map.set(tag, row); }
    res.json({ companies: [...map.values()].sort((a, b) => a.companyTag.localeCompare(b.companyTag)) });
  } catch (error) { next(error); }
};
exports.getCompany = async (req, res, next) => {
  try {
    const tag = req.params.tag.toLowerCase();
    if (!/^[a-z0-9-]+$/.test(tag)) throw new ApiError(400, 'Invalid company tag');
    const [courses, testSeries] = await Promise.all([Course.find({ status: 'published', companyTags: tag }).select('title slug category accessType price order companyTags').sort({ order: 1 }).lean(), TestSeries.find({ status: 'published', companyTags: tag }).select('title slug category accessType price order companyTags').sort({ order: 1 }).lean()]);
    res.json({ companyTag: tag, courses, testSeries });
  } catch (error) { next(error); }
};
