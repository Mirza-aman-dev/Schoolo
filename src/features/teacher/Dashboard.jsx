import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { useNavigate } from 'react-router-dom';
import {
    FiCheckSquare,
    FiBookOpen,
    FiClipboard,
    FiSend,
    FiAlertTriangle,
    FiUserCheck,
    FiCalendar,
    FiCoffee,
    FiClock,
    FiBriefcase,
    FiX,
    FiBell,
    FiMessageSquare
} from "react-icons/fi";

const calculateTime = (startTime, addMinutes) => {
    if (!startTime) return "00:00";
    const [hours, minutes] = startTime.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes + addMinutes, 0);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

const isCurrentPeriod = (startStr, endStr) => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const [startH, startM] = startStr.split(':').map(Number);
    const [endH, endM] = endStr.split(':').map(Number);
    return currentMinutes >= (startH * 60 + startM) && currentMinutes < (endH * 60 + endM);
};

// --- GROQ AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// FIXED: Timezone-safe local date string generator
const getLocalDateStr = (d = new Date()) => {
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().split('T')[0];
};

const generateTeacherIntel = async (metrics) => {
    const systemInstructionText = `
You are 'Exply AI Assistant', an advanced AI assistant for a Teacher.
Your job is to analyze the daily teacher schedule and metrics provided and generate a concise, highly professional briefing appropriate for the current time of day (2-3 sentences maximum).
Tone: Supportive, precise, encouraging, slightly futuristic but grounded.
Rules:
1. Always greet the Teacher by their first name.
2. Highlight their schedule (teaching periods, substitutions) and their Efficacy Score.
3. If they are on leave or it's an off day, tell them to enjoy their time off.
4. DO NOT use markdown formatting like asterisks or hashes. Output plain conversational text only.
5. Keep it strictly under 50 words.
  `;

    const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Here is the raw data for today's briefing:
  ${JSON.stringify(metrics, null, 2)}`;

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
                temperature: 0.4,
                max_tokens: 150
            })
        });

        if (!res.ok) throw new Error(`Groq Engine Failure: ${res.status}`);

        const data = await res.json();
        return data?.choices?.[0]?.message?.content || "Schedule synchronized. Have a great day.";
    } catch (error) {
        console.error("Groq Synthesis Pipeline Rejection:", error);
        return "AI Synthesis offline. Please refer to your raw schedule.";
    }
};

const TeacherDashboard = () => {
    const { currentUser } = useAuth();
    const navigate = useNavigate();

    const [assignedClass, setAssignedClass] = useState(null);
    const [dailySchedule, setDailySchedule] = useState([]);
    const [currentDayStr, setCurrentDayStr] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isOffDay, setIsOffDay] = useState(false);
    const [holidayReason, setHolidayReason] = useState(null);
    const [efficacyScore, setEfficacyScore] = useState(0);

    // AI Typewriter State
    const [rawAiMessage, setRawAiMessage] = useState("");
    const [intelText, setIntelText] = useState("");

    // --- LEAVE LOCK STATE ---
    const [isOnLeaveToday, setIsOnLeaveToday] = useState(false);

    // Module Preparation State
    const [activeModuleSlot, setActiveModuleSlot] = useState(null);
    const [moduleText, setModuleText] = useState("");
    const [isModuleSubmitting, setIsModuleSubmitting] = useState(false);

    // Substitution State
    const [activeSubSlot, setActiveSubSlot] = useState(null);

    // Broadcast State (For Class Teachers)
    const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);
    const [broadcastForm, setBroadcastForm] = useState({ type: 'General', message: '' });
    const [isBroadcasting, setIsBroadcasting] = useState(false);

    // Teacher Leave Application State
    const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
    const [leaveForm, setLeaveForm] = useState({ leave_date: '', leave_type: 'Full Day', reason: '' });
    const [isLeaveSubmitting, setIsLeaveSubmitting] = useState(false);

    useEffect(() => {
        if (!currentUser) return;

        const fetchDashboardData = async () => {
            setIsLoading(true);

            let dayIndex = new Date().getDay();
            const daysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const daysLong = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

            let activeDayShort = daysShort[dayIndex];
            let activeDayLong = daysLong[dayIndex];
            setCurrentDayStr(activeDayShort);

            // FIXED: Using timezone-safe local date string to prevent UTC date shifting
            const todayDateStr = getLocalDateStr();

            // 1. CHECK IF TEACHER IS ON FULL DAY LEAVE TODAY
            // Secure by teacher_id directly
            const { data: todayLeaveData } = await supabase
                .from('teacher_leaves')
                .select('*')
                .eq('teacher_id', currentUser.id)
                .eq('leave_date', todayDateStr)
                .eq('leave_type', 'Full Day')
                .maybeSingle();

            setIsOnLeaveToday(!!todayLeaveData);

            // 2. FETCH HM-ASSIGNED SUBSTITUTIONS FOR TODAY
            const { data: mySubs } = await supabase
                .from('daily_substitutions')
                .select('*, classes(class_name)')
                .eq('substitute_teacher_id', currentUser.id)
                .eq('date', todayDateStr);

            // 3. Check if Class Teacher
            const { data: classData } = await supabase
                .from('classes')
                .select('class_name, total_periods, start_time, period_duration, working_days, id')
                .eq('class_teacher_id', currentUser.id)
                .maybeSingle();

            setAssignedClass(classData);

            // 4. Fetch all subjects taught by THIS teacher
            const { data: taughtSubjects } = await supabase
                .from('class_subjects')
                .select('id, subject_name, class_id, classes(class_name, start_time, period_duration, total_periods, working_days)')
                .eq('subject_teacher_id', currentUser.id);

            let scheduleMap = [];
            let standardPeriods = 8;
            let checkIsOffDay = false;

            const baseClass = classData || (taughtSubjects && taughtSubjects.length > 0 ? taughtSubjects[0].classes : null);

            if (baseClass) {
                standardPeriods = baseClass.total_periods || 8;
                const baseStartTime = baseClass.start_time || "09:00";
                const baseDuration = baseClass.period_duration || 45;

                // --- SMART OFF-DAY DETECTION ---
                if (baseClass.working_days) {
                    checkIsOffDay = !baseClass.working_days.includes(activeDayShort);
                } else {
                    checkIsOffDay = activeDayShort === 'Sat' || activeDayShort === 'Sun';
                }

                // --- HOLIDAY DETECTION ---
                const { data: holidayData } = await supabase
                    .from('academic_calendar')
                    .select('*')
                    .eq('school_id', currentUser.school_id)
                    .eq('event_date', todayDateStr)
                    .eq('event_type', 'Holiday')
                    .maybeSingle();

                if (holidayData) {
                    checkIsOffDay = true;
                    setHolidayReason(holidayData.title);
                } else {
                    setHolidayReason(null);
                }

                setIsOffDay(checkIsOffDay);

                // --- BUILD THE TIMETABLE FEED ONLY IF WORKING DAY ---
                if (!checkIsOffDay) {
                    const subjectIds = taughtSubjects?.map(sub => sub.id) || [];

                    // Fetch entries based on the subjects taught
                    let todayEntries = [];
                    if (subjectIds.length > 0) {
                        const { data: entries } = await supabase
                            .from('timetable_entries')
                            .select('*')
                            .in('class_subject_id', subjectIds)
                            .in('day_of_week', [activeDayShort, activeDayLong]);

                        if (entries) todayEntries = entries;
                    }

                    // Fetch logs 
                    const { data: todayLogs } = await supabase
                        .from('class_period_logs')
                        .select('*')
                        .eq('teacher_id', currentUser.id)
                        .eq('log_date', todayDateStr);

                    for (let p = 1; p <= standardPeriods; p++) {
                        const entry = todayEntries.find(e => String(e.period_number) === String(p));
                        const subEntry = mySubs?.find(s => String(s.period_number) === String(p));

                        const periodStartMinutes = (p - 1) * baseDuration;
                        const startTimeStr = calculateTime(baseStartTime, periodStartMinutes);
                        const endTimeStr = calculateTime(baseStartTime, periodStartMinutes + baseDuration);
                        const isActiveNow = isCurrentPeriod(startTimeStr, endTimeStr);

                        if (entry) {
                            const subjectDetail = taughtSubjects.find(s => String(s.id) === String(entry.class_subject_id));
                            const existingLog = todayLogs?.find(l => String(l.period_number) === String(p) && String(l.class_id) === String(subjectDetail?.class_id));

                            scheduleMap.push({
                                period: p, startTime: startTimeStr, endTime: endTimeStr, type: 'Class',
                                classId: subjectDetail?.class_id, className: subjectDetail?.classes?.class_name || 'Unknown',
                                subjectId: subjectDetail?.id, subject: subjectDetail?.subject_name || 'Unknown',
                                isActive: isActiveNow, preparedTopic: existingLog ? existingLog.topic_taught : null
                            });
                        } else if (subEntry) {
                            scheduleMap.push({
                                period: p, startTime: startTimeStr, endTime: endTimeStr, type: 'Substitution',
                                classId: subEntry.class_id, className: subEntry.classes?.class_name || 'Unknown',
                                isActive: isActiveNow,
                                instructions: subEntry.instructions || "Supervise the class, maintain discipline, and ensure students remain engaged with their self-study materials."
                            });
                        } else {
                            scheduleMap.push({ period: p, startTime: startTimeStr, endTime: endTimeStr, type: 'Free', isActive: isActiveNow });
                        }
                    }
                }
            }

            setDailySchedule(scheduleMap);

            // 5. CALCULATE EFFICACY SCORE (Real Data)
            const { count: leaveCount } = await supabase.from('teacher_leaves').select('*', { count: 'exact', head: true }).eq('teacher_id', currentUser.id);
            const { count: logCount } = await supabase.from('class_period_logs').select('*', { count: 'exact', head: true }).eq('teacher_id', currentUser.id);
            const { count: planCount } = await supabase.from('lesson_plans').select('*', { count: 'exact', head: true }).eq('teacher_id', currentUser.id);
            const { count: remarkCount } = await supabase.from('student_remarks').select('*', { count: 'exact', head: true }).eq('teacher_id', currentUser.id);

            let calculatedScore = 50;
            calculatedScore += Math.min(20, (planCount || 0) * 2);
            calculatedScore += Math.min(15, (logCount || 0) * 1);
            calculatedScore += Math.min(15, (remarkCount || 0) * 1.5);
            calculatedScore -= ((leaveCount || 0) * 2);

            calculatedScore = Math.max(0, Math.min(100, Math.round(calculatedScore)));
            setEfficacyScore(calculatedScore);

            // --- GENERATE CONTEXTUAL AI MESSAGE ---
            setIntelText("Exply AI is securely synthesizing your daily schedule...");
            setIsLoading(false); // Unblock UI early

            const activeClassesCount = scheduleMap.filter(s => s.type === 'Class').length;
            const subCount = scheduleMap.filter(s => s.type === 'Substitution').length;
            const firstName = currentUser.username.split(' ')[0];

            const aiMetricsPayload = {
                teacherName: firstName,
                isOnLeave: !!todayLeaveData,
                isOffDay: checkIsOffDay,
                isClassTeacher: !!classData,
                assignedClassName: classData ? classData.class_name : null,
                teachingPeriodsToday: activeClassesCount,
                substitutionPeriodsToday: subCount,
                efficacyScore: calculatedScore + "%"
            };

            generateTeacherIntel(aiMetricsPayload).then(aiGeneratedIntel => {
                setRawAiMessage(aiGeneratedIntel);
            });
        };

        fetchDashboardData();
    }, [currentUser]);

    // AI TYPEWRITER EFFECT
    useEffect(() => {
        if (!rawAiMessage) return;
        let currentText = "";
        let currentIndex = 0;
        const interval = setInterval(() => {
            if (currentIndex < rawAiMessage.length) {
                currentText += rawAiMessage[currentIndex];
                setIntelText(currentText);
                currentIndex++;
            } else {
                clearInterval(interval);
            }
        }, 25);
        return () => clearInterval(interval);
    }, [rawAiMessage]);

    const handleOpenModuleModal = (slot) => {
        if (isOnLeaveToday || isOffDay) return;
        setActiveModuleSlot(slot);
        setModuleText(slot.preparedTopic || "");
    };

    const handleSaveModule = async (e) => {
        e.preventDefault();
        if (!moduleText.trim()) return;
        setIsModuleSubmitting(true);
        
        // FIXED: Timezone-safe local date string
        const todayDateStr = getLocalDateStr();

        // Fetch without school_id lock, isolated securely via teacher_id
        const { data: existingLog } = await supabase.from('class_period_logs').select('id')
            .eq('teacher_id', currentUser.id)
            .eq('class_id', activeModuleSlot.classId)
            .eq('period_number', activeModuleSlot.period)
            .eq('log_date', todayDateStr)
            .maybeSingle();

        if (existingLog) {
            await supabase.from('class_period_logs').update({ topic_taught: moduleText }).eq('id', existingLog.id);
        } else {
            await supabase.from('class_period_logs').insert([{
                school_id: currentUser.school_id,
                class_id: activeModuleSlot.classId,
                teacher_id: currentUser.id,
                subject_name: activeModuleSlot.subject,
                log_date: todayDateStr,
                period_number: activeModuleSlot.period,
                topic_taught: moduleText
            }]);
        }

        setDailySchedule(prev => prev.map(slot => slot.period === activeModuleSlot.period ? { ...slot, preparedTopic: moduleText } : slot));
        setActiveModuleSlot(null);
        setIsModuleSubmitting(false);
    };

    const handleBroadcastSubmit = async (e) => {
        e.preventDefault();
        if (!broadcastForm.message.trim() || !assignedClass) return;
        setIsBroadcasting(true);
        await supabase.from('class_broadcasts').insert([{
            school_id: currentUser.school_id, class_id: assignedClass.id, teacher_id: currentUser.id,
            message_type: broadcastForm.type, message_text: broadcastForm.message
        }]);
        setBroadcastForm({ type: 'General', message: '' });
        setIsBroadcastOpen(false);
        setIsBroadcasting(false);
    };

    const handleLeaveSubmit = async (e) => {
        e.preventDefault();
        if (!leaveForm.leave_date || !leaveForm.reason.trim()) return;
        setIsLeaveSubmitting(true);

        const { error } = await supabase.from('teacher_leaves').insert([{
            school_id: currentUser.school_id,
            teacher_id: currentUser.id,
            leave_date: leaveForm.leave_date,
            leave_type: leaveForm.leave_type,
            reason: leaveForm.reason
        }]);

        if (!error) {
            alert("Leave application submitted successfully. Check 'My Attendance' tab for updates.");
            setLeaveForm({ leave_date: '', leave_type: 'Full Day', reason: '' });
            setIsLeaveModalOpen(false);
        } else {
            alert("Failed to submit leave: " + error.message);
        }
        setIsLeaveSubmitting(false);
    };

    const totalTeachingPeriods = dailySchedule.filter(s => s.type === 'Class').length;
    const preparedModulesCount = dailySchedule.filter(s => s.type === 'Class' && s.preparedTopic).length;
    const readinessPercentage = totalTeachingPeriods > 0 ? (preparedModulesCount / totalTeachingPeriods) * 100 : 0;

    const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
    const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } } };

    if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Initializing Workspace...</div>;

    return (
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-7xl mx-auto space-y-6 pb-12 relative">

            {/* --- PREPARE MODULE MODAL --- */}
            <AnimatePresence>
                {activeModuleSlot && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                            <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-blue-950/20">
                                <div>
                                    <h2 className="text-lg font-medium text-blue-400 flex items-center gap-2">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"></path></svg>
                                        Module Preparation Engine
                                    </h2>
                                    <p className="text-xs text-neutral-400 mt-1">Class {activeModuleSlot.className} • Period {activeModuleSlot.period} • {activeModuleSlot.subject}</p>
                                </div>
                                <button onClick={() => setActiveModuleSlot(null)} className="text-neutral-500 hover:text-white"><FiX className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={handleSaveModule} className="p-6 space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider flex justify-between">
                                        Syllabus / Topic Coverage
                                        <span className="text-[10px] text-neutral-500 font-normal">Visible to Admin</span>
                                    </label>
                                    <textarea required value={moduleText} onChange={e => setModuleText(e.target.value)} placeholder="e.g., Chapter 4: Thermodynamics..." rows="4" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors resize-none placeholder:text-neutral-600" />
                                </div>
                                <div className="pt-4 flex justify-end gap-3">
                                    <button type="button" onClick={() => setActiveModuleSlot(null)} className="px-5 py-2 text-sm text-neutral-400 hover:text-white">Cancel</button>
                                    <button type="submit" disabled={isModuleSubmitting} className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-md text-sm font-medium disabled:opacity-50 transition-colors shadow-[0_0_15px_rgba(37,99,235,0.3)]">
                                        {isModuleSubmitting ? 'Syncing...' : 'Commit to Class Log'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* --- SUBSTITUTION DETAILS MODAL --- */}
            <AnimatePresence>
                {activeSubSlot && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-amber-900/50 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
                            <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-amber-950/20">
                                <div>
                                    <h2 className="text-lg font-medium text-amber-400 flex items-center gap-2">
                                        <FiBriefcase className="w-5 h-5" />
                                        Substitution Duty
                                    </h2>
                                    <p className="text-xs text-neutral-400 mt-1">Class {activeSubSlot.className} • Period {activeSubSlot.period}</p>
                                </div>
                                <button onClick={() => setActiveSubSlot(null)} className="text-neutral-500 hover:text-white"><FiX className="w-5 h-5" /></button>
                            </div>
                            <div className="p-6 space-y-5">
                                <div className="flex items-center gap-4 bg-[#050505] p-4 rounded-xl border border-neutral-800">
                                    <div className="w-12 h-12 rounded-full bg-amber-950/30 flex items-center justify-center border border-amber-900/50">
                                        <FiClock className="w-6 h-6 text-amber-500" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-neutral-500 uppercase tracking-widest font-bold mb-0.5">Time Slot</p>
                                        <p className="text-sm text-white font-mono">{activeSubSlot.startTime} - {activeSubSlot.endTime}</p>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Head Master Instructions</label>
                                    <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 text-sm text-neutral-300 leading-relaxed">
                                        {activeSubSlot.instructions}
                                    </div>
                                </div>

                                <div className="pt-4 flex justify-end">
                                    <button onClick={() => setActiveSubSlot(null)} className="bg-amber-600 hover:bg-amber-500 text-black px-6 py-2.5 rounded-md text-sm font-medium transition-colors shadow-[0_0_15px_rgba(245,158,11,0.3)]">
                                        Acknowledge
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* --- TEACHER LEAVE APPLICATION MODAL --- */}
            <AnimatePresence>
                {isLeaveModalOpen && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                            <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-violet-950/20">
                                <h2 className="text-lg font-medium text-violet-400 flex items-center gap-2">
                                    <FiCalendar className="w-5 h-5" />
                                    Apply for Leave
                                </h2>
                                <button onClick={() => setIsLeaveModalOpen(false)} className="text-neutral-500 hover:text-white"><FiX className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={handleLeaveSubmit} className="p-6 space-y-5">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Leave Date</label>
                                        <input
                                            type="date"
                                            required
                                            min={getLocalDateStr()}
                                            value={leaveForm.leave_date}
                                            onChange={e => setLeaveForm({ ...leaveForm, leave_date: e.target.value })}
                                            className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 [color-scheme:dark]"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Leave Type</label>
                                        <select
                                            value={leaveForm.leave_type}
                                            onChange={e => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                                            className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                                        >
                                            <option value="Full Day">Full Day</option>
                                            <option value="Half Day">Half Day</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Reason for Leave</label>
                                    <textarea
                                        required
                                        value={leaveForm.reason}
                                        onChange={e => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                                        placeholder="Please provide a brief reason..."
                                        rows="3"
                                        className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-violet-500 resize-none"
                                    ></textarea>
                                </div>
                                <div className="pt-4 flex justify-end gap-3">
                                    <button type="button" onClick={() => setIsLeaveModalOpen(false)} className="px-5 py-2 text-sm text-neutral-400 hover:text-white">Cancel</button>
                                    <button type="submit" disabled={isLeaveSubmitting} className="bg-violet-600 hover:bg-violet-500 text-white px-6 py-2 rounded-md text-sm font-medium transition-colors shadow-[0_0_15px_rgba(139,92,246,0.3)] disabled:opacity-50">
                                        {isLeaveSubmitting ? 'Submitting...' : 'Submit Application'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* --- CLASS BROADCAST MODAL (Class Teachers Only) --- */}
            <AnimatePresence>
                {isBroadcastOpen && assignedClass && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                            <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-cyan-950/20">
                                <h2 className="text-lg font-medium text-cyan-400 flex items-center gap-2">Class Broadcast System</h2>
                                <button onClick={() => setIsBroadcastOpen(false)} className="text-neutral-500 hover:text-white"><FiX className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={handleBroadcastSubmit} className="p-6 space-y-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Alert Type</label>
                                    <select value={broadcastForm.type} onChange={e => setBroadcastForm({ ...broadcastForm, type: e.target.value })} className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500">
                                        <option value="General">General Announcement</option>
                                        <option value="Assignment">New E-Learning Assignment</option>
                                        <option value="Alert">Urgent Alert (Triggers SMS)</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Message</label>
                                    <textarea required value={broadcastForm.message} onChange={e => setBroadcastForm({ ...broadcastForm, message: e.target.value })} placeholder="Type message..." rows="4" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-cyan-500 resize-none"></textarea>
                                </div>
                                <div className="pt-4 flex justify-end gap-3">
                                    <button type="button" onClick={() => setIsBroadcastOpen(false)} className="px-5 py-2 text-sm text-neutral-400 hover:text-white">Cancel</button>
                                    <button type="submit" disabled={isBroadcasting} className="bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-2 rounded-md text-sm font-medium transition-colors shadow-[0_0_15px_rgba(6,182,212,0.3)]">{isBroadcasting ? 'Transmitting...' : 'Transmit'}</button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* 1. HERO: Contextual Greeting */}
            <motion.div variants={itemVariants} className={`relative overflow-hidden ${isOnLeaveToday ? 'bg-rose-950/20 border-rose-900/30' : isOffDay ? 'bg-blue-950/10 border-blue-900/30' : 'bg-neutral-900/40 border-neutral-800/60'} rounded-2xl p-6 backdrop-blur-xl transition-colors`}>
                <div className={`absolute top-0 right-0 w-64 h-64 ${isOnLeaveToday ? 'bg-rose-500/5' : isOffDay ? 'bg-blue-500/5' : 'bg-blue-500/5'} rounded-full blur-3xl pointer-events-none`}></div>
                <div className="flex items-start gap-4 relative z-10">
                    <div className={`mt-1 p-2 bg-[#050505] rounded-lg border ${isOnLeaveToday ? 'border-rose-900/50' : 'border-neutral-800'} flex-shrink-0`}>
                        <svg className={`w-5 h-5 ${isOnLeaveToday ? 'text-rose-400' : 'text-blue-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path></svg>
                    </div>
                    <div>
                        <h2 className="text-sm font-medium text-neutral-300 uppercase tracking-widest mb-2 flex items-center gap-2">
                            Exply AI
                            <span className={`w-2 h-2 rounded-full ${isOnLeaveToday ? 'bg-rose-500' : 'bg-blue-500'} animate-pulse`}></span>
                        </h2>
                        <p className={`text-lg font-light ${isOnLeaveToday ? 'text-rose-100' : 'text-white'} leading-relaxed min-h-[60px]`}>
                            {intelText}
                            <span className={`inline-block w-1.5 h-5 ml-1 ${isOnLeaveToday ? 'bg-rose-500' : 'bg-blue-500'} animate-pulse align-middle`}></span>
                        </p>
                    </div>
                </div>
            </motion.div>

            {/* 2. DYNAMIC QUICK ACTIONS GRID */}
            <motion.div variants={containerVariants} className={`grid grid-cols-2 gap-4 ${assignedClass ? 'md:grid-cols-3 lg:grid-cols-5' : 'md:grid-cols-4'}`}>

                {/* --- CONTEXT AWARE RENDER --- */}
                {assignedClass ? (
                    /* ADMIN VIEW: Class Teachers (Now includes Apply Leave) */
                    <>
                        <motion.button onClick={() => navigate('/teacher/attendance')} variants={itemVariants} whileHover={{ scale: 1.02 }} className="bg-neutral-900/30 border border-neutral-800 hover:border-emerald-500/50 hover:bg-emerald-500/5 rounded-xl p-4 text-left transition-all group">
                            <FiCheckSquare className="w-6 h-6 text-emerald-400 mb-3 group-hover:scale-110 transition-transform" />
                            <h3 className="text-sm font-medium text-white">Log Attendance</h3><p className="text-[10px] text-neutral-500 mt-1">Mark daily student presence</p>
                        </motion.button>

                        <motion.button onClick={() => navigate('/teacher/leaves')} variants={itemVariants} whileHover={{ scale: 1.02 }} className="bg-neutral-900/30 border border-neutral-800 hover:border-yellow-500/50 hover:bg-yellow-500/5 rounded-xl p-4 text-left transition-all group">
                            <FiUserCheck className="w-6 h-6 text-yellow-400 mb-3 group-hover:scale-110 transition-transform" />
                            <h3 className="text-sm font-medium text-white">Leave Approvals</h3><p className="text-[10px] text-neutral-500 mt-1">Review parent requests</p>
                        </motion.button>

                        <motion.button onClick={() => setIsBroadcastOpen(true)} variants={itemVariants} whileHover={{ scale: 1.02 }} className="bg-neutral-900/30 border border-neutral-800 hover:border-cyan-500/50 hover:bg-cyan-500/5 rounded-xl p-4 text-left transition-all group">
                            <FiSend className="w-6 h-6 text-cyan-400 mb-3 group-hover:scale-110 transition-transform" />
                            <h3 className="text-sm font-medium text-white">Class Broadcast</h3><p className="text-[10px] text-neutral-500 mt-1">Send alerts to Hubs</p>
                        </motion.button>

                        <motion.button onClick={() => navigate('/teacher/classes')} variants={itemVariants} whileHover={{ scale: 1.02 }} className="bg-neutral-900/30 border border-neutral-800 hover:border-rose-500/50 hover:bg-rose-500/5 rounded-xl p-4 text-left transition-all group">
                            <FiAlertTriangle className="w-6 h-6 text-rose-400 mb-3 group-hover:scale-110 transition-transform" />
                            <h3 className="text-sm font-medium text-white">Log Incident</h3><p className="text-[10px] text-neutral-500 mt-1">Record behavioral event</p>
                        </motion.button>

                        <motion.button onClick={() => setIsLeaveModalOpen(true)} variants={itemVariants} whileHover={{ scale: 1.02 }} className="bg-neutral-900/30 border border-neutral-800 hover:border-violet-500/50 hover:bg-violet-500/5 rounded-xl p-4 text-left transition-all group">
                            <FiCalendar className="w-6 h-6 text-violet-400 mb-3 group-hover:scale-110 transition-transform" />
                            <h3 className="text-sm font-medium text-white">Apply Leave</h3>
                            <p className="text-[10px] text-neutral-500 mt-1">Request personal leave</p>
                        </motion.button>
                    </>
                ) : (
                    /* SUBJECT VIEW: Roaming Subject Teachers */
                    <>
                        <motion.button onClick={() => navigate('/teacher/classes')} variants={itemVariants} whileHover={{ scale: 1.02 }} className="bg-neutral-900/30 border border-neutral-800 hover:border-blue-500/50 hover:bg-blue-500/5 rounded-xl p-4 text-left transition-all group">
                            <FiBookOpen className="w-6 h-6 text-blue-400 mb-3 group-hover:scale-110 transition-transform" />
                            <h3 className="text-sm font-medium text-white">Classes Directory</h3>
                            <p className="text-[10px] text-neutral-500 mt-1">Global 360° Tracker access</p>
                        </motion.button>

                        <motion.button onClick={() => setIsLeaveModalOpen(true)} variants={itemVariants} whileHover={{ scale: 1.02 }} className="bg-neutral-900/30 border border-neutral-800 hover:border-violet-500/50 hover:bg-violet-500/5 rounded-xl p-4 text-left transition-all group">
                            <FiCalendar className="w-6 h-6 text-violet-400 mb-3 group-hover:scale-110 transition-transform" />
                            <h3 className="text-sm font-medium text-white">Apply Leave</h3>
                            <p className="text-[10px] text-neutral-500 mt-1">Request full/half day leave</p>
                        </motion.button>

                        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800 rounded-xl p-4 flex flex-col justify-between hover:bg-neutral-800/30 transition-colors">
                            <div>
                                <h3 className="text-sm font-medium text-white">Module Readiness</h3>
                                <p className="text-[10px] text-neutral-500 mt-1">Prepared vs Assigned Today</p>
                            </div>
                            <div className="mt-4">
                                <div className="w-full bg-neutral-900 rounded-full h-1.5 mb-2 overflow-hidden shadow-inner">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${readinessPercentage}%` }}
                                        transition={{ duration: 1.5, ease: "easeOut" }}
                                        className={`h-1.5 rounded-full ${readinessPercentage === 100 ? 'bg-emerald-500' : 'bg-yellow-500'}`}
                                    />
                                </div>
                                <div className="text-xs text-neutral-300 font-mono text-right">{preparedModulesCount} / {totalTeachingPeriods} Ready</div>
                            </div>
                        </motion.div>

                        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800 rounded-xl p-4 flex items-center justify-between hover:bg-neutral-800/30 transition-colors">
                            <div>
                                <h3 className="text-sm font-medium text-white">Efficacy Score</h3>
                                <p className="text-[10px] text-neutral-500 mt-1">Global average rating</p>
                            </div>
                            <div className="relative w-12 h-12 rounded-full border border-cyan-500/30 overflow-hidden flex items-center justify-center bg-neutral-950 shadow-[0_0_15px_rgba(34,211,238,0.15)] shrink-0">
                                <motion.div
                                    animate={{ rotate: 360, y: ["0%", "-5%", "0%"] }}
                                    transition={{ rotate: { repeat: Infinity, duration: 4, ease: "linear" }, y: { repeat: Infinity, duration: 2, ease: "easeInOut" } }}
                                    className="absolute w-[150%] h-[150%] bg-cyan-500/20 rounded-[40%]"
                                    style={{ top: '20%' }}
                                />
                                <motion.div
                                    animate={{ rotate: -360 }}
                                    transition={{ repeat: Infinity, duration: 5, ease: "linear" }}
                                    className="absolute w-[150%] h-[150%] bg-cyan-400/20 rounded-[45%]"
                                    style={{ top: '25%' }}
                                />
                                <span className="relative z-10 text-[11px] font-medium font-mono text-cyan-300">{efficacyScore}%</span>
                            </div>
                        </motion.div>
                    </>
                )}
            </motion.div>

            {/* 3. DYNAMIC TIMETABLE FEED */}
            <motion.div variants={itemVariants} className={`bg-neutral-900/40 border ${isOffDay ? 'border-blue-900/50' : 'border-neutral-800'} rounded-2xl p-6 backdrop-blur-xl transition-all duration-300 relative overflow-hidden`}>
                {isOffDay && (
                    <div className="absolute inset-0 bg-blue-500/5 flex flex-col items-center justify-center backdrop-blur-sm z-20">
                        <div className="bg-[#0a0a0a] border border-blue-900/50 p-6 rounded-2xl shadow-2xl text-center max-w-sm">
                            <FiCalendar className="w-8 h-8 text-blue-400 mx-auto mb-3" />
                            <h3 className="text-lg font-medium text-white mb-1">{holidayReason ? `Holiday: ${holidayReason}` : "Off Day Detected"}</h3>
                            <p className="text-sm text-neutral-400">No scheduled classes for today. Enjoy your time off.</p>
                        </div>
                    </div>
                )}
                <div className="px-6 py-5 border-b border-neutral-800/50 flex justify-between items-center bg-[#0a0a0a]/50">
                    <h3 className="text-sm font-medium text-white">My Daily Timetable</h3>
                    <span className="text-xs text-blue-400 font-mono flex items-center gap-2">
                        {currentDayStr}, {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                </div>

                <div className="p-4 space-y-3">
                    {isOffDay ? (
                        <div className="bg-neutral-900/30 border border-dashed border-neutral-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
                            <div className="w-16 h-16 bg-blue-950/30 rounded-full flex items-center justify-center border border-blue-900/50 mb-4">
                                <FiCoffee className="w-8 h-8 text-blue-500" />
                            </div>
                            <h3 className="text-lg font-medium text-white mb-2">Scheduled Off Day</h3>
                            <p className="text-sm text-neutral-500">Today is not a working day. Enjoy your off day!</p>
                        </div>
                    ) : dailySchedule.length === 0 ? (
                        <div className="text-center py-10">
                            <p className="text-sm text-neutral-500">Your schedule for {currentDayStr} is currently empty.</p>
                        </div>
                    ) : (
                        dailySchedule.map((slot) => (
                            <div
                                key={slot.period}
                                className={`border rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between transition-all gap-4 ${slot.type === 'Substitution'
                                        ? 'bg-amber-950/20 border-amber-900/50 shadow-[0_0_15px_rgba(245,158,11,0.05)]' // Amber styling for Substitution
                                        : slot.isActive
                                            ? 'bg-blue-950/20 border-blue-900/50 shadow-[0_0_15px_rgba(37,99,235,0.05)] scale-[1.01]'
                                            : slot.type === 'Free'
                                                ? 'bg-[#050505] border-neutral-800 opacity-60'
                                                : 'bg-neutral-900/40 border-neutral-800/80 hover:bg-neutral-900/60'
                                    } ${isOnLeaveToday ? 'opacity-50 grayscale pointer-events-none' : ''}`}
                            >
                                <div className="flex items-center gap-6">
                                    <div className={`text-center w-16 border-r pr-6 shrink-0 ${slot.type === 'Substitution' ? 'border-amber-900/50' : slot.isActive ? 'border-blue-900/50' : 'border-neutral-800'}`}>
                                        <div className={`text-xs mb-1 ${slot.type === 'Substitution' ? 'text-amber-500 font-medium' : slot.isActive ? 'text-blue-400 font-medium' : 'text-neutral-500'}`}>Period {slot.period}</div>
                                        <div className="text-sm font-mono text-white">{slot.startTime}</div>
                                    </div>

                                    {slot.type === 'Class' ? (
                                        <div>
                                            <div className="flex flex-wrap items-center gap-3">
                                                <h4 className={`text-base font-medium ${slot.isActive ? 'text-blue-400' : 'text-neutral-200'}`}>Class {slot.className}</h4>
                                                <span className="bg-neutral-800 text-neutral-300 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-neutral-700">{slot.subject}</span>
                                                {slot.isActive && !isOnLeaveToday && <span className="bg-blue-600 text-white text-[9px] uppercase tracking-wider px-2 py-0.5 rounded animate-pulse">Live Now</span>}
                                            </div>
                                            <p className="text-xs text-neutral-400 mt-1">Regular academic period for {slot.subject}</p>

                                            {/* Show Prepared Topic if it exists */}
                                            {slot.preparedTopic && (
                                                <div className="mt-2 text-[10px] flex items-start gap-1.5 text-emerald-400/80">
                                                    <svg className="w-3 h-3 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                                                    <span className="truncate max-w-md">Prepared: {slot.preparedTopic}</span>
                                                </div>
                                            )}
                                        </div>
                                    ) : slot.type === 'Substitution' ? (
                                        <div>
                                            <div className="flex flex-wrap items-center gap-3">
                                                <h4 className={`text-base font-medium ${slot.isActive ? 'text-amber-400' : 'text-amber-500'}`}>Class {slot.className}</h4>
                                                <span className="bg-amber-900/40 border border-amber-500/30 text-amber-500 text-[9px] uppercase tracking-wider px-2 py-0.5 rounded">Substitution Duty</span>
                                                {slot.isActive && !isOnLeaveToday && <span className="bg-amber-600 text-black text-[9px] uppercase tracking-wider px-2 py-0.5 rounded animate-pulse">Live Now</span>}
                                            </div>
                                            <p className="text-xs text-neutral-400 mt-1">Assigned by Head Master to cover for absent faculty.</p>
                                        </div>
                                    ) : (
                                        <div>
                                            <h4 className="text-base font-medium text-neutral-500">Free Period</h4>
                                            <p className="text-[10px] text-neutral-600 mt-1">No assignments mapped</p>
                                        </div>
                                    )}
                                </div>

                                {slot.type === 'Class' ? (
                                    <button
                                        disabled={isOnLeaveToday}
                                        onClick={() => handleOpenModuleModal(slot)}
                                        className={`text-xs font-medium px-5 py-2.5 rounded-lg transition-colors shadow-lg shrink-0 ${isOnLeaveToday
                                                ? 'bg-neutral-900 border border-rose-900/50 text-rose-500'
                                                : slot.preparedTopic
                                                    ? 'bg-neutral-800 hover:bg-neutral-700 text-emerald-400 border border-emerald-900/50'
                                                    : slot.isActive
                                                        ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/20'
                                                        : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700'
                                            }`}>
                                        {isOnLeaveToday ? 'On Leave' : slot.preparedTopic ? 'Edit Module' : slot.isActive ? 'Enter Virtual Classroom' : 'Prepare Module'}
                                    </button>
                                ) : slot.type === 'Substitution' ? (
                                    <button
                                        disabled={isOnLeaveToday}
                                        onClick={() => setActiveSubSlot(slot)}
                                        className={`text-xs font-medium px-5 py-2.5 rounded-lg transition-colors shadow-lg shrink-0 ${slot.isActive
                                                ? 'bg-amber-600 hover:bg-amber-500 text-black shadow-amber-600/20'
                                                : 'bg-neutral-800 hover:bg-neutral-700 text-amber-500/70 border border-amber-900/30'
                                            }`}
                                    >
                                        {slot.isActive ? 'Supervise Class' : 'Substitution Details'}
                                    </button>
                                ) : null}
                            </div>
                        ))
                    )}
                </div>
            </motion.div>
        </motion.div>
    );
};

export default TeacherDashboard;