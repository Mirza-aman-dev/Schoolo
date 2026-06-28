import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiUserX, FiShieldOff, FiCheck, FiX, FiCpu, FiStar, FiFileText, FiBookOpen, FiMessageSquare } from 'react-icons/fi';

// --- EXPLY AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const generateFacultyDiagnostic = async (teacherName, dataMatrix) => {
  const systemInstructionText = `
You are 'Exply AI', an elite educational intelligence analytics engine.
Your purpose is to synthesize a faculty member's operational data into a holistic, highly impressive 3-4 sentence executive overview for the Head Master.
Focus areas: Role responsibilities, lesson plan submission consistency/approval rates, attendance/leave tracking, and overall operational reliability. 
Tone: Definitive, highly professional, analytical, objective, and deeply insightful. Highlight strengths and percentages.
Rules:
1. Address the faculty member specifically by name (${teacherName}).
2. Do NOT use markdown syntax (no bold text, no bullet points, no asterisks, no hashes). Output plain text only.
3. Keep the briefing highly impactful and strictly under 70 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Synthesize the live metric envelope for faculty ${teacherName}:
  ${JSON.stringify(dataMatrix, null, 2)}`;

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: systemInstructionText },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.5,
        max_tokens: 200
      })
    });

    if (!res.ok) throw new Error(`Exply AI Failure: ${res.status}`);
    const responseData = await res.json();
    return responseData?.choices?.[0]?.message?.content || "Ecosystem parameter tracing nominal. Faculty benchmarks tracking as anticipated.";
  } catch (error) {
    console.error("Exply AI Pipeline Error:", error);
    return `Holistic synthesis matrix offline. Telemetry confirms a baseline record of ${dataMatrix.totalLessonPlansSubmitted} lesson plans and ${dataMatrix.totalLeaveRequests} leave requests.`;
  }
};

