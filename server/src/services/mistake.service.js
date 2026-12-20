const Question = require('../models/Question');
const MistakeNote = require('../models/MistakeNote');

async function recordMistakes(attempt) {
  const wrong = (attempt.answers || []).filter((answer) => answer.selectedOption !== null && answer.selectedOption !== undefined);
  if (!wrong.length) return;
  const questions = await Question.find({ _id: { $in: wrong.map((a) => a.question) } }).select('_id correctOption topic').lean();
  const map = new Map(questions.map((q) => [String(q._id), q]));
  for (const answer of wrong) {
    const question = map.get(String(answer.question));
    if (!question || question.correctOption === answer.selectedOption) continue;
    await MistakeNote.findOneAndUpdate({ student: attempt.student, question: question._id }, {
      $set: { test: attempt.test, topic: question.topic || 'general', lastSelectedOption: answer.selectedOption },
      $inc: { timesWrong: 1 }, $setOnInsert: { reviewed: false, timesWrong: 0 }
    }, { upsert: true, new: true, setDefaultsOnInsert: true });
  }
}
module.exports = { recordMistakes };
