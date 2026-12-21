const Branch = require('../models/Branch');
const Course = require('../models/Course');
const TestSeries = require('../models/TestSeries');
const Progress = require('../models/Progress');
const Lesson = require('../models/Lesson');
const { getAccess } = require('./access.service');

const PHASES = [
  { title: 'Foundation', categories: ['academics'] },
  { title: 'Skills', categories: ['bridge'], tag: 'skills' },
  { title: 'Placement prep', categories: ['placement'] },
  { title: 'GATE and PSU', categories: ['gate', 'psu'], goals: ['core', 'higher_studies'] }
];

function matches(item, branch, year, goal) {
  const itemBranch = item.branch && (item.branch.slug || item.branch);
  return (!itemBranch || itemBranch === branch) &&
    (item.yearFrom == null || year >= item.yearFrom) && (item.yearTo == null || year <= item.yearTo) &&
    (!item.goals?.length || item.goals.includes(goal));
}

function phaseFor(item, goal) {
  return PHASES.findIndex((phase) => (phase.categories.includes(item.category) || (phase.tag && item.tags?.includes(phase.tag))) && (!phase.goals || phase.goals.includes(goal)));
}

function reasonFor(year, branchName) { return `Because you are in Year ${year} of ${branchName}`; }

async function buildRoadmap({ user, branch, year, goal }) {
  const effectiveBranch = branch || user?.profile?.branch;
  const effectiveYear = Number(year || user?.profile?.year);
  const effectiveGoal = goal || user?.profile?.goal;
  if (!effectiveBranch || !effectiveYear || !effectiveGoal) {
    const error = new Error('branch, year, and goal are required'); error.statusCode = 400; throw error;
  }
  const branchDoc = await Branch.findOne({ slug: effectiveBranch }).select('name slug').lean();
  if (!branchDoc) { const error = new Error('Unknown branch'); error.statusCode = 400; throw error; }
  const [courses, series] = await Promise.all([
    Course.find({ status: 'published' }).populate('branch', 'slug').lean(),
    TestSeries.find({ status: 'published' }).populate('branch', 'slug').lean()
  ]);
  const candidates = [...courses.map((item) => ({ ...item, type: 'course' })), ...series.map((item) => ({ ...item, type: 'testSeries' }))]
    .filter((item) => matches(item, effectiveBranch, effectiveYear, effectiveGoal) && phaseFor(item, effectiveGoal) >= 0);
  const progressRows = user ? await Progress.find({ student: user.id || user._id, course: { $in: candidates.filter((x) => x.type === 'course').map((x) => x._id) } }).lean() : [];
  const progressMap = new Map(progressRows.map((row) => [String(row.course), row]));
  const lessonCounts = new Map();
  for (const item of candidates.filter((x) => x.type === 'course')) lessonCounts.set(String(item._id), await Lesson.countDocuments({ course: item._id }));
  const entries = await Promise.all(candidates.map(async (item) => {
    const access = await getAccess(user, item.type, item);
    const progress = progressMap.get(String(item._id));
    const count = lessonCounts.get(String(item._id)) || 0;
    const progressPercent = count ? Math.min(100, Math.round(((progress?.completedLessons?.length || 0) / count) * 100)) : 0;
    return { type: item.type, id: item._id, slug: item.slug, title: item.title, category: item.category, accessType: item.accessType, price: item.price, label: item.accessType === 'free' ? 'Start now' : (access.allowed ? 'Owned' : 'Unlock'), reason: reasonFor(effectiveYear, branchDoc.name), progressPercent, _order: item.order || 0, _phase: phaseFor(item, effectiveGoal) };
  }));
  return PHASES.filter((phase) => !phase.goals || phase.goals.includes(effectiveGoal)).map((phase, index) => ({ title: phase.title, items: entries.filter((item) => item._phase === PHASES.indexOf(phase)).sort((a, b) => a._order - b._order || a.title.localeCompare(b.title)).map(({ _order, _phase, ...item }) => item) })).filter((phase) => phase.items.length || phase.title === 'GATE and PSU' && ['core', 'higher_studies'].includes(effectiveGoal));
}

module.exports = { buildRoadmap, matches, phaseFor, PHASES };
