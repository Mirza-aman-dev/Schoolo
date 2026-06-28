import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { FiX, FiUser, FiShield, FiLogOut } from 'react-icons/fi';

const ProfileSettingsModal = ({ isOpen, onClose }) => {
  const { currentUser, logout } = useAuth();
  
  const [activeTab, setActiveTab] = useState('profile');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Password Reset State
  const [passwords, setPasswords] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');

  if (!currentUser || !isOpen) return null;

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPassError(''); 
    setPassSuccess('');
    
    if (passwords.newPassword !== passwords.confirmPassword) {
        setPassError("New passwords do not match.");
        return;
    }

    if (passwords.newPassword.length < 6) {
        setPassError("Password must be at least 6 characters long.");
        return;
    }

    setIsSubmitting(true);
    
    // DYNAMIC TABLE ROUTING FIX
    let table = 'teachers';
    const role = currentUser.role?.toUpperCase();
    if (role === 'HM') table = 'hm_users';
    else if (role === 'STUDENT') table = 'students';
    else if (role === 'PARENT') table = 'parents';

    try {
        // 1. Verify old password
        const { data: userRecord, error: fetchError } = await supabase
            .from(table)
            .select('access_password')
            .eq('id', currentUser.id)
            .single();

        if (fetchError || !userRecord || userRecord.access_password !== passwords.oldPassword) {
            setPassError("Incorrect current password.");
            setIsSubmitting(false);
            return;
        }

        // 2. Update with new password
        const { error: updateError } = await supabase
            .from(table)
            .update({ access_password: passwords.newPassword })
            .eq('id', currentUser.id);

        if (updateError) throw updateError;

        setPassSuccess("Security protocol updated. Password changed successfully.");
        setPasswords({ oldPassword: '', newPassword: '', confirmPassword: '' });
        
    } catch (err) {
        setPassError("System error during update: " + err.message);
    }
    
    setIsSubmitting(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <motion.div 
            initial={{ y: 20, scale: 0.95 }} 
            animate={{ y: 0, scale: 1 }} 
            exit={{ y: 20, scale: 0.95 }} 
            className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            
            {/* Header */}
            <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-neutral-900/30 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>
              <div className="flex gap-4 items-center relative z-10">
                <div className="w-12 h-12 rounded-full bg-indigo-950/50 flex items-center justify-center text-lg font-bold text-indigo-400 border border-indigo-900/50 shadow-inner">
                  {currentUser.username ? currentUser.username.charAt(0).toUpperCase() : 'U'}
                </div>
                <div>
                  <h2 className="text-lg font-medium text-white truncate max-w-[200px]">{currentUser.full_name || currentUser.username || 'System User'}</h2>
                  <p className="text-[10px] text-neutral-400 font-mono mt-0.5 uppercase tracking-widest">{currentUser.role}</p>
                </div>
              </div>
              <button onClick={onClose} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full transition-colors relative z-10">
                  <FiX />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-neutral-800 bg-[#050505] px-4 pt-2">
              <button 
                onClick={() => setActiveTab('profile')} 
                className={`px-4 py-3 text-xs font-medium border-b-2 transition-all flex items-center gap-1.5 ${activeTab === 'profile' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-neutral-500 hover:text-white'}`}
              >
                  <FiUser /> Account Info
              </button>
              <button 
                onClick={() => setActiveTab('security')} 
                className={`px-4 py-3 text-xs font-medium border-b-2 transition-all flex items-center gap-1.5 ${activeTab === 'security' ? 'border-amber-500 text-amber-400' : 'border-transparent text-neutral-500 hover:text-white'}`}
              >
                  <FiShield /> Security
              </button>
            </div>

            {/* Content Area */}
            <div className="p-6 bg-[#050505] min-h-[250px]">
              
              {/* PROFILE TAB */}
              {activeTab === 'profile' && (
                  <div className="space-y-4">
                      <div className="bg-neutral-900/40 p-4 rounded-xl border border-neutral-800">
                          <span className="text-[10px] uppercase text-neutral-500 tracking-wider">Registered Email / Username</span>
                          <div className="text-sm text-white mt-1 font-mono truncate">{currentUser.email || currentUser.username}</div>
                      </div>
                      <div className="bg-neutral-900/40 p-4 rounded-xl border border-neutral-800">
                          <span className="text-[10px] uppercase text-neutral-500 tracking-wider">School ID Parameter</span>
                          <div className="text-sm text-neutral-400 mt-1 font-mono">{currentUser.school_id}</div>
                      </div>
                      
                      <button 
                        onClick={logout} 
                        className="w-full mt-6 bg-rose-950/20 text-rose-500 border border-rose-900/40 py-3.5 rounded-xl text-sm font-medium hover:bg-rose-950/40 hover:border-rose-500/50 transition-all flex items-center justify-center gap-2"
                      >
                          <FiLogOut /> Sign Out / Disconnect
                      </button>
                  </div>
              )}

              {/* SECURITY TAB */}
              {activeTab === 'security' && (
                  <form onSubmit={handlePasswordChange} className="space-y-4">
                      {passError && <div className="bg-rose-950/50 border border-rose-900/50 text-rose-400 text-[11px] p-3 rounded-lg flex items-start gap-2"><FiX className="shrink-0 mt-0.5" />{passError}</div>}
                      {passSuccess && <div className="bg-emerald-950/50 border border-emerald-900/50 text-emerald-400 text-[11px] p-3 rounded-lg">{passSuccess}</div>}
                      
                      <div className="space-y-1">
                          <label className="text-[10px] uppercase text-neutral-500 tracking-wider">Current Password</label>
                          <input 
                            required 
                            type="password" 
                            value={passwords.oldPassword} 
                            onChange={e => setPasswords({...passwords, oldPassword: e.target.value})} 
                            className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500 font-mono transition-colors" 
                          />
                      </div>
                      <div className="space-y-1">
                          <label className="text-[10px] uppercase text-neutral-500 tracking-wider">New Password</label>
                          <input 
                            required 
                            type="password" 
                            value={passwords.newPassword} 
                            onChange={e => setPasswords({...passwords, newPassword: e.target.value})} 
                            className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500 font-mono transition-colors" 
                          />
                      </div>
                      <div className="space-y-1">
                          <label className="text-[10px] uppercase text-neutral-500 tracking-wider">Confirm New Password</label>
                          <input 
                            required 
                            type="password" 
                            value={passwords.confirmPassword} 
                            onChange={e => setPasswords({...passwords, confirmPassword: e.target.value})} 
                            className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500 font-mono transition-colors" 
                          />
                      </div>
                      
                      <button 
                        type="submit" 
                        disabled={isSubmitting} 
                        className="w-full mt-4 bg-amber-600 hover:bg-amber-500 text-black py-3 rounded-xl text-sm font-semibold transition-all shadow-[0_0_15px_rgba(245,158,11,0.2)] disabled:opacity-50"
                      >
                          {isSubmitting ? 'Verifying...' : 'Update Security Protocol'}
                      </button>
                  </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ProfileSettingsModal;