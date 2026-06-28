import React from 'react';
import { useOutletContext } from 'react-router-dom';
import TermResultsView from '../../components/shared/TermResultsView';

const ParentResults = () => {
    const { selectedChild } = useOutletContext();

    if (!selectedChild) return null;

    return (
        <TermResultsView 
            studentId={selectedChild.id} 
            schoolId={selectedChild.school_id} 
        />
    );
};

export default ParentResults;