// Helper to generate a secure 8-character password
const generateSecurePassword = () => {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$";
  return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

const HMTeachers = () => {
  const { currentUser } = useAuth();
  
  const [teachers, setTeachers] = useState([]);
  const [classMap, setClassMap] = useState({}); // Maps teacher_id to class_name
  const [isLoading, setIsLoading] = useState(true);
  
  // Registration Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ full_name: '', email: '', subject: '' });
  const [newCredentials, setNewCredentials] = useState(null);

  // --- 360 FACULTY DOSSIER STATE ---
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [teacherLeaves, setTeacherLeaves] = useState([]);
  const [teacherLessonPlans, setTeacherLessonPlans] = useState([]); 
  const [planFeedback, setPlanFeedback] = useState({}); 
  
  const [isDossierLoading, setIsDossierLoading] = useState(false);
  const [isActionProcessing, setIsActionProcessing] = useState(false);

  // Exply AI Typewriter State & Ref
  const [aiDossierText, setAiDossierText] = useState("");
  const typewriterIntervalRef = useRef(null);

  useEffect(() => {
    if (currentUser?.school_id) {
      fetchTeachersAndClasses();
    }
    // Cleanup interval on unmount
    return () => {
        if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
    };
  }, [currentUser]);

  const fetchTeachersAndClasses = async () => {
    setIsLoading(true);
    
    // 1. Fetch Teachers
    const { data: teacherData, error: teacherError } = await supabase
      .from('teachers')
      .select('*')
      .eq('school_id', currentUser.school_id)
      .order('created_at', { ascending: false });

    // 2. Fetch Classes to map Class Teachers
    const { data: classData } = await supabase
      .from('classes')
      .select('id, class_name, class_teacher_id')
      .eq('school_id', currentUser.school_id)
      .not('class_teacher_id', 'is', null);

    if (!teacherError && teacherData) {
      setTeachers(teacherData);
      
      const mapping = {};
      classData?.forEach(c => {
        mapping[c.class_teacher_id] = { id: c.id, name: c.class_name };
      });
      setClassMap(mapping);
    }
    setIsLoading(false);
  };

  const triggerTypewriter = (text) => {
      if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
      let currentText = "";
      let currentIndex = 0;
      setAiDossierText(""); 
      
      typewriterIntervalRef.current = setInterval(() => {
          if (currentIndex < text.length) {
              currentText += text[currentIndex];
              setAiDossierText(currentText);
              currentIndex++;
          } else {
              clearInterval(typewriterIntervalRef.current);
          }
      }, 15);
  };

  const closeDossier = () => {
      setSelectedTeacher(null);
      if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
  };

  // --- TEACHER CREATION ---
  const handleInputChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleRegisterTeacher = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const generatedEmployeeId = `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
    const generatedPassword = generateSecurePassword();
    const generatedUsername = formData.email.toLowerCase().trim();

    const { data, error } = await supabase.from('teachers').insert([{
        school_id: currentUser.school_id,
        full_name: formData.full_name,
        email: generatedUsername,
        subject: formData.subject,
        employee_id: generatedEmployeeId,
        access_password: generatedPassword,
        status: 'Active'
    }]).select();

    if (error) {
      alert(`Registration failed: ${error.message}`);
    } else {
      setTeachers([data[0], ...teachers]);
      setNewCredentials({
        name: formData.full_name, username: generatedUsername, password: generatedPassword, employeeId: generatedEmployeeId
      });
      setIsModalOpen(false);
      setFormData({ full_name: '', email: '', subject: '' });
    }
    setIsSubmitting(false);
  };

  // --- 360 DOSSIER LOGIC ---
  const openTeacherDossier = async (teacher) => {
    setSelectedTeacher(teacher);
    setIsDossierLoading(true);
    setAiDossierText("Exply AI is evaluating holistic faculty parameters and assembling telemetry...");
    setPlanFeedback({});

    // Fetch leaves and plans simultaneously
    const [leavesRes, plansRes] = await Promise.all([
        supabase.from('teacher_leaves').select('*').eq('teacher_id', teacher.id).order('created_at', { ascending: false }),
        supabase.from('lesson_plans').select('*, class_subjects(subject_name, classes(class_name))').eq('teacher_id', teacher.id).neq('status', 'Draft').order('week_start_date', { ascending: false })
    ]);

    const leaves = leavesRes.data || [];
    const plans = plansRes.data || [];

    setTeacherLeaves(leaves);
    setTeacherLessonPlans(plans);

    // Prepare data for Exply AI
    const totalPlans = plans.length;
    const approvedPlans = plans.filter(p => p.status === 'Approved').length;
    const planApprovalRate = totalPlans > 0 ? Math.round((approvedPlans / totalPlans) * 100) : 100;
    
    const totalLeaves = leaves.length;
    const pendingLeaves = leaves.filter(l => l.status === 'Pending').length;
    const assignedClass = classMap[teacher.id]?.name;

    const diagnosticInput = {
        role: assignedClass ? `Class Teacher for ${assignedClass}` : "Subject Expert",
        primarySubject: teacher.subject,
        accountStatus: teacher.status,
        lessonPlanApprovalRate: `${planApprovalRate}%`,
        totalLessonPlansSubmitted: totalPlans,
        pendingLessonPlansToReview: plans.filter(p => p.status === 'Submitted').length,
        totalLeaveRequests: totalLeaves,
        pendingLeaveRequests: pendingLeaves
    };

    setIsDossierLoading(false);

    // Trigger asynchronous background intelligence pipeline
    generateFacultyDiagnostic(teacher.full_name, diagnosticInput).then(aiBriefing => {
        triggerTypewriter(aiBriefing);
    });
  };

  // --- LEAVE ACTIONS ---
  const handleLeaveAction = async (leaveId, newStatus) => {
    const { error } = await supabase.from('teacher_leaves').update({ status: newStatus }).eq('id', leaveId);
    if (!error) {
      setTeacherLeaves(prev => prev.map(l => l.id === leaveId ? { ...l, status: newStatus } : l));
    } else {
      alert("Failed to update leave status: " + error.message);
    }
  };

  // --- LESSON PLAN ACTIONS ---
  const handlePlanAction = async (planId, newStatus) => {
    const feedback = planFeedback[planId] || '';
    if (newStatus === 'Needs Revision' && !feedback.trim()) {
      alert("Please provide specific feedback regarding what needs to be revised.");
      return;
    }
    
    setIsActionProcessing(true);
    const { error } = await supabase
        .from('lesson_plans')
        .update({ 
            status: newStatus, 
            hm_feedback: newStatus === 'Approved' ? null : feedback 
        })
        .eq('id', planId);

    if (!error) {
        setTeacherLessonPlans(prev => prev.map(p => 
            p.id === planId ? { ...p, status: newStatus, hm_feedback: newStatus === 'Approved' ? null : feedback } : p
        ));
        if (newStatus === 'Approved') {
            setPlanFeedback(prev => ({...prev, [planId]: ''}));
        }
    } else {
        alert("Failed to review lesson plan: " + error.message);
    }
    setIsActionProcessing(false);
  };

  // --- ROLE ACTIONS ---
  const handleRevokeClassTeacher = async () => {
    if (!window.confirm(`Are you sure you want to revoke Class Teacher status from ${selectedTeacher.full_name}?`)) return;
    setIsActionProcessing(true);
    
    const classInfo = classMap[selectedTeacher.id];
    const { error } = await supabase.from('classes').update({ class_teacher_id: null }).eq('id', classInfo.id);
    
    if (!error) {
      const newMap = { ...classMap };
      delete newMap[selectedTeacher.id];
      setClassMap(newMap);
      alert("Class Teacher role revoked successfully.");
    }
    setIsActionProcessing(false);
  };

  const handleToggleAccountStatus = async () => {
    const newStatus = selectedTeacher.status === 'Suspended' ? 'Active' : 'Suspended';
    if (!window.confirm(`Are you sure you want to change this account status to ${newStatus}? ${newStatus === 'Suspended' ? 'They will lose login access immediately.' : ''}`)) return;
    
    setIsActionProcessing(true);
    const { error } = await supabase.from('teachers').update({ status: newStatus }).eq('id', selectedTeacher.id);
    
    if (!error) {
      setTeachers(prev => prev.map(t => t.id === selectedTeacher.id ? { ...t, status: newStatus } : t));
      setSelectedTeacher(prev => ({ ...prev, status: newStatus }));
      
      // If suspending, also revoke class teacher automatically for safety
      if (newStatus === 'Suspended' && classMap[selectedTeacher.id]) {
        await supabase.from('classes').update({ class_teacher_id: null }).eq('id', classMap[selectedTeacher.id].id);
        const newMap = { ...classMap };
        delete newMap[selectedTeacher.id];
        setClassMap(newMap);
      }
    }
    setIsActionProcessing(false);
  };

  const copyToClipboard = (text) => navigator.clipboard.writeText(text);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 relative">
      
      <div className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-2xl font-light text-white mb-1">Faculty Provisioning</h2>
          <p className="text-sm text-neutral-500">Create accounts, manage roles, and review faculty dossiers.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)} 
          className="bg-emerald-500 hover:bg-emerald-400 text-black px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-[0_0_15px_rgba(16,185,129,0.2)] flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
          Provision New Teacher
        </button>
      </div>

      {/* --- 360 FACULTY DOSSIER SLIDE-OUT --- */}
      <AnimatePresence>
        {selectedTeacher && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[55] flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="w-full max-w-md bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              
              {/* Header */}
              <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-neutral-900/30">
                <div className="flex gap-4 items-center">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold border shadow-inner ${selectedTeacher.status === 'Suspended' ? 'bg-rose-950/50 text-rose-500 border-rose-900' : 'bg-emerald-950/50 text-emerald-500 border-emerald-900'}`}>
                    {selectedTeacher.full_name.charAt(0)}
                  </div>
                  <div>
                    <h2 className="text-lg font-medium text-white flex items-center gap-2">
                        {selectedTeacher.full_name}
                        {selectedTeacher.status === 'Suspended' && <span className="bg-rose-900/40 text-rose-400 text-[9px] px-1.5 py-0.5 rounded border border-rose-800/50 uppercase tracking-wider">Suspended</span>}
                    </h2>
                    <p className="text-xs text-neutral-400 font-mono mt-0.5">{selectedTeacher.employee_id} | {selectedTeacher.subject}</p>
                  </div>
                </div>
                <button onClick={closeDossier} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full transition-colors"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto bg-[#050505] p-6 space-y-8">
                
                {/* Exply AI Dossier Box */}
                <div className="bg-gradient-to-r from-blue-950/20 to-black border border-blue-900/30 rounded-2xl p-5 relative overflow-hidden shadow-lg">
                    <div className="absolute right-0 top-0 p-4 opacity-10"><FiCpu size={40} className="text-blue-400" /></div>
                    <h3 className="text-[10px] font-semibold text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                        <FiCpu className="w-3 h-3" /> Exply AI Diagnostic
                        {aiDossierText.includes("evaluating holistic") && (
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse ml-1" />
                        )}
                    </h3>
                    <p className={`text-xs leading-relaxed font-light ${aiDossierText.includes("evaluating holistic") ? "text-blue-300 animate-pulse" : "text-neutral-200"}`}>
                        {aiDossierText}
                        {!aiDossierText.includes("evaluating holistic") && aiDossierText.length > 0 && <span className="inline-block w-1 h-3 ml-0.5 bg-blue-400 animate-pulse align-middle" />}
                    </p>
                </div>

                {/* Role & Access Management */}
                <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest border-b border-neutral-800 pb-2">Access & Roles</h3>
                    
                    {/* Class Teacher Block */}
                    {classMap[selectedTeacher.id] ? (
                        <div className="bg-emerald-950/10 border border-emerald-900/20 rounded-xl p-4 flex items-center justify-between">
                            <div>
                                <div className="text-xs text-emerald-500 font-medium flex items-center gap-1.5"><FiStar /> Class Teacher</div>
                                <div className="text-sm text-white mt-0.5">Class {classMap[selectedTeacher.id].name}</div>
                            </div>
                            <button onClick={handleRevokeClassTeacher} disabled={isActionProcessing} className="text-[10px] bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 border border-rose-900/50 px-3 py-1.5 rounded transition-colors disabled:opacity-50">Revoke Role</button>
                        </div>
                    ) : (
                        <div className="bg-neutral-900/20 border border-neutral-800 rounded-xl p-4 text-xs text-neutral-500">
                            Not assigned as a Class Teacher. (Assign via Class Engine).
                        </div>
                    )}

                    {/* Account Suspension Block */}
                    <button 
                        onClick={handleToggleAccountStatus} 
                        disabled={isActionProcessing}
                        className={`w-full p-4 rounded-xl border flex items-center justify-between transition-colors disabled:opacity-50 ${selectedTeacher.status === 'Suspended' ? 'bg-emerald-950/10 border-emerald-900/30 text-emerald-400 hover:bg-emerald-900/20' : 'bg-rose-950/10 border-rose-900/30 text-rose-400 hover:bg-rose-900/20'}`}
                    >
                        <div className="flex items-center gap-2 text-sm font-medium">
                            {selectedTeacher.status === 'Suspended' ? <FiCheck /> : <FiShieldOff />}
                            {selectedTeacher.status === 'Suspended' ? 'Restore Account Access' : 'Suspend Account'}
                        </div>
                        <span className="text-[10px] uppercase tracking-wider">{selectedTeacher.status === 'Suspended' ? 'Activate' : 'Deactivate'}</span>
                    </button>
                </div>

                {/* --- LESSON PLAN SUBMISSIONS --- */}
                <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest border-b border-neutral-800 pb-2 flex justify-between items-end">
                        Lesson Plan Submissions
                        <span className="text-[9px] bg-neutral-800 px-2 py-0.5 rounded text-neutral-400">{teacherLessonPlans.length} Records</span>
                    </h3>

                    {teacherLessonPlans.length === 0 ? (
                        <p className="text-xs text-neutral-500 text-center py-4 bg-neutral-900/20 rounded-xl border border-neutral-800/50">No module blueprints submitted yet.</p>
                    ) : (
                        <div className="space-y-4">
                            {teacherLessonPlans.map(plan => (
                                <div key={plan.id} className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-4 relative overflow-hidden group">
                                    <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                                        plan.status === 'Submitted' ? 'bg-blue-500' : 
                                        plan.status === 'Approved' ? 'bg-emerald-500' : 'bg-rose-500'
                                    }`}></div>
                                    
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="text-xs font-medium text-cyan-400 flex items-center gap-1.5"><FiBookOpen /> Week of {plan.week_start_date}</div>
                                        <div className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border ${
                                            plan.status === 'Submitted' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 
                                            plan.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 
                                            'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                        }`}>
                                            {plan.status === 'Needs Revision' ? 'Revision Requested' : plan.status}
                                        </div>
                                    </div>

                                    <h4 className="text-sm font-medium text-white mb-0.5">{plan.topic}</h4>
                                    <p className="text-[10px] text-neutral-500 mb-3 uppercase tracking-wider">
                                        Class {plan.class_subjects?.classes?.class_name} • {plan.class_subjects?.subject_name}
                                    </p>
                                    
                                    <div className="text-xs text-neutral-400 bg-[#050505] p-3 rounded-lg border border-neutral-800/80 mb-3 line-clamp-3 hover:line-clamp-none transition-all">
                                        <strong className="text-neutral-500 block mb-1">Learning Outcomes:</strong>
                                        {plan.learning_outcomes}
                                    </div>

                                    {plan.e_learning_assets && (
                                      <a href={plan.e_learning_assets} target="_blank" rel="noreferrer" className="text-[10px] text-blue-400 hover:underline truncate block font-mono mb-3 bg-blue-950/20 px-2 py-1.5 rounded border border-blue-900/30">
                                        Asset: {plan.e_learning_assets}
                                      </a>
                                    )}

                                    {/* Evaluation Controls */}
                                    {plan.status === 'Submitted' && (
                                        <div className="space-y-3 bg-neutral-900/50 p-3 rounded-lg border border-neutral-800">
                                            <div className="relative">
                                                <FiMessageSquare className="absolute left-3 top-2.5 text-neutral-500 w-3 h-3" />
                                                <input 
                                                    type="text"
                                                    value={planFeedback[plan.id] || ''} 
                                                    onChange={e => setPlanFeedback({...planFeedback, [plan.id]: e.target.value})}
                                                    placeholder="Required for rejection, optional for approval..."
                                                    className="w-full bg-[#050505] border border-neutral-700 rounded-md pl-8 pr-3 py-2 text-xs text-white focus:border-cyan-500 outline-none"
                                                />
                                            </div>
                                            <div className="flex gap-2">
                                                <button onClick={() => handlePlanAction(plan.id, 'Approved')} disabled={isActionProcessing} className="flex-1 text-[10px] uppercase tracking-wider font-medium bg-emerald-950/30 text-emerald-400 hover:bg-emerald-900/50 border border-emerald-900/50 py-2 rounded transition-colors">Approve Plan</button>
                                                <button onClick={() => handlePlanAction(plan.id, 'Needs Revision')} disabled={isActionProcessing} className="flex-1 text-[10px] uppercase tracking-wider font-medium bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 border border-rose-900/50 py-2 rounded transition-colors">Request Revision</button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Feedback Display */}
                                    {plan.status === 'Needs Revision' && plan.hm_feedback && (
                                        <div className="text-xs text-rose-300 bg-rose-950/20 p-2.5 rounded-lg border border-rose-900/30">
                                            <strong className="text-rose-500 block mb-0.5 text-[10px] uppercase tracking-wider">Your Feedback:</strong>
                                            {plan.hm_feedback}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* --- LEAVE REQUESTS TIMELINE --- */}
                <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest border-b border-neutral-800 pb-2 flex justify-between items-end">
                        Leave Applications
                        <span className="text-[9px] bg-neutral-800 px-2 py-0.5 rounded text-neutral-400">{teacherLeaves.length} Total</span>
                    </h3>
                    
                    {teacherLeaves.length === 0 ? (
                        <p className="text-xs text-neutral-500 text-center py-4 bg-neutral-900/20 rounded-xl border border-neutral-800/50">No leave history found.</p>
                    ) : (
                        <div className="space-y-3">
                            {teacherLeaves.map(leave => (
                                <div key={leave.id} className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-4 relative overflow-hidden group">
                                    <div className={`absolute left-0 top-0 bottom-0 w-1 ${leave.status === 'Pending' ? 'bg-yellow-500' : leave.status === 'Approved' ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                                    
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="text-sm font-medium text-white flex items-center gap-2">
                                            <FiFileText className="text-neutral-500" />
                                            {leave.leave_type} Leave
                                        </div>
                                        <div className="text-xs font-mono text-cyan-400">{leave.leave_date}</div>
                                    </div>
                                    
                                    <p className="text-xs text-neutral-400 bg-neutral-900 p-2 rounded border border-neutral-800/50 mb-3 line-clamp-2 hover:line-clamp-none transition-all">"{leave.reason}"</p>
                                    
                                    {leave.status === 'Pending' ? (
                                        <div className="flex gap-2">
                                            <button onClick={() => handleLeaveAction(leave.id, 'Approved')} className="flex-1 text-[10px] uppercase tracking-wider font-medium bg-emerald-950/30 text-emerald-400 hover:bg-emerald-900/50 border border-emerald-900/50 py-1.5 rounded transition-colors">Approve</button>
                                            <button onClick={() => handleLeaveAction(leave.id, 'Rejected')} className="flex-1 text-[10px] uppercase tracking-wider font-medium bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 border border-rose-900/50 py-1.5 rounded transition-colors">Reject</button>
                                        </div>
                                    ) : (
                                        <div className={`text-[10px] uppercase tracking-wider font-semibold inline-block px-2 py-0.5 rounded border ${leave.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-rose-500/10 text-rose-500 border-rose-500/20'}`}>
                                            {leave.status}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- CREDENTIALS HAND-OFF MODAL --- */}
      <AnimatePresence>
        {newCredentials && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <div className="bg-[#0a0a0a] border border-emerald-900/50 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden relative">
              <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500"></div>
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-emerald-950/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-900/50">
                  <svg className="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                </div>
                <h2 className="text-xl font-medium text-white mb-1">Faculty Provisioned</h2>
                <p className="text-sm text-neutral-400 mb-6">Forward these credentials to {newCredentials.name}. They will be forced to change this password upon first login.</p>
                
                <div className="space-y-3 mb-8">
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3 flex justify-between items-center">
                    <div className="text-left"><span className="text-[10px] uppercase tracking-widest text-neutral-500 block mb-1">Employee ID</span><span className="text-sm font-mono text-neutral-300">{newCredentials.employeeId}</span></div>
                  </div>
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3 flex justify-between items-center">
                    <div className="text-left"><span className="text-[10px] uppercase tracking-widest text-neutral-500 block mb-1">Login Username (Email)</span><span className="text-sm font-mono text-white">{newCredentials.username}</span></div>
                    <button onClick={() => copyToClipboard(newCredentials.username)} className="text-neutral-500 hover:text-white p-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg></button>
                  </div>
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3 flex justify-between items-center">
                    <div className="text-left"><span className="text-[10px] uppercase tracking-widest text-neutral-500 block mb-1">Temporary Password</span><span className="text-sm font-mono text-emerald-400">{newCredentials.password}</span></div>
                    <button onClick={() => copyToClipboard(newCredentials.password)} className="text-neutral-500 hover:text-white p-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg></button>
                  </div>
                </div>

                <button onClick={() => setNewCredentials(null)} className="w-full bg-white text-black py-3 rounded-lg text-sm font-medium hover:bg-neutral-200 transition-colors">Done</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- REGISTRATION MODAL --- */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <h2 className="text-lg font-medium text-white">Provision E-Learning Faculty</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-neutral-500 hover:text-white"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
              </div>

              <form onSubmit={handleRegisterTeacher} className="p-6 space-y-5">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Full Legal Name</label>
                  <input required name="full_name" value={formData.full_name} onChange={handleInputChange} type="text" placeholder="e.g. Jane Doe" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-neutral-600" />
                </div>
                
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Official Email (Username)</label>
                    <input required name="email" value={formData.email} onChange={handleInputChange} type="email" placeholder="jane.doe@school.com" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-neutral-600" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Primary Subject</label>
                    <input required name="subject" value={formData.subject} onChange={handleInputChange} type="text" placeholder="e.g. Advanced Physics" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-neutral-600" />
                  </div>
                </div>

                <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-neutral-800">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2 text-sm font-medium text-neutral-400 hover:text-white transition-colors">Cancel</button>
                  <button type="submit" disabled={isSubmitting} className="bg-white text-black px-6 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 transition-colors flex items-center gap-2">
                    {isSubmitting ? 'Provisioning...' : 'Generate Credentials'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- TEACHERS DATA TABLE --- */}
      <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl">
        {isLoading ? (
          <div className="p-12 text-center text-neutral-500 animate-pulse">Syncing faculty database...</div>
        ) : teachers.length === 0 ? (
          <div className="p-16 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-neutral-900 rounded-full flex items-center justify-center border border-neutral-800 mb-4">
              <FiUserX className="w-6 h-6 text-neutral-600" />
            </div>
            <h3 className="text-lg font-medium text-white mb-1">No Faculty Provisioned</h3>
            <p className="text-sm text-neutral-500 max-w-sm">You haven't added any teachers to the system yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse cursor-pointer">
              <thead>
                <tr className="bg-neutral-900/50 text-[11px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                  <th className="px-6 py-4 font-medium">Faculty Member</th>
                  <th className="px-6 py-4 font-medium">Employee ID</th>
                  <th className="px-6 py-4 font-medium">Role / Subject</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/50">
                {teachers.map((teacher) => (
                  <tr 
                    key={teacher.id} 
                    onClick={() => openTeacherDossier(teacher)}
                    className={`hover:bg-neutral-900/40 transition-colors group ${teacher.status === 'Suspended' ? 'opacity-50 grayscale' : ''}`}
                  >
                    <td className="px-6 py-4 flex items-center gap-4">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white border shadow-inner ${teacher.status === 'Suspended' ? 'bg-rose-950 border-rose-900' : 'bg-neutral-800 border-neutral-700'}`}>
                        {teacher.full_name.charAt(0)}
                      </div>
                      <div>
                        <div className={`font-medium text-sm ${teacher.status === 'Suspended' ? 'text-neutral-400 line-through' : 'text-neutral-200'}`}>{teacher.full_name}</div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">{teacher.email}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-mono text-neutral-400 bg-neutral-900 px-2.5 py-1 rounded border border-neutral-800">{teacher.employee_id}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-neutral-300">{teacher.subject}</div>
                      {classMap[teacher.id] && (
                          <div className="text-[10px] text-emerald-500 mt-0.5 font-medium flex items-center gap-1"><FiStar /> Class {classMap[teacher.id].name}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded text-[10px] uppercase tracking-wider font-medium border ${teacher.status === 'Suspended' ? 'bg-rose-950/30 text-rose-500 border-rose-900/50' : 'bg-emerald-950/30 text-emerald-400 border-emerald-900/50'}`}>
                        {teacher.status || 'Active'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="text-emerald-500 text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 justify-end w-full">
                        Open Dossier <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default HMTeachers;