# Schoolo - The School Automation System

Schoolo is a comprehensive, modern school automation ecosystem built with React and Tailwind CSS, leveraging Supabase for its backend infrastructure. Designed to streamline educational operations, it features a highly modular architecture that caters to various institutional roles, providing tailored dashboards and tools for administrators, headmasters, teachers, students, and parents.

## Key Features

*   **Role-Based Portals:** Dedicated, secure interfaces for Super Admins, Headmasters, Teachers, Students, and Parents.
*   **Academic Management:** Robust tools for managing academic terms, evaluating student performance, generating results matrices, and distributing automated digital report cards.
*   **Dynamic Timetable Engine:** Advanced scheduling system featuring real-time substitution management, leave tracking, and dynamic period allocation based on working days and holidays.
*   **Class & Subject Mapping:** Intelligently maps teachers to specific subjects and classes, ensuring secure, authorized access for grades and attendance entries.
*   **Smart Analytics & Dashboards:** Visual data summaries of academic performance, attendance records, and school-wide efficacy metrics.
*   **360 Student Tracking:** Deep insights into student behavioral remarks, academic trajectories, and personalized AI-driven narratives for parents.

## Tech Stack

*   **Frontend:** React, Tailwind CSS, Framer Motion (for fluid animations)
*   **Backend / Database:** Supabase (PostgreSQL, Authentication, Row Level Security)
*   **Icons & Assets:** React Icons (Feather Icons)
*   **Export Tools:** jsPDF & jsPDF-AutoTable (for secure PDF generation)

## Getting Started

1. Clone the repository
2. Install dependencies with `npm install`
3. Link your Supabase backend by providing the URL and Anon Key in your local `.env` file.
4. Run the development server with `npm start`
