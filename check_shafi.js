const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    let allRecords = [];
    let hasMore = true;
    let start = 0;
    const step = 1000;
    while(hasMore) {
        const { data, error } = await supabase.from('academic_records').select('title, student_id').eq('teacher_id', '9a6451b6-9f36-40ab-a502-168096209c9a').eq('assessment_type', 'First Term 2026').range(start, start + step - 1);
        if(error || !data || data.length === 0) hasMore = false;
        else {
            allRecords = [...allRecords, ...data];
            if(data.length < step) hasMore = false;
            else start += step;
        }
    }
    
    console.log("Shafi total records:", allRecords.length);
    const uniqueTitles = new Set(allRecords.map(r => r.title));
    console.log("Unique titles:", Array.from(uniqueTitles));
    
    // Check how many unique students
    const uniqueStudents = new Set(allRecords.map(r => r.student_id));
    console.log("Unique students:", uniqueStudents.size);
}
run();
