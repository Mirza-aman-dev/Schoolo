import React from 'react';
import { useAuth } from '../../context/AuthContext';
import TermResultsView from '../../components/shared/TermResultsView';

const StudentResults = () => {
    const { currentUser } = useAuth();

    if (!currentUser) return null;

    return (
        <TermResultsView 
            studentId={currentUser.id} 
            schoolId={currentUser.school_id} 
        />
    );
};

export default StudentResults;
