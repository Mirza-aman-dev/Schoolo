import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const Login = () => {
    const { login } = useAuth();
    const [credentials, setCredentials] = useState({ username: '', password: '' });
    const [error, setError] = useState(null);
    const [isAuthenticating, setIsAuthenticating] = useState(false);

    const handleInputChange = (e) => {
        setCredentials(prev => ({ ...prev, [e.target.name]: e.target.value }));
        setError(null); 
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setIsAuthenticating(true);
        setError(null);

        // --- DEVELOPER OVERRIDE ---
        if (credentials.username === 'admin@gmail.com' && credentials.password === 'admin') {
            login({ id: 'super-admin-id', username: 'Super Admin', role: 'SuperAdmin' });
            setIsAuthenticating(false);
            return;
        }

        try {
            let userData = null;
            let assignedRole = '';

            // 1. Check Principal
            const { data: principalData } = await supabase
                .from('principals')
                .select('*, schools(school_name)')
                .eq('username', credentials.username)
                .eq('access_password', credentials.password)
                .limit(1)
                .maybeSingle();
            if (principalData) { userData = principalData; assignedRole = 'Principal'; }

            // 2. Check Head Master
            if (!userData) {
                const { data: hmData } = await supabase
                    .from('head_masters')
                    .select('*, schools(school_name)')
                    .eq('username', credentials.username)
                    .eq('access_password', credentials.password)
                    .limit(1)
                    .maybeSingle();
                if (hmData) { userData = hmData; assignedRole = 'HeadMaster'; }
            }

            // 3. Check Teacher
            if (!userData) {
                const { data: teacherData } = await supabase
                    .from('teachers')
                    .select('*, schools(school_name)')
                    .eq('email', credentials.username)
                    .eq('access_password', credentials.password)
                    .limit(1)
                    .maybeSingle();
                if (teacherData) { userData = teacherData; assignedRole = 'Teacher'; }
            }

            // 4. Check Parent
            if (!userData) {
                const { data: parentData } = await supabase
                    .from('parents')
                    .select('*, schools(school_name)')
                    .eq('username', credentials.username)
                    .eq('access_password', credentials.password)
                    .limit(1)
                    .maybeSingle();
                if (parentData) { userData = parentData; assignedRole = 'Parent'; }
            }

            // 5. Check Student
            if (!userData) {
                const { data: studentData } = await supabase
                    .from('students')
                    .select('*, schools(school_name)')
                    .eq('username', credentials.username)
                    .eq('access_password', credentials.password)
                    .limit(1)
                    .maybeSingle();
                if (studentData) { userData = studentData; assignedRole = 'Student'; }
            }

            if (!userData) {
                setError("Invalid credentials or unauthorized access.");
                setIsAuthenticating(false);
                return;
            }

            // --- DATABASE ONLINE STATUS TOGGLE ---
            // We only need to track online status for faculty (Teachers, HMs, Principals)
            const tableToUpdate = assignedRole === 'Teacher' ? 'teachers' : 
                                  assignedRole === 'HeadMaster' ? 'head_masters' : 
                                  assignedRole === 'Principal' ? 'principals' : null;

            if (tableToUpdate) {
                await supabase.from(tableToUpdate).update({ is_online: true }).eq('id', userData.id);
            }

            // Set session context based on role
            login({
                id: userData.id,
                username: userData.parent_names || userData.full_name || userData.username, 
                school_id: userData.school_id,
                school_name: userData.schools?.school_name,
                role: assignedRole,
                class_id: userData.class_id || null // Ensure class_id is passed if available
            });

        } catch (err) {
            console.error(err);
            setError("System error during authentication.");
        }

        setIsAuthenticating(false);
    };

    return (
        <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4 font-sans relative overflow-hidden">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-neutral-900/20 blur-[120px] rounded-full pointer-events-none"></div>

            <div className="w-full max-w-md z-10">
                <div className="text-center mb-10">
                    <h1 className="text-3xl font-light tracking-tight text-white mb-2">Schoolo</h1>
                    <p className="text-sm text-neutral-500 uppercase tracking-widest">Global Ecosystem Access</p>
                </div>

                <div className="bg-[#0a0a0a] border border-neutral-800/80 rounded-2xl shadow-2xl p-8 backdrop-blur-xl">
                    <form onSubmit={handleLogin} className="space-y-6">

                        {error && (
                            <div className="bg-rose-950/30 border border-rose-900/50 text-rose-400 px-4 py-3 rounded-lg text-xs flex items-center gap-2">
                                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                {error}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <label className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">Official Username</label>
                            <input
                                required
                                name="username"
                                value={credentials.username}
                                onChange={handleInputChange}
                                type="email"
                                placeholder="id@schoolo.com"
                                className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">Access Protocol (Password)</label>
                            <input
                                required
                                name="password"
                                value={credentials.password}
                                onChange={handleInputChange}
                                type="password"
                                placeholder="••••••••••"
                                className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600 font-mono tracking-widest"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isAuthenticating}
                            className="w-full bg-white text-black py-3.5 rounded-lg text-sm font-medium hover:bg-neutral-200 transition-all flex justify-center items-center gap-2 disabled:opacity-50 mt-4"
                        >
                            {isAuthenticating ? (
                                <>
                                    <svg className="w-4 h-4 animate-spin text-black" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                    Authenticating...
                                </>
                            ) : (
                                'Initiate Secure Session'
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Login;