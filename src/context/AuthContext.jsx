import React, { createContext, useState, useContext, useEffect } from 'react';
import { supabase } from '../lib/supabase'; // NEW: Imported Supabase to handle DB updates

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = localStorage.getItem('schoolo_session');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const login = (userData) => {
    setCurrentUser(userData);
    localStorage.setItem('schoolo_session', JSON.stringify(userData)); 
  };

  const logout = async () => {
    if (currentUser) {
      const tableToUpdate = currentUser.role === 'Teacher' ? 'teachers' : 
                            currentUser.role === 'HeadMaster' ? 'head_masters' : 
                            currentUser.role === 'Principal' ? 'principals' : null;
      if (tableToUpdate) {
        // Toggle offline gracefully in DB on explicit logout
        await supabase.from(tableToUpdate).update({ is_online: false }).eq('id', currentUser.id);
      }
    }
    setCurrentUser(null);
    localStorage.removeItem('schoolo_session'); 
  };

  // --- SMART VISIBILITY TRACKING ---
  // Tracks if the user minimizes the app, switches tabs, or closes the window
  useEffect(() => {
    if (!currentUser || ['Parent', 'Student', 'SuperAdmin'].includes(currentUser.role)) return;

    const tableToUpdate = currentUser.role === 'Teacher' ? 'teachers' : 
                          currentUser.role === 'HeadMaster' ? 'head_masters' : 
                          currentUser.role === 'Principal' ? 'principals' : null;

    if (!tableToUpdate) return;

    const setOnlineStatus = (status) => {
        supabase.from(tableToUpdate).update({ is_online: status }).eq('id', currentUser.id).then();
    };

    // If the browser tab visibility changes (e.g. switching tabs or minimizing mobile browser)
    const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
            setOnlineStatus(true);
        } else {
            setOnlineStatus(false);
        }
    };

    // If the user completely closes the tab/browser window
    const handleBeforeUnload = () => {
        setOnlineStatus(false);
    };

    // Failsafe: Set to true if the component successfully mounts while they have an active session
    if (document.visibilityState === 'visible') {
        setOnlineStatus(true);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [currentUser]);

  return (
    <AuthContext.Provider value={{ currentUser, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);