import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiUser, FiLock, FiCheck } from 'react-icons/fi';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

const TeacherProfileModal = ({ isOpen, onClose }) => {
    const { currentUser, login } = useAuth();
    const [activeTab, setActiveTab] = useState('profile');
    const [isLoading, setIsLoading] = useState(false);
    
    // Profile State
    const [fullName, setFullName] = useState('');
    
    // Security State
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [statusMessage, setStatusMessage] = useState(null);

    useEffect(() => {
        if (isOpen && currentUser) {
            fetchTeacherData();
            setStatusMessage(null);
            setNewPassword('');
            setConfirmPassword('');
        }
    }, [isOpen, currentUser]);

    const fetchTeacherData = async () => {
        const { data } = await supabase
            .from('teachers')
            .select('full_name, access_password')
            .eq('id', currentUser.id)
            .single();
            
        if (data) {
            setFullName(data.full_name || '');
            setCurrentPassword(data.access_password || '');
        }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setStatusMessage(null);

        const { error } = await supabase
            .from('teachers')
            .update({ full_name: fullName })
            .eq('id', currentUser.id);

        if (error) {
            setStatusMessage({ type: 'error', text: error.message });
        } else {
            setStatusMessage({ type: 'success', text: 'Profile updated successfully!' });
            // Update Auth Context so UI reflects new name immediately
            login({ ...currentUser, username: fullName });
        }
        setIsLoading(false);
    };

    const handleUpdatePassword = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setStatusMessage(null);

        if (newPassword !== confirmPassword) {
            setStatusMessage({ type: 'error', text: 'New passwords do not match.' });
            setIsLoading(false);
            return;
        }

        if (newPassword.length < 6) {
            setStatusMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
            setIsLoading(false);
            return;
        }

        const { error } = await supabase
            .from('teachers')
            .update({ access_password: newPassword })
            .eq('id', currentUser.id);

        if (error) {
            setStatusMessage({ type: 'error', text: error.message });
        } else {
            setStatusMessage({ type: 'success', text: 'Password secured successfully!' });
            setCurrentPassword(newPassword);
            setNewPassword('');
            setConfirmPassword('');
        }
        setIsLoading(false);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                exit={{ opacity: 0 }} 
                onClick={onClose}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            
            <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }} 
                animate={{ opacity: 1, scale: 1, y: 0 }} 
                className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden relative z-10"
            >
                {/* Header */}
                <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                    <h2 className="text-lg font-medium text-white">Teacher Settings</h2>
                    <button onClick={onClose} className="p-2 text-neutral-500 hover:text-white rounded-lg transition-colors hover:bg-neutral-800">
                        <FiX className="w-5 h-5" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-neutral-800">
                    <button 
                        onClick={() => { setActiveTab('profile'); setStatusMessage(null); }}
                        className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === 'profile' ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5' : 'border-transparent text-neutral-500 hover:text-neutral-300'}`}
                    >
                        <div className="flex items-center justify-center gap-2">
                            <FiUser className="w-4 h-4" /> Profile
                        </div>
                    </button>
                    <button 
                        onClick={() => { setActiveTab('security'); setStatusMessage(null); }}
                        className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === 'security' ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5' : 'border-transparent text-neutral-500 hover:text-neutral-300'}`}
                    >
                        <div className="flex items-center justify-center gap-2">
                            <FiLock className="w-4 h-4" /> Security
                        </div>
                    </button>
                </div>

                {/* Content */}
                <div className="p-6">
                    {statusMessage && (
                        <div className={`p-3 rounded-lg text-sm mb-6 flex items-start gap-2 ${statusMessage.type === 'error' ? 'bg-rose-950/30 text-rose-400 border border-rose-900/50' : 'bg-emerald-950/30 text-emerald-400 border border-emerald-900/50'}`}>
                            {statusMessage.type === 'success' && <FiCheck className="w-4 h-4 mt-0.5 shrink-0" />}
                            {statusMessage.text}
                        </div>
                    )}

                    <AnimatePresence mode="wait">
                        {activeTab === 'profile' ? (
                            <motion.form 
                                key="profile"
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 10 }}
                                onSubmit={handleUpdateProfile}
                                className="space-y-5"
                            >
                                <div>
                                    <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2">Full Name</label>
                                    <input 
                                        type="text" 
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        className="w-full bg-[#050505] border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500/50 transition-colors"
                                        required
                                    />
                                </div>
                                
                                <button 
                                    type="submit" 
                                    disabled={isLoading}
                                    className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-medium py-3 rounded-lg text-sm transition-colors flex justify-center items-center gap-2"
                                >
                                    {isLoading ? 'Updating...' : 'Save Profile Details'}
                                </button>
                            </motion.form>
                        ) : (
                            <motion.form 
                                key="security"
                                initial={{ opacity: 0, x: 10 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -10 }}
                                onSubmit={handleUpdatePassword}
                                className="space-y-4"
                            >
                                <div>
                                    <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2">Current Access Password</label>
                                    <input 
                                        type="text" 
                                        value={currentPassword}
                                        readOnly
                                        className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-3 text-sm text-neutral-400 cursor-not-allowed font-mono"
                                    />
                                    <p className="text-[10px] text-neutral-500 mt-1">Fetched automatically for your convenience.</p>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2">New Password</label>
                                    <input 
                                        type="password" 
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        className="w-full bg-[#050505] border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500/50 transition-colors font-mono tracking-widest"
                                        required
                                        minLength={6}
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2">Confirm New Password</label>
                                    <input 
                                        type="password" 
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="w-full bg-[#050505] border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500/50 transition-colors font-mono tracking-widest"
                                        required
                                        minLength={6}
                                    />
                                </div>
                                
                                <button 
                                    type="submit" 
                                    disabled={isLoading}
                                    className="w-full bg-indigo-500 hover:bg-indigo-400 text-white font-medium py-3 rounded-lg text-sm transition-colors flex justify-center items-center gap-2 mt-2"
                                >
                                    {isLoading ? 'Securing...' : 'Update Password'}
                                </button>
                            </motion.form>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </div>
    );
};

export default TeacherProfileModal;
