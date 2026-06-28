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
        const { data, error } = await supabase.from('academic_records').select('title, student_id').eq('teacher_id', '41f1f1c5-4f7a-43ea-9df3-b75518729e4d').eq('assessment_type', 'First Term 2026').range(start, start + step - 1);
        if(error || !data || data.length === 0) hasMore = false;
        else {
            allRecords = [...allRecords, ...data];
            if(data.length < step) hasMore = false;
            else start += step;
        }
    }
    
    console.log("Rahan total records:", allRecords.length);
    const uniqueTitles = new Set(allRecords.map(r => r.title));
    console.log("Unique titles:", Array.from(uniqueTitles));
}
run();
