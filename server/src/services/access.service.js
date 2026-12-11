const Enrollment = require('../models/Enrollment');
function values(v) { return v == null ? [] : (Array.isArray(v) ? v : [v]).map(String); }
function itemBranch(item) { return item.branch && typeof item.branch === 'object' ? item.branch.slug : item.branch; }
function ruleMatches(rule, item) {
  if (rule.category && rule.category !== item.category) return false;
  if (rule.branch && rule.branch !== itemBranch(item)) return false;
  if (rule.tag && !values(item.tags).includes(rule.tag)) return false;
  if (rule.companyTag && !values(item.companyTags).includes(rule.companyTag)) return false;
  return true;
}
function passCoversItem(pass, itemType, item) { return !!pass && !!item && ['course', 'testSeries'].includes(itemType) && (pass.rules || []).some((rule) => ruleMatches(rule, item)); }
function isActive(e, now = new Date()) { return !e.expiresAt || new Date(e.expiresAt) > now; }
async function getAccess(user, itemType, item) {
  if (user && user.role === 'admin') return { allowed: true, reason: 'admin' };
  if (!user) return { allowed: false, reason: 'none' };
  if (item.accessType === 'free') return { allowed: true, reason: 'free' };
  const now = new Date();
  const records = (await Enrollment.find({ student: user.id || user._id, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }).populate('item').lean()).filter((e) => isActive(e, now));
  if (records.some((e) => e.itemType === itemType && String(e.item?._id || e.item) === String(item._id))) return { allowed: true, reason: 'enrolled' };
  if (records.some((e) => e.itemType === 'pass' && e.item && e.item.status === 'published' && passCoversItem(e.item, itemType, item))) return { allowed: true, reason: 'pass' };
  return { allowed: false, reason: 'none' };
}
async function canViewLesson(user, lesson, course) { return lesson.isPreview || (await getAccess(user, 'course', course)).allowed; }
async function canTakeTest(user, test, series) { return test.isPreview ? !!user : (await getAccess(user, 'testSeries', series)).allowed; }
module.exports = { passCoversItem, getAccess, canViewLesson, canTakeTest, ruleMatches, isActive };
