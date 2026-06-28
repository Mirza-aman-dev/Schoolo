const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const schoolId = 'SL75324';
    const [termsRes, classSubjRes, studentsRes] = await Promise.all([
        supabase.from('academic_terms').select('*').eq('school_id', schoolId).eq('term_name', 'First Term 2026'),
        supabase.from('class_subjects').select('class_id, subject_teacher_id').eq('school_id', schoolId),
        supabase.from('students').select('id, class_id').eq('school_id', schoolId)
    ]);
    
    const term = termsRes.data.find(t => t.applicable_classes && t.applicable_classes.length > 1);
    const students = studentsRes.data;
    const classSubjects = classSubjRes.data;
    
    console.log("Term applicable classes:", term.applicable_classes);
    let totalExpected = 0;
    term.applicable_classes.forEach(classId => {
        const studentCount = students.filter(s => s.class_id === classId).length;
        const subjectCount = classSubjects.filter(cs => cs.class_id === classId).length;
        console.log(`Class: ${classId}, Students: ${studentCount}, Subjects: ${subjectCount}`);
        totalExpected += (studentCount * subjectCount);
    });
    console.log("Total Expected:", totalExpected);
}
run();
