const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function checkExpected() {
    const { data: records } = await supabase.from('academic_records').select('title, teacher_id').eq('assessment_type', 'First Term 2026');
    const { data: mappings } = await supabase.from('class_subjects').select('class_id, subject_name, subject_teacher_id, teachers(full_name)');
    
    const getFieldTeacherCount = (fieldName) => {
        const cleanFieldName = fieldName.trim().toLowerCase();
        const relevantRecords = records.filter(r => {
            const parts = r.title.split('-');
            if (parts.length < 2) return false;
            return parts[1].trim().replace(/\s+/g, ' ').toLowerCase() === cleanFieldName.replace(/\s+/g, ' ');
        });
        const uniqueTeachers = new Set(relevantRecords.map(r => r.teacher_id));
        return uniqueTeachers;
    };
    
    const expectedIds = new Set(mappings.map(cs => cs.subject_teacher_id));
    const termEndIds = getFieldTeacherCount("Assignment 2");
    
    console.log("Expected IDs (9):", expectedIds);
    console.log("Found for Assignment 2 (8):", termEndIds);
    
    const missing = [...expectedIds].filter(id => !termEndIds.has(id));
    console.log("Missing ID:", missing);
    const missingTeacher = mappings.find(m => m.subject_teacher_id === missing[0]);
    console.log("Missing Teacher Name:", missingTeacher ? missingTeacher.teachers.full_name : 'Unknown');
}
checkExpected();
