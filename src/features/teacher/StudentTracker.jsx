import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';

const StudentTracker = ({ student, onClose, onUpdate }) => {
  const [trackers, setTrackers] = useState([]);
  const [newLog, setNewLog] = useState({ title: '', type: 'Academic', impact_score: 3 });

  useEffect(() => {
    fetchTrackers();
  }, [student.id]);

  const fetchTrackers = async () => {
    const { data } = await supabase.from('student_trackers').select('*').eq('student_id', student.id).order('created_at', { ascending: false });
    if (data) setTrackers(data);
  };

  const assignRole = async (role) => {
    await supabase.from('students').update({ class_role: role }).eq('id', student.id);
    onUpdate(); // Refresh registry
  };

  const addLog = async (e) => {
    e.preventDefault();
    await supabase.from('student_trackers').insert([{ student_id: student.id, ...newLog }]);
    setNewLog({ title: '', type: 'Academic', impact_score: 3 });
    fetchTrackers();
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex justify-end bg-black/60 backdrop-blur-sm">
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} className="w-full max-w-xl bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl p-8 overflow-y-auto">
        <button onClick={onClose} className="text-neutral-500 mb-6 hover:text-white">Close</button>
        
        <h2 className="text-2xl text-white font-light mb-1">{student.full_name}</h2>
        <p className="text-sm text-neutral-500 mb-6 uppercase tracking-widest">{student.class_role}</p>

        {/* Role Assignment */}
        <div className="flex gap-2 mb-8">
          {['Class Leader', 'Deputy', 'Student'].map(role => (
            <button key={role} onClick={() => assignRole(role)} className={`px-4 py-1.5 rounded-full text-xs font-medium border ${student.class_role === role ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-neutral-900 border-neutral-700 text-neutral-400'}`}>
              {role}
            </button>
          ))}
        </div>

        {/* Tracker Logs */}
        <form onSubmit={addLog} className="bg-neutral-900/30 p-5 rounded-xl border border-neutral-800 mb-8">
            <input required placeholder="Log title (e.g. Science Project)" className="w-full bg-transparent text-sm text-white mb-3 outline-none" value={newLog.title} onChange={e => setNewLog({...newLog, title: e.target.value})} />
            <div className="flex gap-3">
                <select className="bg-black text-xs text-neutral-400 p-2 rounded border border-neutral-800" onChange={e => setNewLog({...newLog, type: e.target.value})}>
                    <option>Academic</option><option>Behavioral</option>
                </select>
                <button type="submit" className="bg-white text-black px-4 py-2 text-xs rounded font-medium">Log Data</button>
            </div>
        </form>

        <div className="space-y-4">
            {trackers.map(t => (
                <div key={t.id} className="border-l-2 border-emerald-500 pl-4 py-1">
                    <div className="text-sm text-white">{t.title}</div>
                    <div className="text-[10px] text-neutral-500 uppercase">{t.type} • {new Date(t.created_at).toLocaleDateString()}</div>
                </div>
            ))}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default StudentTracker;