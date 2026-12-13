# CampusFlow – AI-Powered Campus Student Support System

## 1. Project Overview

**CampusFlow** is an AI-powered student support and grievance management platform designed to simplify communication between university students and campus administration.

Students often face difficulties with academic processes, examination registration, hostel facilities, fee payments, scholarships, attendance, library services, and other university-related activities. Existing support systems can involve manual communication, unclear department ownership, delayed responses, and limited request tracking.

CampusFlow provides a centralized platform where students can describe their concerns in natural language. The system helps process, categorize, prioritize, route, and track requests while providing administrators and staff with tools to manage and resolve them efficiently.

The platform also includes an AI-powered conversational assistant called **CampusFlow Companion**, which provides students with an additional way to interact with campus support services.

## 2. Problem Statement

University students frequently encounter problems related to academic administration and campus services. However, there is often no unified and transparent platform through which students can report concerns, identify the responsible department, track progress, and receive timely updates.

Traditional complaint-handling processes rely heavily on manual communication and department-level coordination. This can result in:
- Delayed resolution of student concerns.
- Difficulty identifying the appropriate department.
- Lack of transparency in request status.
- Repeated complaints about unresolved issues.
- Inefficient workload distribution among staff.
- Limited visibility into recurring student problems.
- Poor communication between students, staff, and administrators.

**Our objective is to develop an intelligent, centralized student support system that automates request management and improves coordination between students and university administration.**

## 3. Project Objectives

1. Provide a centralized platform for submitting student concerns.
2. Use AI to understand and categorize student-submitted complaints.
3. Identify the appropriate department for each concern.
4. Automatically assign requests to suitable staff members.
5. Support multiple concerns within a single submission.
6. Provide transparent request tracking and status updates.
7. Notify students about important changes in their requests.
8. Help administrators monitor staff workloads and request resolution.
9. Provide analytics and insights into student concerns.
10. Improve the overall efficiency of campus support services.

## 4. Target Users and Roles

### 4.1 Student

Students are the primary users of CampusFlow.

Functionalities:
- Register and log in.
- View their dashboard.
- Submit concerns using natural language.
- Submit multiple concerns together.
- Review concerns before ticket creation.
- Track submitted requests.
- View request status and updates.
- Receive notifications.
- Interact with CampusFlow Companion.
- Manage their profile.

### 4.2 Staff

Staff members handle requests assigned to their respective departments.

Planned and implemented workflow capabilities include:
- View assigned requests.
- Access student concern details.
- Review request priorities.
- Update request status.
- Work on assigned tickets.
- Maintain communication through request updates.
- Monitor their assigned workload.

### 4.3 Administrator

Administrators oversee the overall support workflow.

Administrative capabilities:
- Monitor student requests.
- Manage departments and support workflows.
- Monitor staff workload.
- Review request assignments.
- Track request progress.
- Access analytics and reports.
- Monitor service-level agreements (SLAs).

Staff registration and management through the Admin Panel is an additional area being considered for the project.

## 5. Core Features

### 5.1 AI-Powered Concern Submission

Students can explain their problems in their own words without needing to understand departmental structures.

Example:

"I am unable to complete my examination registration because the university portal says my account is blocked."

The system is designed to process the concern and support its conversion into a structured support request.

### 5.2 Intelligent Concern Categorization

The AI workflow helps identify the nature of submitted concerns.

Examples of categories:
- Examination and Academics
- Hostel and Accommodation
- Finance and Accounts
- Scholarships
- Library Services
- Attendance
- Technical Support
- Career Guidance

### 5.3 Department Routing

Requests are routed to the appropriate department based on their identified category and workflow rules.

### 5.4 Workload-Based Staff Assignment

The assignment service supports distributing requests according to staff workload rather than relying exclusively on manual assignment.

### 5.5 Multiple Concern Handling

Students can describe more than one concern in a single submission.

The workflow supports processing separate concerns into individually manageable requests.

### 5.6 Request Lifecycle Management

The backend supports a structured ticket lifecycle.

The workflow includes:
- Request submission.
- Concern processing.
- Department routing.
- Staff assignment.
- Request status management.
- Resolution tracking.

### 5.7 Notification System

Students receive persistent notifications regarding relevant request updates.

Notifications help students stay informed without repeatedly contacting the administration.

### 5.8 SLA Management

The workflow includes SLA-related support to help monitor request handling and resolution timelines.

### 5.9 Analytics Dashboard

The analytics module supports monitoring important operational information, including:
- Total requests.
- Request distribution.
- Department-level workload.
- Staff workload.
- Request status.
- Resolution performance.

### 5.10 CampusFlow Companion

CampusFlow Companion is the conversational AI interface available to students.

It provides an additional interaction channel for campus-related assistance and helps students communicate their queries naturally.

## 6. Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- HTML5
- CSS3
- API integration

### Backend
- Python
- FastAPI
- Uvicorn
- Pydantic
- SQLAlchemy

### Database
- PostgreSQL
- SQL-based database operations
- Database migration scripts

### AI Integration
- Gemini API integration
- Natural-language-based student interaction
- AI-assisted concern processing and chatbot functionality

### Development Tools
- Visual Studio Code
- Git and GitHub
- Antigravity
- Postman
- Vercel / Render for deployment

## 7. System Architecture

CampusFlow follows a frontend-backend architecture in which the frontend communicates with backend APIs, while the backend manages authentication, business logic, database operations, workflow processing, and AI-related functionality.

### High-Level Architecture

