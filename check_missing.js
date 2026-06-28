const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: mappings } = await supabase.from('class_subjects').select('subject_teacher_id, teachers(full_name)').in('class_id', [
      "2d94c5d5-da46-47e4-beda-0f4bd9818217",
      "4910101b-7d62-40b3-902c-f7414a533904"
    ]);
    const expectedIds = new Set(mappings.map(cs => cs.subject_teacher_id));
    
    const { data: records } = await supabase.from('academic_records').select('title, teacher_id').eq('assessment_type', 'First Term 2026');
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
    
    const termEndIds = getFieldTeacherCount("Assignment 2");
    
    const missing = [...expectedIds].filter(id => !termEndIds.has(id));
    const missingTeachers = missing.map(id => mappings.find(m => m.subject_teacher_id === id).teachers.full_name);
    console.log("Missing Teachers for Assignment 2:", missingTeachers);
}
run();
