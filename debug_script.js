const records = [
  { assessment_type: "First Term 2026", title: "Chemistry - Class Test 1", score_obtained: 10, total_score: 20 },
  { assessment_type: "First Term 2026", title: "Chemistry - Class Test 2", score_obtained: 10, total_score: 20 },
  { assessment_type: "First Term 2026", title: "Chemistry - Term end examination result", score_obtained: 38.5, total_score: 80 }
];

const selectedTerm = {
  term_name: "First Term 2026",
  evaluation_fields: [
    { name: "Class Test 1" },
    { name: "Class Test 2" },
    { name: "Term end examination result" }
  ]
};

const subject = "Chemistry";

const prefilledFields = {};
selectedTerm.evaluation_fields.forEach((field, idx) => {
  const expectedTitle = `${subject} - ${field.name}`;
  const existingRecord = records.find(rec => 
      rec.assessment_type?.trim().toLowerCase() === selectedTerm.term_name?.trim().toLowerCase() && 
      rec.title?.trim().toLowerCase() === expectedTitle.trim().toLowerCase()
  );
  if (existingRecord) {
      prefilledFields[idx] = {
          obtained: existingRecord.score_obtained ?? '',
          max: existingRecord.total_score ?? '',
          recordId: '123'
      };
  } else {
      prefilledFields[idx] = { obtained: '', max: '', recordId: null };
  }
});

console.log(prefilledFields);
