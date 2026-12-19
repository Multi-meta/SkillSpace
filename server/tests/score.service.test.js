const { calculateScore } = require('../src/services/score.service');

function fixture(count, rightIds = [], answers = []) {
  const questions = Array.from({ length: count }, (_, i) => ({ _id: `q${i + 1}`, correctOption: rightIds.includes(`q${i + 1}`) ? 1 : 0 }));
  return { questions, answers };
}

test('scores all correct answers', () => {
  const { questions } = fixture(3);
  const answers = questions.map((q) => ({ question: q._id, selectedOption: 0 }));
  expect(calculateScore(questions, answers, 4, 1)).toEqual({ score: 12, correct: 3, wrong: 0, unanswered: 0 });
});

test('applies negative marking to wrong answers', () => {
  const { questions } = fixture(2);
  expect(calculateScore(questions, [{ question: 'q1', selectedOption: 1 }], 4, 1)).toEqual({ score: -1, correct: 0, wrong: 1, unanswered: 1 });
});

test('unanswered questions score zero', () => {
  const { questions } = fixture(2);
  expect(calculateScore(questions, [], 4, 1)).toEqual({ score: 0, correct: 0, wrong: 0, unanswered: 2 });
});

test('scores a mixed result correctly', () => {
  const { questions } = fixture(20, Array.from({ length: 12 }, (_, i) => `q${i + 1}`));
  const answers = questions.slice(0, 12).map((q) => ({ question: q._id, selectedOption: 1 }));
  answers.push(...questions.slice(12, 17).map((q) => ({ question: q._id, selectedOption: 1 })));
  expect(calculateScore(questions, answers, 4, 1)).toEqual({ score: 43, correct: 12, wrong: 5, unanswered: 3 });
});
