function calculateScore(questions, answers, marksPerQuestion, negativeMarks) {
  const answerMap = new Map((answers || []).map((answer) => [String(answer.question), answer.selectedOption]));
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;

  for (const question of questions) {
    const selected = answerMap.get(String(question._id));
    if (selected === undefined || selected === null) unanswered += 1;
    else if (selected === question.correctOption) correct += 1;
    else wrong += 1;
  }

  return { score: correct * marksPerQuestion - wrong * negativeMarks, correct, wrong, unanswered };
}

module.exports = { calculateScore };
