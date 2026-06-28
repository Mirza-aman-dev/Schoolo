import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiBook, FiClock, FiCheckCircle, FiEdit3, FiUploadCloud, FiCpu, FiTrash2 } from 'react-icons/fi';

// Helper to get the Monday of the current week
const getMonday = (d) => {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.setDate(diff)).toISOString().split('T')[0];
};

const LessonPlanner = () => {
    const { currentUser } = useAuth();
    const formRef = useRef(null); // Added ref to enforce HTML validation

    const [isLoading, setIsLoading] = useState(true);
    const [taughtSubjects, setTaughtSubjects] = useState([]);
    const [selectedSubjectId, setSelectedSubjectId] = useState(null);
    const [lessonPlans, setLessonPlans] = useState([]);

    // --- MODAL & CRUD STATE ---
    const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
    const [editingPlanId, setEditingPlanId] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);

    const [planForm, setPlanForm] = useState({
        week_start_date: getMonday(new Date()),
        topic: '',
        learning_outcomes: '',
        e_learning_assets: ''
    });

    useEffect(() => {
        fetchBaseData();
    }, [currentUser]);

    const fetchBaseData = async () => {
        setIsLoading(true);
        const { data: subjects } = await supabase
            .from('class_subjects')
            .select('id, subject_name, classes(class_name)')
            .eq('subject_teacher_id', currentUser.id);

        if (subjects && subjects.length > 0) {
            setTaughtSubjects(subjects);
            setSelectedSubjectId(subjects[0].id);
        }
        setIsLoading(false);
    };

    useEffect(() => {
        if (selectedSubjectId) {
            fetchPlansForSubject(selectedSubjectId);
        }
    }, [selectedSubjectId]);

    const fetchPlansForSubject = async (subjectId) => {
        const { data } = await supabase
            .from('lesson_plans')
            .select('*')
            .eq('class_subject_id', subjectId)
            .order('week_start_date', { ascending: false });

        setLessonPlans(data || []);
    };

    // --- CRUD: OPEN MODAL (CREATE OR EDIT) ---
    const openModalForCreate = () => {
        setEditingPlanId(null);
        setPlanForm({ week_start_date: getMonday(new Date()), topic: '', learning_outcomes: '', e_learning_assets: '' });
        setIsPlanModalOpen(true);
    };

    const openModalForEdit = (plan) => {
        setEditingPlanId(plan.id);
        setPlanForm({
            week_start_date: plan.week_start_date,
            topic: plan.topic,
            learning_outcomes: plan.learning_outcomes,
            e_learning_assets: plan.e_learning_assets || ''
        });
        setIsPlanModalOpen(true);
    };

    const closeModal = () => {
        setIsPlanModalOpen(false);
        setEditingPlanId(null);
        setPlanForm({ week_start_date: getMonday(new Date()), topic: '', learning_outcomes: '', e_learning_assets: '' });
    };

    // --- CRUD: STRICT FORM VALIDATION & UPSERT ---
    const handleSaveAction = async (e, submitToHM = false) => {
        e.preventDefault();

        // STRICT VALIDATION: Check if required fields (Date, Topic, Outcomes) are filled
        if (formRef.current && !formRef.current.reportValidity()) {
            return; // Stops execution and highlights the empty required field
        }

        setIsSubmitting(true);

        const status = submitToHM ? 'Submitted' : 'Draft';
        const payload = {
            school_id: currentUser.school_id,
            class_subject_id: selectedSubjectId,
            teacher_id: currentUser.id,
            week_start_date: planForm.week_start_date,
            topic: planForm.topic,
            learning_outcomes: planForm.learning_outcomes,
            e_learning_assets: planForm.e_learning_assets,
            status: status
        };

        if (editingPlanId) {
            // UPDATE EXISTING PLAN
            const { data, error } = await supabase.from('lesson_plans').update(payload).eq('id', editingPlanId).select();
            if (!error) {
                setLessonPlans(prev => prev.map(p => p.id === editingPlanId ? data[0] : p));
                closeModal();
            } else {
                alert("Error updating plan: " + error.message);
            }
        } else {
            // CREATE NEW PLAN
            const { data, error } = await supabase.from('lesson_plans').insert([payload]).select();
            if (!error) {
                setLessonPlans([data[0], ...lessonPlans]);
                closeModal();
            } else {
                alert("Error creating plan: " + error.message);
            }
        }
        setIsSubmitting(false);
    };

    // --- CRUD: SECURE DELETE ---
    const handleDeletePlan = async (planId) => {
        const isConfirmed = window.confirm("Are you sure you want to delete this lesson plan? This action cannot be undone.");
        if (!isConfirmed) return;

        const { error } = await supabase.from('lesson_plans').delete().eq('id', planId);

        if (!error) {
            setLessonPlans(prev => prev.filter(p => p.id !== planId));
        } else {
            alert("Failed to delete plan: " + error.message);
        }
    };

    // --- AI GENERATION ---
    const handleAIGenerate = () => {
        if (!planForm.topic.trim()) {
            alert("Please enter a Topic/Chapter first so the AI knows what to generate.");
            return;
        }
        setIsGeneratingAI(true);
        setTimeout(() => {
            setPlanForm(prev => ({
                ...prev,
                learning_outcomes: `By the end of this module, students will be able to:\n1. Understand the core principles of ${prev.topic}.\n2. Apply computational thinking to solve real-world STEM problems related to this topic.\n3. Complete the interactive e-learning simulation with a minimum 80% accuracy score.`
            }));
            setIsGeneratingAI(false);
        }, 1500);
    };

    // --- SUBMIT DRAFT TO HM DIRECTLY FROM TIMELINE ---
    const handleSubmitToHM = async (planId) => {
        const { error } = await supabase.from('lesson_plans').update({ status: 'Submitted' }).eq('id', planId);
        if (!error) {
            setLessonPlans(prev => prev.map(p => p.id === planId ? { ...p, status: 'Submitted' } : p));
        }
    };

    if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Loading Planner Engine...</div>;
    if (taughtSubjects.length === 0) return <div className="p-12 text-center text-neutral-500">You are not mapped to any subjects yet.</div>;

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-12 relative">

            {/* HEADER & SUBJECT SELECTOR */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4 bg-[#0a0a0a] p-6 rounded-2xl border border-neutral-800 shadow-2xl">
                <div>
                    <h2 className="text-2xl font-light text-white mb-2">Smart Lesson Planner</h2>
                    <p className="text-sm text-neutral-500">Draft your weekly STEM modules, align objectives via AI, and submit for HM approval.</p>
                </div>

                <div className="w-full md:w-auto flex flex-col md:flex-row gap-4 items-center">
                    <div className="flex flex-col space-y-1 w-full md:w-64">
                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Select Class & Subject</label>
                        <select
                            value={selectedSubjectId}
                            onChange={(e) => setSelectedSubjectId(e.target.value)}
                            className="bg-neutral-900 border border-neutral-700 text-white text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-cyan-500"
                        >
                            {taughtSubjects.map(sub => (
                                <option key={sub.id} value={sub.id}>Class {sub.classes.class_name} • {sub.subject_name}</option>
                            ))}
                        </select>
                    </div>

                    <button
                        onClick={openModalForCreate}
                        className="bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-all shadow-[0_0_15px_rgba(6,182,212,0.3)] w-full md:w-auto h-fit flex items-center gap-2"
                    >
                        <FiEdit3 className="w-4 h-4" /> Draft New Plan
                    </button>
                </div>
            </div>

            {/* --- CREATE / EDIT PLAN MODAL --- */}
            <AnimatePresence>
                {isPlanModalOpen && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto py-10">
                        <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden my-auto">
                            <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-cyan-950/20">
                                <h2 className="text-lg font-medium text-cyan-400 flex items-center gap-2">
                                    <FiBook className="w-5 h-5" /> {editingPlanId ? 'Edit Module Blueprint' : 'New Module Blueprint'}
                                </h2>
                                <button onClick={closeModal} className="text-neutral-500 hover:text-white"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                            </div>

                            {/* Added ref to the form to capture native HTML5 Validation */}
                            <form ref={formRef} className="p-6 space-y-6">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Week Starting (Monday)</label>
                                        <input type="date" required value={planForm.week_start_date} onChange={e => setPlanForm({ ...planForm, week_start_date: e.target.value })} className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500 [color-scheme:dark]" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Topic / Chapter *</label>
                                        <input type="text" required value={planForm.topic} onChange={e => setPlanForm({ ...planForm, topic: e.target.value })} placeholder="e.g. Advanced Robotics" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500" />
                                    </div>
                                </div>

                                <div className="space-y-2 relative">
                                    <div className="flex justify-between items-end">
                                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Learning Outcomes *</label>
                                        <button
                                            type="button"
                                            onClick={handleAIGenerate}
                                            disabled={isGeneratingAI}
                                            className="text-[10px] bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white px-3 py-1 rounded flex items-center gap-1.5 shadow-[0_0_10px_rgba(139,92,246,0.3)] disabled:opacity-50"
                                        >
                                            {isGeneratingAI ? <span className="animate-pulse">Generating...</span> : <><FiCpu /> Auto-Write via Groq AI</>}
                                        </button>
                                    </div>
                                    <textarea required value={planForm.learning_outcomes} onChange={e => setPlanForm({ ...planForm, learning_outcomes: e.target.value })} placeholder="Describe what the students will achieve..." rows="4" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-cyan-500 resize-none"></textarea>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">E-Learning Asset Links <span className="text-neutral-600 lowercase tracking-normal">(Optional)</span></label>
                                    <input type="text" value={planForm.e_learning_assets} onChange={e => setPlanForm({ ...planForm, e_learning_assets: e.target.value })} placeholder="Paste Simulator links or PDF URLs..." className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500 font-mono" />
                                </div>

                                <div className="pt-4 flex justify-between items-center border-t border-neutral-800">
                                    <span className="text-[10px] text-neutral-500 hidden sm:block">Drafts can be edited later.</span>
                                    <div className="flex gap-3 w-full sm:w-auto">
                                        <button type="button" onClick={(e) => handleSaveAction(e, false)} disabled={isSubmitting} className="flex-1 sm:flex-none bg-neutral-800 hover:bg-neutral-700 text-white px-6 py-2.5 rounded-md text-sm font-medium transition-colors border border-neutral-700 disabled:opacity-50">
                                            Save as Draft
                                        </button>
                                        <button type="button" onClick={(e) => handleSaveAction(e, true)} disabled={isSubmitting} className="flex-1 sm:flex-none bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-2.5 rounded-md text-sm font-medium transition-colors shadow-[0_0_15px_rgba(6,182,212,0.3)] disabled:opacity-50 flex justify-center items-center gap-2">
                                            <FiUploadCloud /> {editingPlanId ? 'Update & Submit' : 'Submit to HM'}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* --- LESSON PLAN TIMELINE --- */}
            <div className="space-y-4">
                {lessonPlans.length === 0 ? (
                    <div className="bg-neutral-900/30 border border-dashed border-neutral-700 rounded-2xl p-16 text-center flex flex-col items-center">
                        <FiBook className="w-10 h-10 text-neutral-600 mb-4" />
                        <h3 className="text-lg font-medium text-white mb-1">No Lesson Plans Yet</h3>
                        <p className="text-sm text-neutral-500">Draft your first module blueprint for this subject to build your syllabus timeline.</p>
                    </div>
                ) : (
                    lessonPlans.map(plan => {
                        let statusColor = 'text-neutral-400 bg-neutral-500/10 border-neutral-500/20';
                        if (plan.status === 'Submitted') statusColor = 'text-blue-400 bg-blue-500/10 border-blue-500/20';
                        if (plan.status === 'Approved') statusColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
                        if (plan.status === 'Needs Revision') statusColor = 'text-rose-400 bg-rose-500/10 border-rose-500/20';

                        return (
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={plan.id} className="bg-[#0a0a0a] border border-neutral-800 rounded-xl p-6 relative overflow-hidden group">
                                <div className={`absolute left-0 top-0 bottom-0 w-1 ${plan.status === 'Draft' ? 'bg-neutral-700' :
                                        plan.status === 'Submitted' ? 'bg-blue-500' :
                                            plan.status === 'Approved' ? 'bg-emerald-500' : 'bg-rose-500'
                                    }`}></div>

                                <div className="flex flex-col md:flex-row justify-between items-start gap-6">

                                    {/* Left Data */}
                                    <div className="flex-1 space-y-3 w-full">
                                        <div className="flex items-center gap-3">
                                            <span className="text-sm font-mono text-cyan-400 bg-cyan-950/30 px-2.5 py-1 rounded border border-cyan-900/50 flex items-center gap-1.5">
                                                <FiClock className="w-3 h-3" /> Week of {plan.week_start_date}
                                            </span>
                                            <span className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border ${statusColor}`}>
                                                {plan.status}
                                            </span>
                                        </div>

                                        <h3 className="text-xl font-medium text-white">{plan.topic}</h3>

                                        <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
                                            <h4 className="text-[10px] uppercase tracking-widest text-neutral-500 mb-2">Learning Outcomes</h4>
                                            <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">{plan.learning_outcomes}</p>
                                        </div>

                                        {plan.e_learning_assets && (
                                            <div className="text-xs flex flex-col sm:flex-row sm:items-center gap-2 text-neutral-400 bg-neutral-900 px-3 py-2 rounded-lg border border-neutral-800 w-fit">
                                                <span className="font-semibold text-neutral-500 uppercase tracking-wider text-[10px]">Assets:</span>
                                                <a href={plan.e_learning_assets} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline truncate max-w-xs block font-mono">
                                                    {plan.e_learning_assets}
                                                </a>
                                            </div>
                                        )}

                                        {plan.hm_feedback && (
                                            <div className={`mt-4 p-3 rounded-lg text-sm border ${plan.status === 'Needs Revision'
                                                    ? 'bg-rose-950/20 border-rose-900/30'
                                                    : 'bg-emerald-950/10 border-emerald-900/20'
                                                }`}>
                                                <strong className={`${plan.status === 'Needs Revision' ? 'text-rose-400' : 'text-emerald-500'} text-[10px] uppercase tracking-wider block mb-1`}>
                                                    Head Master Remarks:
                                                </strong>
                                                <span className="text-neutral-300">{plan.hm_feedback}</span>
                                            </div>
                                        )}

                                        {plan.hm_feedback && (
                                            <div className="mt-4 p-3 bg-rose-950/20 border border-rose-900/30 rounded-lg text-sm">
                                                <strong className="text-rose-400 text-[10px] uppercase tracking-wider block mb-1">Head Master Feedback:</strong>
                                                <span className="text-rose-200">{plan.hm_feedback}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Right Actions - Unlocked for Draft, Submitted, and Needs Revision */}
                                    <div className="flex flex-row md:flex-col gap-2 w-full md:w-48 shrink-0">
                                        {plan.status !== 'Approved' ? (
                                            <>
                                                <div className="flex gap-2 w-full">
                                                    <button onClick={() => openModalForEdit(plan)} className="flex-1 text-xs bg-neutral-900 border border-neutral-700 hover:bg-neutral-800 text-white px-4 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2">
                                                        <FiEdit3 /> Edit
                                                    </button>
                                                    <button onClick={() => handleDeletePlan(plan.id)} title="Delete Plan" className="text-xs bg-rose-950/30 border border-rose-900/50 hover:bg-rose-900/50 text-rose-400 px-3 py-2.5 rounded-lg transition-colors flex items-center justify-center">
                                                        <FiTrash2 className="w-4 h-4" />
                                                    </button>
                                                </div>

                                                {/* Only show "Submit to HM" if it's not already submitted */}
                                                {plan.status !== 'Submitted' ? (
                                                    <button onClick={() => handleSubmitToHM(plan.id)} className="w-full text-xs bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/20">
                                                        <FiUploadCloud /> Submit to HM
                                                    </button>
                                                ) : (
                                                    <div className="text-blue-400 text-xs text-center p-3 bg-blue-950/10 rounded-lg border border-blue-900/20 w-full flex items-center justify-center gap-2">
                                                        <FiClock /> Awaiting HM Review
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <div className="text-emerald-500 flex flex-col items-center justify-center p-4 bg-emerald-950/10 rounded-lg border border-emerald-900/20 w-full h-full min-h-[100px]">
                                                <FiCheckCircle className="w-8 h-8 mb-2" />
                                                <span className="text-xs font-medium text-center">Approved &<br />Locked</span>
                                            </div>
                                        )}
                                    </div>

                                </div>
                            </motion.div>
                        );
                    })
                )}
            </div>

        </div>
    );
};

export default LessonPlanner;