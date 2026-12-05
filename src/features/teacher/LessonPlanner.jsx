import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiCpu, FiCheckCircle, FiChevronRight, FiEdit3, FiSave, FiUploadCloud } from 'react-icons/fi';

const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const LessonPlanner = () => {
    const { currentUser } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    
    // Syllabus Hierarchy State
    const [classes, setClasses] = useState([]);
    const [selectedClass, setSelectedClass] = useState(null);
    const [subjects, setSubjects] = useState([]);
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [chapters, setChapters] = useState([]);
    const [selectedChapter, setSelectedChapter] = useState(null);
    const [topics, setTopics] = useState([]);
    const [selectedTopic, setSelectedTopic] = useState(null);

    // Normalized Lesson Plan State
    const [activePlan, setActivePlan] = useState(null);
    const [activeResources, setActiveResources] = useState({});
    const [activeAssessments, setActiveAssessments] = useState({});
    const [activeHomework, setActiveHomework] = useState({});
    const [activeReflections, setActiveReflections] = useState({});

    const [students, setStudents] = useState([]);
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isReflectionMode, setIsReflectionMode] = useState(false);

    useEffect(() => {
        if (currentUser?.id) {
            fetchBaseData(currentUser);
        }
    }, [currentUser]);

    const fetchBaseData = async (user) => {
        setIsLoading(true);
        const { data: assignments } = await supabase
            .from('class_subjects')
            .select('id, subject_name, classes(id, class_name)')
            .eq('subject_teacher_id', user.id);

        if (assignments && assignments.length > 0) {
            const uniqueClasses = [];
            const classMap = new Map();
            assignments.forEach(a => {
                if (a.classes && !classMap.has(a.classes.id)) {
                    classMap.set(a.classes.id, true);
                    uniqueClasses.push({ id: a.classes.id, class_name: a.classes.class_name, assignments: [] });
                }
                const cls = uniqueClasses.find(c => c.id === a.classes.id);
                if (cls) cls.assignments.push(a);
            });
            
            uniqueClasses.sort((a, b) => a.class_name.localeCompare(b.class_name));
            setClasses(uniqueClasses);
            if (uniqueClasses.length > 0) handleSelectClass(uniqueClasses[0]);
        }
        setIsLoading(false);
    };

    const handleSelectClass = async (cls) => {
        setSelectedClass(cls);
        const subs = cls.assignments.map(a => a.subject_name);
        const uniqueSubs = [...new Set(subs)];
        setSubjects(uniqueSubs);
        setSelectedSubject(null);
        setChapters([]);
        setSelectedChapter(null);
        setTopics([]);
        setSelectedTopic(null);
        setActivePlan(null);
        
        const { data: stds } = await supabase.from('students').select('id, full_name, roll_number').eq('class_id', cls.id).order('roll_number');
        setStudents(stds || []);
    };

    const handleSelectSubject = async (sub) => {
        setSelectedSubject(sub);
        setSelectedChapter(null);
        setTopics([]);
        setSelectedTopic(null);
        setActivePlan(null);
        
        const { data: syllabi } = await supabase.from('syllabi')
            .select('id')
            .eq('school_id', currentUser.school_id)
            .eq('class_name', selectedClass.class_name)
            .eq('subject_name', sub)
            .limit(1);
            
        if (syllabi && syllabi.length > 0) {
            const { data: chaps } = await supabase.from('chapters')
                .select('*')
                .eq('syllabus_id', syllabi[0].id)
                .order('chapter_number', { ascending: true });
            setChapters(chaps || []);
        } else {
            setChapters([]);
        }
    };

    const handleSelectChapter = async (chap) => {
        setSelectedChapter(chap);
        setSelectedTopic(null);
        setActivePlan(null);
        
        const { data: tops } = await supabase.from('topics')
            .select('*')
            .eq('chapter_id', chap.id)
            .order('topic_number', { ascending: true });
        setTopics(tops || []);
    };

    const handleSelectTopic = async (topic) => {
        setSelectedTopic(topic);
        setIsReflectionMode(false);
        
        const { data: plan } = await supabase.from('lesson_plans')
            .select('*')
            .eq('topic_id', topic.id)
            .eq('teacher_id', currentUser.id)
            .maybeSingle();
            
        if (plan) {
            setActivePlan(plan);
            const { data: res } = await supabase.from('lesson_plan_resources').select('*').eq('lesson_plan_id', plan.id).maybeSingle();
            const { data: asm } = await supabase.from('lesson_plan_assessments').select('*').eq('lesson_plan_id', plan.id).maybeSingle();
            const { data: hw } = await supabase.from('lesson_plan_homework').select('*').eq('lesson_plan_id', plan.id).maybeSingle();
            const { data: ref } = await supabase.from('lesson_plan_reflections').select('*').eq('lesson_plan_id', plan.id).maybeSingle();
            
            setActiveResources(res || {});
            setActiveAssessments(asm || {});
            setActiveHomework(hw || {});
            setActiveReflections(ref || {});
        } else {
            setActivePlan({
                topic_id: topic.id,
                school_id: currentUser.school_id,
                teacher_id: currentUser.id,
                class_name: selectedClass.class_name,
                subject_name: selectedSubject,
                status: 'Draft',
                custom_learning_outcomes: ''
            });
            setActiveResources({});
            setActiveAssessments({});
            setActiveHomework({});
            setActiveReflections({});
        }
    };

    const getOfficialOutcomes = () => {
        try {
            if (selectedTopic?.official_learning_outcomes) {
                if (typeof selectedTopic.official_learning_outcomes === 'string') {
                    return JSON.parse(selectedTopic.official_learning_outcomes).join('\n• ');
                }
                if (Array.isArray(selectedTopic.official_learning_outcomes)) {
                    return selectedTopic.official_learning_outcomes.join('\n• ');
                }
            }
        } catch (e) {}
        return "No official outcomes set by curriculum.";
    };

    const generateAIPlan = async () => {
        setIsGeneratingAI(true);
        try {
            const official = getOfficialOutcomes();
            const prompt = `You are an expert ${selectedSubject} teacher for ${selectedClass.class_name}. Create a professional lesson plan for the topic "${selectedTopic.topic_name}".
            The curriculum mandates these official outcomes:
            • ${official}
            
            Return the response STRICTLY as a JSON object with NO markdown formatting, containing these keys:
            {
                "teaching_resources": "Required tech/materials",
                "teacher_preparation": "What to do before class",
                "methodology": "Pedagogical strategy",
                "introduction_activity": "5 min hook",
                "teacher_activity": "Direct instruction details",
                "student_activity": "Hands-on work",
                "critical_thinking_questions": "2-3 deep questions",
                "assessment_strategy": "How to check understanding",
                "exit_ticket": "End of class check",
                "differentiated_instruction": "Support for slow/advanced learners",
                "homework_text": "Assignment",
                "extension_activity": "Extra activity"
            }`;

            const res = await fetch(GROQ_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${GROQ_API_KEY}`
                },
                body: JSON.stringify({
                    model: "llama-3.3-70b-versatile",
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0.3,
                    response_format: { type: "json_object" }
                })
            });

            const jsonRes = await res.json();
            const content = JSON.parse(jsonRes.choices[0].message.content);
            
            setActiveResources({
                teaching_resources: content.teaching_resources,
                teacher_preparation: content.teacher_preparation,
                methodology: content.methodology,
                introduction_activity: content.introduction_activity,
                teacher_activity: content.teacher_activity,
                student_activity: content.student_activity
            });
            setActiveAssessments({
                critical_thinking_questions: content.critical_thinking_questions,
                assessment_strategy: content.assessment_strategy,
                exit_ticket: content.exit_ticket,
                differentiated_instruction: content.differentiated_instruction
            });
            setActiveHomework({
                homework_text: content.homework_text,
                extension_activity: content.extension_activity
            });
            
            setActivePlan(prev => ({ ...prev, status: 'AI Generated' }));
            
        } catch (error) {
            alert("Failed to generate lesson plan. Please try again.");
            console.error(error);
        }
        setIsGeneratingAI(false);
    };

    const handleTextChange = () => {
        if (['AI Generated', 'Draft', 'Rejected'].includes(activePlan?.status)) {
            setActivePlan(prev => ({ ...prev, status: 'Teacher Edited' }));
        }
    };

    const saveNormalizedData = async (planId) => {
        const upsertTable = async (table, dataObj) => {
            const { data: existing } = await supabase.from(table).select('id').eq('lesson_plan_id', planId).maybeSingle();
            if (existing) {
                await supabase.from(table).update(dataObj).eq('id', existing.id);
            } else {
                await supabase.from(table).insert([{ ...dataObj, lesson_plan_id: planId }]);
            }
        };
        await upsertTable('lesson_plan_resources', activeResources);
        await upsertTable('lesson_plan_assessments', activeAssessments);
        await upsertTable('lesson_plan_homework', activeHomework);
    };

    const handleSave = async (newStatus = null) => {
        setIsSaving(true);
        let currentStatus = newStatus || activePlan.status;
        
        const planPayload = { 
            topic_id: activePlan.topic_id,
            school_id: activePlan.school_id,
            teacher_id: activePlan.teacher_id,
            class_name: activePlan.class_name,
            subject_name: activePlan.subject_name,
            custom_learning_outcomes: activePlan.custom_learning_outcomes,
            status: currentStatus
        };
        
        let planId = activePlan.id;
        if (planId) {
            const { data } = await supabase.from('lesson_plans').update(planPayload).eq('id', planId).select();
            if (data) setActivePlan(data[0]);
        } else {
            const { data } = await supabase.from('lesson_plans').insert([planPayload]).select();
            if (data) {
                planId = data[0].id;
                setActivePlan(data[0]);
            }
        }
        
        if (planId) {
            await saveNormalizedData(planId);
            if (newStatus === 'Submitted') alert("Lesson plan submitted for HOD approval.");
        }
        setIsSaving(false);
    };

    const handleSaveReflection = async () => {
        setIsSaving(true);
        const refPayload = { ...activeReflections, lesson_plan_id: activePlan.id };
        const { data: existing } = await supabase.from('lesson_plan_reflections').select('id').eq('lesson_plan_id', activePlan.id).maybeSingle();
        if (existing) {
            await supabase.from('lesson_plan_reflections').update(refPayload).eq('id', existing.id);
        } else {
            await supabase.from('lesson_plan_reflections').insert([refPayload]);
        }

        const { data } = await supabase.from('lesson_plans').update({ status: 'Reflection Added' }).eq('id', activePlan.id).select();
        if (data) setActivePlan(data[0]);
        
        await supabase.from('topics').update({ is_completed: true }).eq('id', selectedTopic.id);
        handleSelectChapter(selectedChapter); // Refresh topics
        setIsReflectionMode(false);
        setIsSaving(false);
        alert("Reflection saved. Lesson marked as completed.");
    };

    const toggleStudent = (studentName) => {
        let current = activeReflections.students_struggled ? activeReflections.students_struggled.split(', ').filter(Boolean) : [];
        if (current.includes(studentName)) {
            current = current.filter(n => n !== studentName);
        } else {
            current.push(studentName);
        }
        setActiveReflections({...activeReflections, students_struggled: current.join(', ')});
        handleTextChange();
    };

    const renderField = (label, value, onChange, multiline = true, forceEditable = false) => {
        const isReadOnly = !forceEditable && activePlan && !['Draft', 'AI Generated', 'Teacher Edited', 'Rejected'].includes(activePlan.status);
        return (
        <div className={`bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 flex flex-col gap-2 ${isReadOnly ? 'opacity-60 cursor-not-allowed' : ''}`}>
            <label className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">{label}</label>
            {multiline ? (
                <textarea 
                    value={value || ''}
                    onChange={(e) => { onChange(e.target.value); handleTextChange(); }}
                    placeholder={`Enter ${label.toLowerCase()}...`}
                    className="bg-transparent text-white text-sm focus:outline-none w-full min-h-[80px] resize-y custom-scrollbar disabled:cursor-not-allowed disabled:text-neutral-500"
                    disabled={isReadOnly}
                />
            ) : (
                <input 
                    type="text"
                    value={value || ''}
                    onChange={(e) => { onChange(e.target.value); handleTextChange(); }}
                    placeholder={`Enter ${label.toLowerCase()}...`}
                    className="bg-transparent text-white text-sm focus:outline-none w-full disabled:cursor-not-allowed disabled:text-neutral-500"
                    disabled={isReadOnly}
                />
            )}
        </div>
        );
    };

    if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse font-mono">Loading Pedagogical Engine...</div>;

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-24 relative font-sans">
            
            <div className="flex flex-col gap-1 mb-8">
                <h2 className="text-3xl font-bold text-white tracking-tight">Enterprise Lesson Planner</h2>
                <p className="text-sm text-neutral-400">Syllabus-driven Pedagogical Engine</p>
            </div>

            <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-6 shadow-2xl">
                <div className="flex flex-col gap-6">
                    <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">1. Select Class</p>
                        <div className="flex gap-3 overflow-x-auto custom-scrollbar pb-2">
                            {classes.map(c => (
                                <button 
                                    key={c.id} 
                                    onClick={() => handleSelectClass(c)}
                                    className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${selectedClass?.id === c.id ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/50' : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:border-neutral-700'}`}
                                >
                                    {c.class_name}
                                </button>
                            ))}
                        </div>
                    </div>
                    {selectedClass && (
                        <div>
                            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">2. Select Subject</p>
                            <div className="flex gap-3 overflow-x-auto custom-scrollbar pb-2">
                                {subjects.map(s => (
                                    <button 
                                        key={s} 
                                        onClick={() => handleSelectSubject(s)}
                                        className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${selectedSubject === s ? 'bg-sky-500/20 text-sky-400 border border-sky-500/50' : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:border-neutral-700'}`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {selectedSubject && (
                        <div>
                            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">3. Select Chapter</p>
                            <div className="flex gap-3 overflow-x-auto custom-scrollbar pb-2">
                                {chapters.length === 0 ? <span className="text-neutral-500 text-sm italic">No syllabus found for this subject.</span> : chapters.map(ch => (
                                    <button 
                                        key={ch.id} 
                                        onClick={() => handleSelectChapter(ch)}
                                        className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${selectedChapter?.id === ch.id ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50' : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:border-neutral-700'}`}
                                    >
                                        Ch {ch.chapter_number}: {ch.chapter_name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {selectedChapter && (
                    <motion.div initial={{opacity:0, x:-20}} animate={{opacity:1, x:0}} className="lg:col-span-4 bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-6 shadow-2xl h-fit">
                        <h3 className="text-lg font-semibold text-white mb-4 flex items-center justify-between">
                            <span>Topics</span>
                            <span className="text-xs font-normal text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-full">{topics.filter(t => t.is_completed).length} / {topics.length} Done</span>
                        </h3>
                        <div className="flex flex-col gap-3">
                            {topics.map(t => (
                                <button 
                                    key={t.id} 
                                    onClick={() => handleSelectTopic(t)}
                                    className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between group ${selectedTopic?.id === t.id ? 'bg-neutral-800/50 border-neutral-600' : 'bg-neutral-900/30 border-neutral-800 hover:border-neutral-700'}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`w-2 h-2 rounded-full ${t.is_completed ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]'}`}></div>
                                        <div>
                                            <p className="text-xs text-neutral-500 font-medium mb-1">Topic {t.topic_number}</p>
                                            <p className={`text-sm ${selectedTopic?.id === t.id ? 'text-white' : 'text-neutral-300'}`}>{t.topic_name}</p>
                                        </div>
                                    </div>
                                    <FiChevronRight className={`text-neutral-500 transition-transform ${selectedTopic?.id === t.id ? 'translate-x-1 text-white' : 'group-hover:translate-x-1'}`} />
                                </button>
                            ))}
                        </div>
                    </motion.div>
                )}

                {selectedTopic && activePlan && (
                    <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} className="lg:col-span-8 bg-[#0a0a0a] border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
                        
                        <div className="p-6 md:p-8 border-b border-neutral-800 bg-gradient-to-br from-neutral-900 to-black relative">
                            <div className="flex justify-between items-start z-10 relative">
                                <div>
                                    <h2 className="text-2xl font-bold text-white mb-2">{selectedTopic.topic_name}</h2>
                                    <p className="text-sm text-sky-400">Ch {selectedChapter.chapter_number} • {selectedSubject}</p>
                                </div>
                                <div className={`px-3 py-1.5 rounded-lg border text-xs font-bold uppercase tracking-widest
                                    ${['Approved','Completed','Reflection Added'].includes(activePlan.status) ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 
                                      activePlan.status === 'Submitted' ? 'bg-sky-500/10 border-sky-500/30 text-sky-400' : 
                                      activePlan.status === 'Rejected' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 
                                      'bg-neutral-800 border-neutral-700 text-neutral-300'}`}
                                >
                                    {activePlan.status}
                                </div>
                            </div>
                        </div>

                        <div className="p-6 md:p-8">
                            {isReflectionMode ? (
                                <div className="space-y-6">
                                    <div className="flex items-center gap-3 mb-8 border-b border-emerald-900/30 pb-4">
                                        <FiCheckCircle className="text-emerald-500 w-6 h-6" />
                                        <h3 className="text-xl font-semibold text-emerald-400">Post-Class Reflection</h3>
                                    </div>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        {renderField("Time Taken (mins)", activeReflections.time_taken_mins, (v) => setActiveReflections({...activeReflections, time_taken_mins: v}), false, true)}
                                        {renderField("Were Objectives Achieved? (Yes/No)", activeReflections.objectives_achieved, (v) => setActiveReflections({...activeReflections, objectives_achieved: v}), false, true)}
                                    </div>
                                    
                                    <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 flex flex-col gap-3">
                                        <label className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Students Who Struggled</label>
                                        <div className="flex flex-wrap gap-2">
                                            {students.length === 0 ? (
                                                <span className="text-neutral-500 text-sm italic">No students mapped to this class.</span>
                                            ) : (
                                                students.map(std => {
                                                    const isSelected = activeReflections.students_struggled?.includes(std.full_name);
                                                    return (
                                                        <button
                                                            key={std.id}
                                                            onClick={() => toggleStudent(std.full_name)}
                                                            className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm transition-all
                                                                ${isSelected 
                                                                    ? 'bg-emerald-600 border-emerald-500 text-white' 
                                                                    : 'bg-neutral-900/50 border-neutral-700 text-neutral-400 hover:border-neutral-500 hover:text-neutral-300'
                                                                }`}
                                                        >
                                                            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${isSelected ? 'bg-white text-emerald-600' : 'bg-neutral-800 text-neutral-300'}`}>
                                                                {std.full_name.charAt(0)}
                                                            </div>
                                                            {std.full_name}
                                                        </button>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>

                                    {renderField("Detailed Reflection Notes", activeReflections.reflection_notes, (v) => setActiveReflections({...activeReflections, reflection_notes: v}), true, true)}
                                    
                                    <div className="pt-6">
                                        <button onClick={handleSaveReflection} disabled={isSaving} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-4 rounded-xl font-semibold flex justify-center items-center gap-2 transition-colors">
                                            {isSaving ? 'Processing...' : 'Mark Lesson as Completed'}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-8">
                                    {/* Official Outcomes ReadOnly */}
                                    <div className="bg-sky-500/5 border border-sky-500/20 rounded-xl p-4">
                                        <label className="text-xs font-semibold text-sky-400 uppercase tracking-wider block mb-2">Official Syllabus Outcomes</label>
                                        <p className="text-sm text-neutral-200 whitespace-pre-wrap leading-relaxed">• {getOfficialOutcomes()}</p>
                                    </div>

                                    {/* Custom Outcomes */}
                                    {renderField("Custom Teacher Outcomes (Optional)", activePlan.custom_learning_outcomes, (v) => setActivePlan({...activePlan, custom_learning_outcomes: v}))}

                                    {!activePlan.id && !activeResources.methodology ? (
                                        <div className="border border-dashed border-indigo-500/30 rounded-2xl p-12 flex flex-col items-center justify-center text-center bg-indigo-500/5 mt-8">
                                            <div className="w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(99,102,241,0.2)]">
                                                <FiCpu className="text-indigo-400 w-8 h-8" />
                                            </div>
                                            <h3 className="text-xl font-bold text-white mb-3">Generate Pedagogical Plan</h3>
                                            <p className="text-sm text-indigo-200 max-w-md mx-auto mb-8">Let Groq AI instantly map methodologies, activities, and assessments strictly aligned to the official syllabus outcomes.</p>
                                            <button onClick={generateAIPlan} disabled={isGeneratingAI} className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-xl font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(79,70,229,0.4)] transition-all disabled:opacity-50">
                                                {isGeneratingAI ? <span className="animate-pulse">Synthesizing...</span> : <>Synthesize with AI</>}
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <div>
                                                <h4 className="text-xs font-bold text-sky-400 uppercase tracking-widest mb-4 mt-8">1. Methodology & Resources</h4>
                                                <div className="space-y-4">
                                                    {renderField("Teaching Methodology", activeResources.methodology, (v) => setActiveResources({...activeResources, methodology: v}))}
                                                    {renderField("Teaching Resources", activeResources.teaching_resources, (v) => setActiveResources({...activeResources, teaching_resources: v}))}
                                                    {renderField("Teacher Preparation", activeResources.teacher_preparation, (v) => setActiveResources({...activeResources, teacher_preparation: v}))}
                                                </div>
                                            </div>

                                            <div>
                                                <h4 className="text-xs font-bold text-sky-400 uppercase tracking-widest mb-4">2. Class Execution</h4>
                                                <div className="space-y-4">
                                                    {renderField("Intro Activity (Hook)", activeResources.introduction_activity, (v) => setActiveResources({...activeResources, introduction_activity: v}))}
                                                    {renderField("Teacher Activity", activeResources.teacher_activity, (v) => setActiveResources({...activeResources, teacher_activity: v}))}
                                                    {renderField("Student Activity", activeResources.student_activity, (v) => setActiveResources({...activeResources, student_activity: v}))}
                                                </div>
                                            </div>

                                            <div>
                                                <h4 className="text-xs font-bold text-sky-400 uppercase tracking-widest mb-4">3. Assessment & Differentiation</h4>
                                                <div className="space-y-4">
                                                    {renderField("Critical Thinking", activeAssessments.critical_thinking_questions, (v) => setActiveAssessments({...activeAssessments, critical_thinking_questions: v}))}
                                                    {renderField("Assessment Strategy", activeAssessments.assessment_strategy, (v) => setActiveAssessments({...activeAssessments, assessment_strategy: v}))}
                                                    {renderField("Exit Ticket", activeAssessments.exit_ticket, (v) => setActiveAssessments({...activeAssessments, exit_ticket: v}))}
                                                    {renderField("Differentiated Instruction", activeAssessments.differentiated_instruction, (v) => setActiveAssessments({...activeAssessments, differentiated_instruction: v}))}
                                                    {renderField("Homework / Extension", activeHomework.homework_text, (v) => setActiveHomework({...activeHomework, homework_text: v}))}
                                                </div>
                                            </div>
                                        </>
                                    )}

                                    <div className="pt-6 border-t border-neutral-800 flex gap-4 mt-8">
                                        {!['Completed', 'Reflection Added'].includes(activePlan.status) && (
                                            <>
                                                <button onClick={() => handleSave()} disabled={isSaving} className="flex-1 bg-neutral-800 hover:bg-neutral-700 text-white py-3 rounded-xl font-medium transition-colors">
                                                    Save
                                                </button>
                                                {activePlan.status !== 'Submitted' && activePlan.status !== 'Approved' && (
                                                    <button 
                                                        onClick={() => handleSave('Submitted')} 
                                                        disabled={isSaving} 
                                                        className={`flex-1 text-white py-3 rounded-xl font-semibold transition-colors ${activePlan.status === 'Rejected' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-indigo-600 hover:bg-indigo-500'}`}
                                                    >
                                                        {activePlan.status === 'Rejected' ? 'Re-Submit to HOD' : 'Submit to HOD'}
                                                    </button>
                                                )}
                                            </>
                                        )}
                                        {['Approved', 'Completed', 'Reflection Added', 'Submitted', 'Scheduled', 'In Progress'].includes(activePlan.status) && activePlan.id && (
                                            <button onClick={() => setIsReflectionMode(true)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-semibold flex justify-center items-center gap-2 transition-colors">
                                                <FiEdit3 /> Add Class Reflection
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
};

export default LessonPlanner;