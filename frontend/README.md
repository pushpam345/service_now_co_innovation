# Frontend – CampusFlow

## Overview
CampusFlow frontend is built using React.js and Vite. It provides an interactive and responsive interface for students, staff, and administrators to access their respective dashboards and manage campus-related activities.

## Technologies Used
- React.js
- Vite
- JavaScript
- CSS
- Axios
- React Router
- Recharts

## Features
- Role-based dashboards for Admin, Staff, and Students.
- User authentication and protected routes.
- Staff registration and user management.
- Student concern submission and ticket tracking.
- Staff ticket management.
- AI-powered concern analysis interface.
- Admin analytics and dashboard visualizations.
- API integration with the backend.
- Responsive and user-friendly interface.

## Setup Instructions

### 1. Navigate to Frontend
```bash
cd frontend
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the frontend directory:

```env
VITE_API_URL=http://localhost:8000
```

Use the appropriate backend URL for your environment.

### 4. Run Development Server
```bash
npm run dev
```

Frontend will run at:

`http://localhost:5173`

### 5. Production Build
```bash
npm run build
```

### 6. Preview Production Build
```bash
npm run preview
```

## Project Structure

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── context/
│   ├── hooks/
│   ├── services/
│   ├── routes/
│   ├── utils/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```

## Backend Communication

The frontend communicates with the backend through API services using Axios.

Backend integration handles:
- Authentication and authorization.
- User and staff management.
- Ticket creation and tracking.
- AI-powered concern analysis.
- Department management.
- Notifications and analytics.

## Development Notes
- Follow the existing component structure.
- Reuse shared components.
- Keep API logic inside service modules.
- Maintain consistent UI styling.
- Never expose API keys or sensitive credentials in frontend code.

---

**Project:** CampusFlow – AI-Powered Campus Support & Management Platform
