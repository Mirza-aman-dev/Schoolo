import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// --- LAYOUTS ---
import PrincipalLayout from './layouts/PrincipalLayout';
import HMLayout from './layouts/HMLayout';
import TeacherLayout from './layouts/TeacherLayout';
import ParentLayout from './layouts/ParentLayout'; // NEW
import StudentLayout from './layouts/StudentLayout'; // NEW

// --- PAGES & COMPONENTS ---
import Login from './pages/Login';
import SuperAdminDashboard from './features/admin/SuperAdminDashboard';

import PrincipalDashboard from './features/principal/Dashboard';
import PrincipalTeachers from './features/principal/TeachersTab';
import PrincipalStudents from './features/principal/StudentsTab';
import PrincipalAcademicCalendar from './features/principal/PrincipalAcademicCalendar.jsx';
import ParentsTab from './features/principal/ParentsTab.jsx';
import ClassesTab from './features/principal/ClassesTab.jsx';
import PrincipalNotifications from './features/principal/NotificationsTab.jsx';
import PrincipalClubs from './features/principal/ClubsTab.jsx';

import HMDashboard from './features/hm/Dashboard';
import HMTeachers from './features/hm/TeachersTab';
import HMClasses from './features/hm/ClassesTab';
import HMClassRegistry from './features/hm/HMClassRegistry.jsx'
import HMAcademicCalendar from './features/hm/HMAcademicCalendar.jsx'
import HMTermTab from './features/hm/HMTermTab.jsx';

import TeacherDashboard from './features/teacher/Dashboard';
import ClassRegistry from './features/teacher/ClassRegistry';
import ClassTimetable from './features/teacher/ClassTimetable.jsx';
import ClassAttendance from './features/teacher/ClassAttendance';
import LeaveManagement from './features/teacher/LeaveManagement';
import TeacherClasses from './features/teacher/TeacherClasses';
import MyAttendance from './features/teacher/MyAttendance';
import LessonPlanner from './features/teacher/LessonPlanner';
import TeacherClubs from './features/teacher/ClubsTab.jsx';

import ParentDashboard from './features/parent/Dashboard';
import ParentAcademics from './features/parent/ParentAcademics'
import ParentResults from './features/parent/ParentResults.jsx';
import ParentBehavior from './features/parent/ParentBehavior.jsx';
import ParentBroadcasts from './features/parent/ParentBroadcasts.jsx';
import ParentCalendar from './features/parent/ParentCalendar.jsx';

import StudentDashboard from './features/student/Dashboard';
import StudentAcademics from './features/student/StudentAcademics.jsx';
import StudentResults from './features/student/StudentResults.jsx';
import StudentTrackers from './features/student/StudentTrackers.jsx';
import StudentDirectory from './features/student/StudentDirectory.jsx';
import StudentClassProfile from './features/student/StudentClassProfile.jsx';
import StudentNotifications from './features/student/NotificationsTab.jsx';

const getDashboardRoute = (role) => {
  if (role === 'SuperAdmin') return '/super-admin';
  if (role === 'Principal') return '/principal/dashboard';
  if (role === 'HeadMaster') return '/hm/dashboard';
  if (role === 'Teacher') return '/teacher/dashboard';
  if (role === 'Parent') return '/parent/dashboard'; // NEW
  if (role === 'Student') return '/student/dashboard'; // NEW
  return '/login';
};

const ProtectedRoute = ({ allowedRoles }) => {
  const { currentUser } = useAuth();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={getDashboardRoute(currentUser.role)} replace />;
  }
  return <Outlet />;
};

const AppRoutes = () => {
  const { currentUser } = useAuth();

  return (
    <Router>
      <Routes>
        <Route path="/login" element={currentUser ? <Navigate to={getDashboardRoute(currentUser.role)} replace /> : <Login />} />

        <Route element={<ProtectedRoute allowedRoles={['SuperAdmin']} />}><Route path="/super-admin" element={<SuperAdminDashboard />} /></Route>

        <Route element={<ProtectedRoute allowedRoles={['Principal']} />}>
          <Route path="/principal" element={<PrincipalLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<PrincipalDashboard />} />
            <Route path="teachers" element={<PrincipalTeachers />} />
            <Route path="students" element={<PrincipalStudents />} />
            <Route path="parents" element={<ParentsTab />} />
            <Route path="classes" element={<ClassesTab />} />
            <Route path="notifications" element={<PrincipalNotifications />} />
            <Route path="clubs" element={<PrincipalClubs />} />
            <Route path="calendar" element={<PrincipalAcademicCalendar />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['HeadMaster']} />}>
          <Route path="/hm" element={<HMLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<HMDashboard />} />
            <Route path="teachers" element={<HMTeachers />} />
            <Route path="classes" element={<HMClasses />} />
            <Route path="classes/:classId" element={<HMClassRegistry />} />
            <Route path="/hm/calender" element={<HMAcademicCalendar />} />
            <Route path="/hm/term" element={<HMTermTab />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['Teacher']} />}>
          <Route path="/teacher" element={<TeacherLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<TeacherDashboard />} />
            <Route path="registry" element={<ClassRegistry />} />
            <Route path="timetable" element={<ClassTimetable />} />
            <Route path="attendance" element={<ClassAttendance />} />
            <Route path="classes" element={<TeacherClasses />} />
            <Route path="my-attendance" element={<MyAttendance />} />
            <Route path="lesson-planner" element={<LessonPlanner />} />
            <Route path="leaves" element={<LeaveManagement />} />
            <Route path="clubs" element={<TeacherClubs />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>
        </Route>

        {/* --- NEW: PARENT ROUTES --- */}
        <Route element={<ProtectedRoute allowedRoles={['Parent']} />}>
          <Route path="/parent" element={<ParentLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<ParentDashboard />} />
            <Route path="academics" element={<ParentAcademics />} />
            <Route path="results" element={<ParentResults />} />
            <Route path="behavior" element={<ParentBehavior />} />
            <Route path="communications" element={<ParentBroadcasts />} />
            <Route path="calendar" element={<ParentCalendar />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>
        </Route>

        {/* --- NEW: STUDENT ROUTES --- */}
        <Route element={<ProtectedRoute allowedRoles={['Student']} />}>
          <Route path="/student" element={<StudentLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path='/student/academics' element={<StudentAcademics/>} />
            <Route path='/student/results' element={<StudentResults/>} />
            <Route path='/student/trackers' element={<StudentTrackers/>} />
            <Route path='/student/directory' element={<StudentDirectory/>} />
            <Route path='/student/profile' element={<StudentClassProfile/>} />
            <Route path='/student/notifications' element={<StudentNotifications/>} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>
        </Route>

        <Route path="/" element={<Navigate to={currentUser ? getDashboardRoute(currentUser.role) : "/login"} replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

const App = () => <AuthProvider><AppRoutes /></AuthProvider>;
export default App;