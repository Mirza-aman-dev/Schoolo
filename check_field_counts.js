const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function checkRecords() {
    const { data } = await supabase.from('academic_records').select('title, teacher_id').eq('assessment_type', 'First Term 2026');
    const getFieldTeacherCount = (fieldName) => {
        const cleanFieldName = fieldName.trim().toLowerCase();
        const relevantRecords = data.filter(r => {
            const parts = r.title.split('-');
            if (parts.length < 2) return false;
            return parts[1].trim().replace(/\s+/g, ' ').toLowerCase() === cleanFieldName.replace(/\s+/g, ' ');
        });
        const uniqueTeachers = new Set(relevantRecords.map(r => r.teacher_id));
        return uniqueTeachers.size;
    };
    
    console.log("Class Test 1:", getFieldTeacherCount("Class Test 1"));
    console.log("Class Test 2:", getFieldTeacherCount("Class Test 2"));
    console.log("Assignment 1:", getFieldTeacherCount("Assignment 1"));
    console.log("Assignment 2:", getFieldTeacherCount("Assignment 2"));
    console.log("Term end examination result :", getFieldTeacherCount("Term end examination result "));
}
checkRecords();
