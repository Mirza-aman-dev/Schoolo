const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function checkRecords() {
    const { data } = await supabase.from('academic_records').select('title, teacher_id').eq('assessment_type', 'First Term 2026');
    const fieldName = "Term end examination result";
    
    // Original logic
    const relevantRecords = data.filter(r => 
        r.title.endsWith(`- ${fieldName}`) 
    );
    const uniqueTeachers = new Set(relevantRecords.map(r => r.teacher_id));
    console.log("Original logic evaluators:", uniqueTeachers.size);
    
    // New logic
    const newRelevantRecords = data.filter(r => {
        const parts = r.title.split('-');
        if(parts.length < 2) return false;
        return parts[1].trim() === fieldName.trim();
    });
    const newUniqueTeachers = new Set(newRelevantRecords.map(r => r.teacher_id));
    console.log("New logic evaluators:", newUniqueTeachers.size);
}
checkRecords();