```text
                 STUDENTS
                    |
                    v
          REACT + VITE FRONTEND
                    |
          ----------------------
          |         |          |
          v         v          v
       Student   Admin      Staff
       Portal    Panel      Panel
          |         |          |
          ----------------------
                    |
                    v
              FASTAPI BACKEND
                    |
       -----------------------------
       |          |                |
       v          v                v
   Auth       Request          AI Services
   Service    Management       / Chatbot
       |          |                |
       |          v                |
       |     Routing Service       |
       |          |                |
       |     Assignment Service   |
       |          |                |
       |     Notification Service |
       |          |                |
       |     Analytics Service    |
       |          |                |
       -----------------------------
                    |
                    v
               POSTGRESQL
```

## 8. Backend Architecture and Services

The backend is developed using FastAPI and follows a modular service-oriented structure.

Important backend components include:

| Component | Responsibility |
|---|---|
| Authentication | User authentication and access management |
| Request Management | Student concern and ticket handling |
| Routing Service | Department-based request routing |
| Assignment Service | Workload-based staff assignment |
| Notification Service | Persistent notification management |
| Analytics Service | Request and operational analytics |
| Staff Module | Staff-related operations |
| Database Layer | Database connectivity and persistence |

### Important Backend Files

The workflow integration includes the following important files:

```text
backend/
├── app/
│   ├── core/
│   ├── database/
│   ├── services/
│   │   ├── routing_service.py
│   │   ├── assignment_service.py
│   │   ├── notification_service.py
│   │   └── analytics_service.py
│   └── ...
├── migrations/
│   └── 002_workflow_integration.sql
└── tests/
```

The exact directory structure may contain additional modules depending on the latest merged branches.

## 9. Student Request Workflow

The primary workflow of CampusFlow is:

```text
Student Opens CampusFlow
          |
          v
Student Describes Concern
          |
          v
AI / Concern Processing
          |
          v
Concern Categorization
          |
          v
Department Identification
          |
          v
Staff Assignment
          |
          v
Ticket Creation
          |
          v
Staff Reviews Request
          |
          v
Request Status Updates
          |
          v
Student Receives Notification
          |
          v
Request Resolution
```

The workflow is intended to minimize manual intervention and improve request-handling efficiency.

## 10. Frontend Modules

The student-facing interface includes the following sections:

| Module | Description |
|---|---|
| Overview | Student dashboard |
| Tell Us What Happened | Submit a new concern |
| My Requests | View submitted requests |
| Updates | View notifications |
| My Profile | Manage student information |
| CampusFlow Companion | AI conversational assistant |

The interface follows a student-friendly design approach, focusing on clarity, accessibility, and ease of use.

## 11. Development and Team Collaboration

The project is being developed collaboratively using GitHub.

Team development practices include:
- Separate feature branches for individual contributions.
- Defined module responsibilities.
- Pull requests for reviewing changes.
- Integration of frontend and backend modules.
- Shared architectural and API documentation.
- Testing before final integration.

Antigravity has also been used as a development assistant for implementing and refining project components.

## 12. Implemented Work and Current Progress

The following work has been implemented or reported as completed in the development branches.

### Frontend
- Student-facing dashboard and navigation.
- Concern submission interface.
- Request tracking interface.
- Notification interface.
- CampusFlow Companion interface.
- UI refinements and project rebranding.

### Backend
- FastAPI backend implementation.
- Authentication and database integration components.
- Student request management.
- Department routing service.
- Workload-based assignment service.
- Notification service.
- Analytics service.
- Staff-related backend functionality.
- Workflow database migration.
- API integration and supporting documentation.

### Testing
The integration work reported:
- 10 backend integration tests.
- 9 chatbot tests.
- Frontend production build verification.
- ESLint verification.
- Mock API usage disabled in the integration work.

**Verification note:** These are reported development results. Live PostgreSQL operations, actual Gemini responses, and complete end-to-end workflows against the production database still require independent verification.

## 13. Current Development Stage

CampusFlow has progressed beyond the initial UI and basic backend development stages.

The project is currently in the **integration, testing, and refinement stage**.

The major focus areas are:

1. Completing frontend-backend integration.
2. Verifying real database operations.
3. Testing AI-powered concern processing.
4. Verifying department routing and staff assignment.
5. Testing the complete student-to-staff request lifecycle.
6. Reviewing Admin and Staff functionalities.
7. Verifying notification delivery.
8. Performing end-to-end testing.
9. Preparing the application for deployment.

## 14. Future Enhancements

Potential future improvements include:

- Advanced AI-based concern classification.
- Multilingual student support.
- Automated resolution recommendations.
- Advanced analytics and reporting.
- Staff registration and management through the Admin Panel.
- Improved SLA monitoring and escalation.
- Knowledge-base integration.
- Student satisfaction and feedback collection.
- Enhanced chatbot context awareness.
- Production deployment and monitoring.

## 15. Expected Impact

CampusFlow aims to create a more organized and transparent campus support environment.

Expected benefits:

- Faster handling of student concerns.
- Reduced manual administrative workload.
- Better department coordination.
- Improved staff workload distribution.
- Transparent request tracking.
- Better communication between students and administration.
- Data-driven administrative decisions.
- Improved student support experience.

## 16. Conclusion

CampusFlow aims to transform traditional university support processes into an intelligent, centralized, and transparent digital experience.

By combining AI-powered student interaction, structured request management, automated routing, workload-based assignment, notifications, and analytics, the platform provides a foundation for more efficient campus administration.

The ultimate goal is simple: **Make campus support more accessible for students and more manageable for university administration.**

---

**Project:** CampusFlow  
**Project Category:** AI-Powered Student Support and Grievance Management  
**Frontend:** React.js + Vite  
**Backend:** Python + FastAPI  
**Database:** PostgreSQL  
**AI Assistant:** CampusFlow Companion  
**Development Status:** Integration, Testing and Refinement