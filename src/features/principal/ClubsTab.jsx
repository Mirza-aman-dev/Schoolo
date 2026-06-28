import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiPlus, FiX, FiUsers, FiActivity, FiUser, FiArrowLeft, FiStar, FiSearch, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import ActivityCard from '../../components/shared/ActivityCard';
import TypewriterText from '../../components/shared/TypewriterText';



const ClubsTab = () => {
    const { currentUser } = useAuth();
    const [clubs, setClubs] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Modal states
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [clubName, setClubName] = useState('');
    const [selectedTeacherId, setSelectedTeacherId] = useState('');
    const [availableTeachers, setAvailableTeachers] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [teacherSearchTerm, setTeacherSearchTerm] = useState('');
    const [isTeacherDropdownOpen, setIsTeacherDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);

    // Detail View States
    const [selectedClub, setSelectedClub] = useState(null);
    const [clubMembers, setClubMembers] = useState([]);
    const [clubActivities, setClubActivities] = useState([]);
    const [aiSummary, setAiSummary] = useState("Analyzing club impact...");

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsTeacherDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        fetchClubs();
    }, [currentUser]);

    const fetchClubs = async () => {
        setIsLoading(true);
        const { data } = await supabase
            .from('clubs')
            .select('*, teachers(full_name)')
            .eq('school_id', currentUser.school_id)
            .order('created_at', { ascending: false });
        
        if (data) setClubs(data);
        setIsLoading(false);
    };

    const handleOpenCreateModal = async () => {
        setIsCreateModalOpen(true);
        // Fetch teachers
        const { data } = await supabase
            .from('teachers')
            .select('id, full_name')
            .eq('school_id', currentUser.school_id)
            .order('full_name', { ascending: true });
        if (data) setAvailableTeachers(data);
    };

    const handleCreateClub = async (e) => {
        e.preventDefault();
        if (!clubName || !selectedTeacherId) return;

        setIsSubmitting(true);
        const { data, error } = await supabase.from('clubs').insert([{
            school_id: currentUser.school_id,
            name: clubName,
            incharge_teacher_id: selectedTeacherId
        }]).select('*, teachers(full_name)').single();

        if (data) {
            setClubs([data, ...clubs]);
            setIsCreateModalOpen(false);
            setClubName('');
            setSelectedTeacherId('');
        } else {
            console.error("Error creating club:", error);
        }
        setIsSubmitting(false);
    };

    const handleViewClub = async (club) => {
        setSelectedClub(club);
        setAiSummary("Exply AI is analyzing club activities...");

        // Fetch members
        const { data: members } = await supabase
            .from('club_members')
            .select('*, students(full_name, admission_number)')
            .eq('club_id', club.id)
            .order('joined_at', { ascending: true });
        
        // Fetch activities
        const { data: activities } = await supabase
            .from('club_activities')
            .select('*')
            .eq('club_id', club.id)
            .order('created_at', { ascending: false });

        setClubMembers(members || []);
        setClubActivities(activities || []);

        // AI Summarizer for Club
        if (activities && activities.length > 0) {
            const payload = {
                clubName: club.name,
                incharge: club.teachers?.full_name,
                totalMembers: members?.length || 0,
                totalActivities: activities.length,
                recentActivities: activities.slice(0, 3).map(a => `${a.title}: ${a.highlights}`)
            };
            
            const prompt = `
You are 'Exply AI Assistant'. Summarize the impact of the following school club based on its recent activities.
Keep it strictly under 40 words. Professional and encouraging tone. Do NOT use markdown asterisks.
Data: ${JSON.stringify(payload)}`;

            try {
                // Using the groq engine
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

    if (isLoading) return <div className="p-8 text-neutral-400 animate-pulse">Loading Clubs...</div>;

    if (selectedClub) {
        return (
            <div className="p-8 max-w-6xl mx-auto space-y-6 pb-20">
                <button 
                    onClick={() => setSelectedClub(null)}
                    className="flex items-center gap-2 text-neutral-400 hover:text-white transition-colors mb-6"
                >
                    <FiArrowLeft /> Back to Clubs
                </button>

                <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <h2 className="text-3xl font-bold text-white tracking-tight">{selectedClub.name}</h2>
                            <div className="flex items-center gap-4 mt-2 text-neutral-400 text-sm">
                                <span className="flex items-center gap-1"><FiUser className="text-emerald-400"/> In-charge: <span className="text-white font-medium">{selectedClub.teachers?.full_name || 'N/A'}</span></span>
                                <span className="flex items-center gap-1"><FiUsers className="text-blue-400"/> Members: <span className="text-white font-medium">{clubMembers.length}</span></span>
                                <span className="flex items-center gap-1"><FiActivity className="text-purple-400"/> Activities: <span className="text-white font-medium">{clubActivities.length}</span></span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 bg-gradient-to-r from-indigo-500/10 to-purple-500/5 border border-indigo-500/20 rounded-xl p-5 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <FiStar className="w-24 h-24 text-indigo-500" />
                        </div>
                        <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1 flex items-center gap-2"><FiStar /> Exply AI Impact Summary</h3>
                        <p className="text-indigo-100 text-sm">
                            <TypewriterText text={aiSummary} speed={20} />
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6 items-start">
                    {/* Members List */}
                    <div className="lg:col-span-1 bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-6">
                        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><FiUsers className="text-blue-400" /> Members ({clubMembers.length})</h3>
                        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                            {clubMembers.length === 0 ? (
                                <p className="text-neutral-500 text-sm">No members added yet.</p>
                            ) : (
                                clubMembers.map(member => (
                                    <div key={member.id} className="bg-neutral-900/50 p-3 rounded-xl border border-neutral-800/50 flex justify-between items-center">
                                        <div>
                                            <p className="text-white text-sm font-medium">{member.students?.full_name}</p>
                                            <p className="text-neutral-500 text-xs">ID: {member.students?.admission_number}</p>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Activities List */}
                    <div className="lg:col-span-2 bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-6">
                        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><FiActivity className="text-purple-400" /> Event & Activity Logs</h3>
                        <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                            {clubActivities.length === 0 ? (
                                <p className="text-neutral-500 text-sm">No activities logged yet.</p>
                            ) : (
                                clubActivities.map(activity => (
                                    <ActivityCard key={activity.id} activity={activity} />
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Clubs & Organizations</h1>
                    <p className="text-neutral-400 mt-1">Manage school clubs, in-charge faculty, and track overall activities.</p>
                </div>
                <button 
                    onClick={handleOpenCreateModal}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-indigo-900/20 flex items-center gap-2"
                >
                    <FiPlus /> Create Club
                </button>
            </div>

            {clubs.length === 0 ? (
                <div className="text-center py-20 bg-neutral-900/30 border border-neutral-800/50 rounded-2xl">
                    <FiUsers className="w-12 h-12 text-neutral-600 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-neutral-300">No clubs created yet</h3>
                    <p className="text-neutral-500 mt-2 max-w-md mx-auto">Start building your school's extracurricular ecosystem by creating a club and assigning an in-charge teacher.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {clubs.map(club => (
                        <motion.div 
                            key={club.id}
                            whileHover={{ y: -4 }}
                            onClick={() => handleViewClub(club)}
                            className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 cursor-pointer hover:border-indigo-500/50 transition-all shadow-xl shadow-black/20 group"
                        >
                            <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center mb-4 group-hover:bg-indigo-500/20 transition-colors">
                                <FiStar className="w-6 h-6 text-indigo-400" />
                            </div>
                            <h3 className="text-xl font-semibold text-white mb-2">{club.name}</h3>
                            <div className="flex items-center text-sm text-neutral-400 gap-2 mb-4">
                                <FiUser className="text-emerald-500" />
                                <span>In-charge: <span className="text-neutral-200">{club.teachers?.full_name || 'Unassigned'}</span></span>
                            </div>
                            <div className="flex justify-between items-center pt-4 border-t border-neutral-800/60 mt-auto">
                                <span className="text-xs text-neutral-500">Formed: {new Date(club.created_at).toLocaleDateString()}</span>
                                <span className="text-indigo-400 text-sm font-medium flex items-center gap-1 group-hover:translate-x-1 transition-transform">View Details &rarr;</span>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Create Club Modal */}
            <AnimatePresence>
                {isCreateModalOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-md shadow-2xl"
                        >
                            <div className="flex justify-between items-center p-6 border-b border-neutral-800">
                                <h3 className="text-xl font-semibold text-white">Create New Club</h3>
                                <button onClick={() => setIsCreateModalOpen(false)} className="text-neutral-500 hover:text-white transition-colors">
                                    <FiX className="w-5 h-5" />
                                </button>
                            </div>
                            <form onSubmit={handleCreateClub} className="p-6 space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-neutral-400 mb-2">Club Name</label>
                                    <input 
                                        type="text" 
                                        required
                                        value={clubName}
                                        onChange={(e) => setClubName(e.target.value)}
                                        placeholder="e.g., Robotics Club, Debate Society"
                                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-neutral-400 mb-2">Assign In-charge Teacher</label>
                                    <div className="relative" ref={dropdownRef}>
                                        <div 
                                            onClick={() => setIsTeacherDropdownOpen(!isTeacherDropdownOpen)}
                                            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white cursor-pointer flex justify-between items-center focus-within:border-indigo-500 transition-colors"
                                        >
                                            <span className={selectedTeacherId ? 'text-white' : 'text-neutral-500'}>
                                                {selectedTeacherId 
                                                    ? availableTeachers.find(t => t.id === selectedTeacherId)?.full_name 
                                                    : '-- Select a Teacher --'
                                                }
                                            </span>
                                            <FiChevronDown className={`text-neutral-400 transition-transform ${isTeacherDropdownOpen ? 'rotate-180' : ''}`} />
                                        </div>
                                        
                                        <AnimatePresence>
                                            {isTeacherDropdownOpen && (
                                                <motion.div 
                                                    initial={{ opacity: 0, y: -10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -10 }}
                                                    className="absolute z-50 w-full mt-2 bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl overflow-hidden"
                                                >
                                                    <div className="p-3 border-b border-neutral-800 bg-neutral-950/50">
                                                        <div className="relative">
                                                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                                                            <input 
                                                                type="text"
                                                                autoFocus
                                                                placeholder="Search teacher..."
                                                                value={teacherSearchTerm}
                                                                onChange={(e) => setTeacherSearchTerm(e.target.value)}
                                                                className="w-full bg-neutral-800/50 text-white text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="max-h-60 overflow-y-auto p-1">
                                                        {availableTeachers
                                                            .filter(t => t.full_name.toLowerCase().includes(teacherSearchTerm.toLowerCase()))
                                                            .map(t => (
                                                                <div 
                                                                    key={t.id}
                                                                    onClick={() => {
                                                                        setSelectedTeacherId(t.id);
                                                                        setIsTeacherDropdownOpen(false);
                                                                        setTeacherSearchTerm('');
                                                                    }}
                                                                    className={`px-4 py-3 text-sm cursor-pointer rounded-lg transition-colors flex items-center justify-between ${selectedTeacherId === t.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-neutral-300 hover:bg-neutral-800'}`}
                                                                >
                                                                    {t.full_name}
                                                                    {selectedTeacherId === t.id && <FiStar className="text-indigo-400 w-4 h-4" />}
                                                                </div>
                                                        ))}
                                                        {availableTeachers.filter(t => t.full_name.toLowerCase().includes(teacherSearchTerm.toLowerCase())).length === 0 && (
                                                            <div className="p-4 text-center text-sm text-neutral-500">No teachers found.</div>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </div>
                                <div className="pt-4">
                                    <button 
                                        type="submit" 
                                        disabled={isSubmitting}
                                        className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-neutral-800 disabled:text-neutral-500 text-white font-medium py-3 rounded-xl transition-colors"
                                    >
                                        {isSubmitting ? 'Creating...' : 'Establish Club'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ClubsTab;
