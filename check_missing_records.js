const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: terms } = await supabase.from('academic_terms').select('*').eq('term_name', 'First Term 2026');
    const term = terms[1]; // The one with 1A and 2A
    
    const { data: mappings } = await supabase.from('class_subjects').select('class_id, subject_name, subject_teacher_id, teachers(full_name)').in('class_id', term.applicable_classes);
    
    let allRecords = [];
    let hasMore = true;
    let start = 0;
    const step = 1000;
    while(hasMore) {
        const { data, error } = await supabase.from('academic_records').select('title, teacher_id').eq('assessment_type', term.term_name).range(start, start + step - 1);
        if(error || !data || data.length === 0) hasMore = false;
        else {
            allRecords = [...allRecords, ...data];
            if(data.length < step) hasMore = false;
            else start += step;
        }
    }
    
    // Group records by teacher
    const recordsByTeacher = {};
    for (const r of allRecords) {
        if(!recordsByTeacher[r.teacher_id]) recordsByTeacher[r.teacher_id] = 0;
        recordsByTeacher[r.teacher_id]++;
    }
    
    // How many students total per teacher?
    const expectedPerTeacher = {};
    for (const m of mappings) {
        const { count: studentCount } = await supabase.from('students').select('*', { count: 'exact', head: true }).eq('class_id', m.class_id);
        if(!expectedPerTeacher[m.subject_teacher_id]) {
            expectedPerTeacher[m.subject_teacher_id] = { name: m.teachers.full_name, count: 0, fields: term.evaluation_fields.length };
        }
        expectedPerTeacher[m.subject_teacher_id].count += studentCount;
    }
    
    for (const tid in expectedPerTeacher) {
        const exp = expectedPerTeacher[tid].count * expectedPerTeacher[tid].fields;
        const act = recordsByTeacher[tid] || 0;
        if (exp !== act) {
            console.log(`Teacher ${expectedPerTeacher[tid].name} (ID: ${tid}) missed data! Expected ${exp}, Actual ${act}`);
        } else {
            console.log(`Teacher ${expectedPerTeacher[tid].name} (ID: ${tid}) complete! Expected ${exp}, Actual ${act}`);
        }
    }
}
run();
