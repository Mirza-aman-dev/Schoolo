import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiPlus, FiX, FiUsers, FiActivity, FiArrowLeft, FiSearch, FiCheckSquare, FiChevronDown, FiChevronUp, FiStar } from 'react-icons/fi';
import ActivityCard from '../../components/shared/ActivityCard';
import TypewriterText from '../../components/shared/TypewriterText';



const ClubsTab = () => {
    const { currentUser } = useAuth();
    const [clubs, setClubs] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [aiSummary, setAiSummary] = useState("");

    // Detail View
    const [selectedClub, setSelectedClub] = useState(null);
    const [clubMembers, setClubMembers] = useState([]);
    const [clubActivities, setClubActivities] = useState([]);

    // Modals
    const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
    const [isLogActivityModalOpen, setIsLogActivityModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Add Member States
    const [allStudents, setAllStudents] = useState([]);
    const [studentSearchTerm, setStudentSearchTerm] = useState('');
    const [selectedStudentIds, setSelectedStudentIds] = useState([]);

    // Log Activity States
    const [activityForm, setActivityForm] = useState({
        title: '',
        description: '',
        highlights: '',
        highlighted_students: ''
    });

    useEffect(() => {
        fetchClubs();
    }, [currentUser]);

    const fetchClubs = async () => {
        setIsLoading(true);
        const { data } = await supabase
            .from('clubs')
            .select('*')
            .eq('incharge_teacher_id', currentUser.id)
            .order('created_at', { ascending: false });
        
        if (data) setClubs(data);
        setIsLoading(false);
    };

    const handleViewClub = async (club) => {
        setSelectedClub(club);
        fetchClubData(club.id, club.name);
    };

    const fetchClubData = async (clubId, clubName) => {
        // Fetch members
        const { data: members } = await supabase
            .from('club_members')
            .select('*, students(full_name, admission_number, class_id)')
            .eq('club_id', clubId)
            .order('joined_at', { ascending: true });
        
        // Fetch activities
        const { data: activities } = await supabase
            .from('club_activities')
            .select('*')
            .eq('club_id', clubId)
            .order('created_at', { ascending: false });

        setClubMembers(members || []);
        setClubActivities(activities || []);

        // AI Summarizer for Club
        if (activities && activities.length > 0) {
            const payload = {
                clubName: clubName || (selectedClub ? selectedClub.name : 'Club'),
                incharge: currentUser.username,
                totalMembers: members?.length || 0,
                totalActivities: activities.length,
                recentActivities: activities.slice(0, 3).map(a => `${a.title}: ${a.highlights}`)
            };
            
            const prompt = `
You are 'Exply AI Assistant'. Summarize the impact of the following school club based on its recent activities.
Keep it strictly under 40 words. Professional and encouraging tone. Do NOT use markdown asterisks.
Data: ${JSON.stringify(payload)}`;

            try {
                const GROQ_API_KEY = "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";
                const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
                const res = await fetch(GROQ_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${GROQ_API_KEY}` },
                    body: JSON.stringify({
                        model: "llama-3.1-8b-instant",
                        messages: [{ role: "user", content: prompt }],
                        temperature: 0.4,
                        max_tokens: 150
                    })
                });
                const aiData = await res.json();
                setAiSummary(aiData?.choices?.[0]?.message?.content || "Club is highly active and contributing positively to the school ecosystem.");
            } catch (err) {
                setAiSummary("AI synthesis offline. The club maintains strong operational parameters.");
            }
        } else {
            setAiSummary("This club was recently formed and is currently in the planning phase. No activities logged yet.");
        }
    };

    const handleOpenAddMemberModal = async () => {
        setIsAddMemberModalOpen(true);
        setStudentSearchTerm('');
        setSelectedStudentIds([]);
        // Fetch all students in school
        const { data } = await supabase
            .from('students')
            .select('id, full_name, admission_number, classes(class_name)')
            .eq('school_id', currentUser.school_id)
            .order('full_name', { ascending: true });
        
        if (data) setAllStudents(data);
    };

    const handleToggleStudentSelect = (studentId) => {
        if (selectedStudentIds.includes(studentId)) {
            setSelectedStudentIds(prev => prev.filter(id => id !== studentId));
        } else {
            setSelectedStudentIds(prev => [...prev, studentId]);
        }
    };

    const handleAddMembersSubmit = async (e) => {
        e.preventDefault();
        if (selectedStudentIds.length === 0) return;

        setIsSubmitting(true);
        const inserts = selectedStudentIds.map(id => ({
            club_id: selectedClub.id,
            student_id: id
        }));

        const { error } = await supabase.from('club_members').insert(inserts);

        if (!error) {
            setIsAddMemberModalOpen(false);
            fetchClubData(selectedClub.id, selectedClub.name); // Refresh
        } else {
            console.error("Error adding members:", error);
        }
        setIsSubmitting(false);
    };

    const handleLogActivitySubmit = async (e) => {
        e.preventDefault();
        if (!activityForm.title) return;

        setIsSubmitting(true);
        const { error } = await supabase.from('club_activities').insert([{
            club_id: selectedClub.id,
            ...activityForm
        }]);

        if (!error) {
            setIsLogActivityModalOpen(false);
            setActivityForm({ title: '', description: '', highlights: '', highlighted_students: '' });
            fetchClubData(selectedClub.id, selectedClub.name); // Refresh
        } else {
            console.error("Error logging activity:", error);
        }
        setIsSubmitting(false);
    };

    const filteredStudents = allStudents.filter(s => {
        // Exclude already added students
        if (clubMembers.some(cm => cm.student_id === s.id)) return false;
        
        // Search filter
        if (!studentSearchTerm) return true;
        const search = studentSearchTerm.toLowerCase();
        return s.full_name.toLowerCase().includes(search) || s.admission_number.toLowerCase().includes(search);
    });

    if (isLoading) return <div className="p-8 text-neutral-400 animate-pulse">Loading assigned clubs...</div>;

    if (selectedClub) {
        return (
            <div className="p-8 max-w-6xl mx-auto space-y-6 pb-20">
                <button 
                    onClick={() => setSelectedClub(null)}
                    className="flex items-center gap-2 text-neutral-400 hover:text-white transition-colors mb-6"
                >
                    <FiArrowLeft /> Back to My Clubs
                </button>

                {/* Exply AI Impact Summary */}
                <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl mb-6 relative overflow-hidden group hover:border-indigo-500/30 transition-colors">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none group-hover:bg-indigo-500/10 transition-colors"></div>
                    <div className="relative z-10 flex gap-4">
                        <div className="p-3 bg-indigo-500/10 rounded-xl border border-indigo-500/20 text-indigo-400 h-fit">
                            <FiStar className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1 flex items-center gap-2"><FiStar /> Exply AI Impact Summary</h3>
                            <p className="text-indigo-100 text-sm">
                                <TypewriterText text={aiSummary} speed={20} />
                            </p>
                        </div>
                    </div>
                </div>

                <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl flex justify-between items-center">
                    <div>
                        <h2 className="text-3xl font-bold text-white tracking-tight">{selectedClub.name}</h2>
                        <div className="flex items-center gap-4 mt-2 text-neutral-400 text-sm">
                            <span className="flex items-center gap-1"><FiUsers className="text-blue-400"/> Members: <span className="text-white font-medium">{clubMembers.length}</span></span>
                            <span className="flex items-center gap-1"><FiActivity className="text-purple-400"/> Activities: <span className="text-white font-medium">{clubActivities.length}</span></span>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <button 
                            onClick={handleOpenAddMemberModal}
                            className="bg-neutral-800 hover:bg-neutral-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors border border-neutral-700 flex items-center gap-2"
                        >
                            <FiPlus /> Add Members
                        </button>
                        <button 
                            onClick={() => setIsLogActivityModalOpen(true)}
                            className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-amber-900/20 flex items-center gap-2"
                        >
                            <FiActivity /> Log Activity
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6 items-start">
                    {/* Members List */}
                    <div className="lg:col-span-1 bg-gradient-to-b from-[#0f0f0f] to-[#050505] border border-neutral-800/80 rounded-2xl p-6 flex flex-col max-h-[600px] min-h-[350px] shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-[80px] rounded-full pointer-events-none"></div>
                        <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2 relative z-10"><FiUsers className="text-blue-400" /> Member Directory</h3>
                        <div className="space-y-3 overflow-y-auto pr-2 flex-1 relative z-10 scrollbar-thin scrollbar-thumb-neutral-800">
                            {clubMembers.length === 0 ? (
                                <p className="text-neutral-500 text-sm text-center mt-10">No members added yet.<br/><span className="text-xs">Click "Add Members" to invite students.</span></p>
                            ) : (
                                clubMembers.map(member => (
                                    <div key={member.id} className="bg-neutral-900/40 hover:bg-neutral-900/80 p-4 rounded-xl border border-neutral-800/40 hover:border-neutral-700 transition-all flex justify-between items-center group cursor-default">
                                        <div>
                                            <p className="text-neutral-200 text-sm font-medium group-hover:text-white transition-colors">{member.students?.full_name}</p>
                                            <p className="text-neutral-500 text-xs mt-1">ID: {member.students?.admission_number} • {member.students?.classes?.class_name || 'Class N/A'}</p>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Activities List */}
                    <div className="lg:col-span-2 bg-gradient-to-b from-[#0f0f0f] to-[#050505] border border-neutral-800/80 rounded-2xl p-6 flex flex-col max-h-[600px] min-h-[350px] shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 blur-[100px] rounded-full pointer-events-none"></div>
                        <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2 relative z-10"><FiActivity className="text-amber-500" /> Event & Activity Logs</h3>
                        <div className="space-y-4 overflow-y-auto pr-2 flex-1 relative z-10 scrollbar-thin scrollbar-thumb-neutral-800">
                            {clubActivities.length === 0 ? (
                                <p className="text-neutral-500 text-sm text-center mt-10">No activities logged yet.<br/><span className="text-xs">Document your club's events here.</span></p>
                            ) : (
                                clubActivities.map(activity => (
                                    <ActivityCard key={activity.id} activity={activity} />
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* --- MODALS --- */}
                
                {/* Add Member Modal */}
                <AnimatePresence>
                    {isAddMemberModalOpen && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                                className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
                            >
                                <div className="flex justify-between items-center p-6 border-b border-neutral-800">
                                    <h3 className="text-xl font-semibold text-white">Enroll Students to {selectedClub.name}</h3>
                                    <button onClick={() => setIsAddMemberModalOpen(false)} className="text-neutral-500 hover:text-white transition-colors"><FiX className="w-5 h-5" /></button>
                                </div>
                                
                                <div className="p-6 pb-2 border-b border-neutral-800/50">
                                    <div className="relative">
                                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                                        <input 
                                            type="text" 
                                            placeholder="Search by student name or admission number..."
                                            value={studentSearchTerm}
                                            onChange={e => setStudentSearchTerm(e.target.value)}
                                            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl pl-10 pr-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                        />
                                    </div>
                                    <div className="mt-4 flex justify-between items-center">
                                        <span className="text-xs font-medium text-neutral-500 uppercase">{filteredStudents.length} Students found</span>
                                        <span className="text-xs font-medium text-amber-500 uppercase">{selectedStudentIds.length} Selected</span>
                                    </div>
                                </div>

                                <div className="p-6 overflow-y-auto flex-1 space-y-2 bg-neutral-950/30">
                                    {filteredStudents.map(student => (
                                        <div 
                                            key={student.id} 
                                            onClick={() => handleToggleStudentSelect(student.id)}
                                            className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${selectedStudentIds.includes(student.id) ? 'bg-amber-900/20 border-amber-500/50' : 'bg-neutral-900/50 border-neutral-800/50 hover:border-neutral-700'}`}
                                        >
                                            <div>
                                                <p className="text-white text-sm font-medium">{student.full_name}</p>
                                                <p className="text-neutral-500 text-xs">ID: {student.admission_number} • Class: {student.classes?.class_name || 'N/A'}</p>
                                            </div>
                                            {selectedStudentIds.includes(student.id) ? (
                                                <FiCheckSquare className="text-amber-500 w-5 h-5" />
                                            ) : (
                                                <div className="w-5 h-5 rounded border border-neutral-600" />
                                            )}
                                        </div>
                                    ))}
                                </div>

                                <div className="p-6 border-t border-neutral-800 bg-[#0a0a0a]">
                                    <button 
                                        onClick={handleAddMembersSubmit}
                                        disabled={isSubmitting || selectedStudentIds.length === 0}
                                        className="w-full bg-amber-600 hover:bg-amber-700 disabled:bg-neutral-800 disabled:text-neutral-500 text-white font-medium py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
                                    >
                                        {isSubmitting ? 'Enrolling...' : `Enroll ${selectedStudentIds.length} Students`}
                                    </button>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>

                {/* Log Activity Modal */}
                <AnimatePresence>
                    {isLogActivityModalOpen && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                                className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
                            >
                                <div className="flex justify-between items-center p-6 border-b border-neutral-800">
                                    <h3 className="text-xl font-semibold text-white">Log Club Activity / Event</h3>
                                    <button onClick={() => setIsLogActivityModalOpen(false)} className="text-neutral-500 hover:text-white transition-colors"><FiX className="w-5 h-5" /></button>
                                </div>
                                
                                <form onSubmit={handleLogActivitySubmit} className="p-6 overflow-y-auto space-y-5">
                                    <div>
                                        <label className="block text-sm font-medium text-neutral-400 mb-2">Event Title / Activity Name</label>
                                        <input 
                                            type="text" required
                                            value={activityForm.title} onChange={e => setActivityForm({...activityForm, title: e.target.value})}
                                            placeholder="e.g., Weekly Debate Practice, Regional Science Fair"
                                            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500 transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-neutral-400 mb-2">Description (What happened?)</label>
                                        <textarea 
                                            rows="4"
                                            value={activityForm.description} onChange={e => setActivityForm({...activityForm, description: e.target.value})}
                                            placeholder="Detail the activities, topics discussed, or tasks completed..."
                                            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500 transition-colors resize-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-neutral-400 mb-2">Key Highlights / Achievements</label>
                                        <textarea 
                                            rows="2"
                                            value={activityForm.highlights} onChange={e => setActivityForm({...activityForm, highlights: e.target.value})}
                                            placeholder="e.g., Won 1st place, finalized project prototype..."
                                            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-500 transition-colors resize-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-neutral-400 mb-2">Highlighted / Notable Students</label>
                                        <input 
                                            type="text" 
                                            value={activityForm.highlighted_students} onChange={e => setActivityForm({...activityForm, highlighted_students: e.target.value})}
                                            placeholder="e.g., John Doe for excellent leadership"
                                            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
                                        />
                                    </div>
                                    
                                    <div className="pt-4 border-t border-neutral-800/60">
                                        <button 
                                            type="submit" 
                                            disabled={isSubmitting}
                                            className="w-full bg-amber-600 hover:bg-amber-700 disabled:bg-neutral-800 disabled:text-neutral-500 text-white font-medium py-3 rounded-xl transition-colors"
                                        >
                                            {isSubmitting ? 'Logging Activity...' : 'Submit Log'}
                                        </button>
                                    </div>
                                </form>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>

            </div>
        );
    }

    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">My Managed Clubs</h1>
                    <p className="text-neutral-400 mt-1">Manage your assigned clubs, oversee members, and log events.</p>
                </div>
            </div>

            {clubs.length === 0 ? (
                <div className="text-center py-20 bg-neutral-900/30 border border-neutral-800/50 rounded-2xl">
                    <FiActivity className="w-12 h-12 text-neutral-600 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-neutral-300">No Assigned Clubs</h3>
                    <p className="text-neutral-500 mt-2 max-w-md mx-auto">You have not been assigned as the in-charge teacher for any club yet.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {clubs.map(club => (
                        <motion.div 
                            key={club.id}
                            whileHover={{ y: -4 }}
                            onClick={() => handleViewClub(club)}
                            className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 cursor-pointer hover:border-amber-500/50 transition-all shadow-xl shadow-black/20 group"
                        >
                            <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center mb-4 group-hover:bg-amber-500/20 transition-colors">
                                <FiActivity className="w-6 h-6 text-amber-400" />
                            </div>
                            <h3 className="text-xl font-semibold text-white mb-2">{club.name}</h3>
                            <div className="flex justify-between items-center pt-4 border-t border-neutral-800/60 mt-4">
                                <span className="text-xs text-neutral-500">Since {new Date(club.created_at).toLocaleDateString()}</span>
                                <span className="text-amber-400 text-sm font-medium flex items-center gap-1 group-hover:translate-x-1 transition-transform">Manage &rarr;</span>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ClubsTab;
