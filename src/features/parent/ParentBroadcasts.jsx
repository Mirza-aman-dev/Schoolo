import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { FiBell, FiAlertCircle, FiBookOpen, FiInfo } from 'react-icons/fi';

const ParentBroadcasts = () => {
  const { currentUser } = useAuth();
  const { selectedChild } = useOutletContext();
  const [isLoading, setIsLoading] = useState(true);
  const [broadcasts, setBroadcasts] = useState([]);
  const [filterType, setFilterType] = useState('All');

  useEffect(() => {
    if (selectedChild) fetchBroadcasts();
  }, [selectedChild]);

  const fetchBroadcasts = async () => {
    setIsLoading(true);
    // Fetch system notifications targeting Parents or this specific child's class/user
    const { data: messages, error } = await supabase
        .from('system_notifications')
        .select('*')
        .eq('school_id', currentUser.school_id)
        .order('created_at', { ascending: false });

    if (!error && messages) {
        const relevant = messages.filter(n => {
            const roles = n.target_roles || [];
            const hasParentRole = roles.includes('All') || roles.includes('Parent') || roles.includes('Parents');

            if (!hasParentRole) return false;
            
            // 1. User Match (Targeted to this specific child)
            if (n.target_user_id) {
                return n.target_user_id === selectedChild.id;
            }
            
            // 2. Class Match (Targeted to this child's class)
            if (n.target_class_id) {
                return n.target_class_id === selectedChild.class_id;
            }
            
            // 3. Global Match
            return true;
        });
        setBroadcasts(relevant);
    }
    setIsLoading(false);
  };

  const filteredBroadcasts = filterType === 'All' ? broadcasts : broadcasts.filter(b => b.message_type === filterType);
  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Syncing communications hub...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-4xl mx-auto space-y-8 pb-12">
      <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-8 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-3">
              <span className="bg-cyan-500/10 text-cyan-500 border border-cyan-500/20 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                  Class {selectedChild.classes?.class_name || 'N/A'} Feed
              </span>
          </div>
          <h2 className="text-2xl font-light text-white mb-2 flex items-center gap-3"><FiBell className="text-cyan-500" /> Faculty Broadcasts</h2>
          <p className="text-sm text-neutral-400 max-w-md">Official announcements, assignment details, and urgent alerts broadcasted directly to your child's class.</p>
        </div>
        <div className="bg-[#050505] border border-neutral-800/80 p-5 rounded-2xl relative z-10 min-w-[150px] text-center shadow-inner">
            <div className="text-3xl font-light text-cyan-400">{broadcasts.length}</div>
            <div className="text-[10px] uppercase tracking-widest text-neutral-500 mt-1">Total Broadcasts</div>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="flex gap-2">
        {['All', 'General', 'Assignment', 'Alert'].map(type => (
            <button key={type} onClick={() => setFilterType(type)} className={`px-5 py-2 rounded-lg text-xs font-medium transition-all ${filterType === type ? 'bg-neutral-800 text-white shadow-md' : 'bg-transparent text-neutral-500 hover:text-white border border-neutral-800'}`}>
                {type}
            </button>
        ))}
      </motion.div>

      <motion.div variants={itemVariants} className="space-y-4">
        {filteredBroadcasts.length === 0 ? (
            <div className="bg-[#0a0a0a] border border-dashed border-neutral-800 rounded-3xl p-16 text-center shadow-xl">
                <FiBell className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
                <h3 className="text-white font-medium mb-1">Inbox Clear</h3>
                <p className="text-sm text-neutral-500">No {filterType !== 'All' ? filterType.toLowerCase() : ''} broadcasts have been transmitted.</p>
            </div>
        ) : (
            filteredBroadcasts.map((broadcast) => {
                let typeColor = 'text-blue-400 bg-blue-500/10 border-blue-900/50';
                let Icon = FiInfo;
                let bgHighlight = 'hover:border-blue-900/50';

                if (broadcast.message_type === 'Alert') {
                    typeColor = 'text-rose-400 bg-rose-500/10 border-rose-900/50'; Icon = FiAlertCircle; bgHighlight = 'hover:border-rose-900/50 border-rose-900/20 shadow-[0_0_15px_rgba(244,63,94,0.05)]';
                } else if (broadcast.message_type === 'Assignment') {
                    typeColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-900/50'; Icon = FiBookOpen; bgHighlight = 'hover:border-emerald-900/50';
                }

                return (
                    <div key={broadcast.id} className={`bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-6 transition-all group shadow-lg ${bgHighlight}`}>
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4">
                            <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center border shadow-inner ${typeColor.replace('text-', 'text-').replace('border-', 'border-').split(' ')[0]} ${typeColor.split(' ')[1]} ${typeColor.split(' ')[2]}`}>
                                    <Icon className="w-4 h-4" />
                                </div>
                                <div>
                                    <span className={`text-[10px] uppercase tracking-widest font-bold px-2 py-0.5 rounded border inline-block mb-1 ${typeColor}`}>{broadcast.message_type}</span>
                                    <p className="text-xs text-neutral-400">From: <span className="text-white font-medium">{broadcast.sender_name}</span> <span className="text-neutral-500 ml-1">({broadcast.sender_role})</span></p>
                                </div>
                            </div>
                            <span className="text-[10px] text-neutral-500 font-mono">{new Date(broadcast.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className="bg-[#050505] border border-neutral-800/60 rounded-xl p-4 ml-0 sm:ml-13 shadow-inner">
                            <p className="text-sm text-neutral-200 leading-relaxed whitespace-pre-wrap">{broadcast.message}</p>
                        </div>
                    </div>
                );
            })
        )}
      </motion.div>
    </motion.div>
  );
};
export default ParentBroadcasts;