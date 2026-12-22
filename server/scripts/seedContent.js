require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Branch = require('../src/models/Branch');
const Pass = require('../src/models/Pass');
const Course = require('../src/models/Course');
const Lesson = require('../src/models/Lesson');
const TestSeries = require('../src/models/TestSeries');
const Test = require('../src/models/Test');
const Question = require('../src/models/Question');

const root = path.join(__dirname, '..', 'seed');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const files = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort().map((name) => path.join(dir, name)) : [];
const summary = { branches: 0, passes: 0, courses: 0, lessons: 0, testSeries: 0, tests: 0, questions: 0 };

async function upsert(Model, data) {
  const existing = await Model.findOne({ slug: data.slug });
  if (existing) { Object.assign(existing, data); await existing.save(); return { doc: existing, created: false }; }
  return { doc: await Model.create(data), created: true };
}
async function run() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured');
  await mongoose.connect(process.env.MONGO_URI);
  if (process.argv.includes('--reset')) {
    await Promise.all([Question.deleteMany({}), Test.deleteMany({}), TestSeries.deleteMany({}), Lesson.deleteMany({}), Course.deleteMany({}), Pass.deleteMany({}), Branch.deleteMany({})]);
    console.log('Deleted seeded content collections; users and payments were kept.'); return;
  }
  for (const data of read(path.join(root, 'branches.json'))) { const result = await upsert(Branch, data); if (result.created) summary.branches++; }
  for (const data of read(path.join(root, 'passes.json'))) { const result = await upsert(Pass, data); if (result.created) summary.passes++; }
  for (const file of files(path.join(root, 'courses'))) {
    const records = read(file);
    for (const data of Array.isArray(records) ? records : [records]) {
      const branch = data.branch ? await Branch.findOne({ slug: data.branch }).select('_id') : null;
      if (data.branch && !branch) throw new Error(`Unknown branch ${data.branch} in ${file}`);
      const { lessons = [], ...fields } = data; fields.branch = branch?._id || null;
      const { doc, created } = await upsert(Course, fields);
      await Lesson.deleteMany({ course: doc._id });
      for (const lesson of lessons) await Lesson.create({ ...lesson, course: doc._id });
      if (created) summary.courses++;
      summary.lessons += lessons.length;
    }
  }
  for (const file of files(path.join(root, 'testSeries'))) {
    const data = read(file); const branch = data.branch ? await Branch.findOne({ slug: data.branch }).select('_id') : null;
    if (data.branch && !branch) throw new Error(`Unknown branch ${data.branch} in ${file}`);
    const { tests = [], ...fields } = data; fields.branch = branch?._id || null;
    const { doc, created } = await upsert(TestSeries, fields);
    const oldTests = await Test.find({ series: doc._id }).select('_id');
    await Question.deleteMany({ test: { $in: oldTests.map((item) => item._id) } }); await Test.deleteMany({ series: doc._id });
    for (const testData of tests) { const { questions = [], ...testFields } = testData; const test = await Test.create({ ...testFields, series: doc._id }); summary.tests++; for (const question of questions) { await Question.create({ ...question, test: test._id }); summary.questions++; } }
    if (created) summary.testSeries++;
  }
  console.log('Content seed summary:', JSON.stringify(summary, null, 2));
}
run().catch((error) => { console.error(`Content seed failed: ${error.message}`); process.exitCode = 1; }).finally(async () => { if (mongoose.connection.readyState) await mongoose.disconnect(); });
