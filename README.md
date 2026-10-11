# Darul Uloom Portal

```
darul-uloom-portal/
├── pom.xml        (parent, lists the backend module)
├── backend/       Spring Boot + Maven   (Java 17, MySQL)
└── frontend/      React + Vite + TypeScript (npm)
```

## Backend (IntelliJ IDEA)
Open the `backend` folder (or this root folder, pom.xml here loads it as a module), set Project SDK = JDK 17,
then run `PortalApplication`. MySQL must be running (see backend/README.md).

    cd backend
    mvn spring-boot:run

## Frontend
    cd frontend
    npm install
    npm run dev

Set `VITE_API_URL=http://localhost:8080` in `frontend/.env.local` to use the backend.

## Admin / Teacher login addresses
The public website no longer shows Admin / Teacher login buttons. Open the portals directly:

| Portal  | Sub-domain (recommended)    | Path                    | Local test             |
|---------|-----------------------------|-------------------------|------------------------|
| Admin   | `admin.aalahazrattrusts.in` | `/admin`                | `localhost:5173/#admin`   |
| Teacher | `teacher.aalahazrattrusts.in` | `/teacher`            | `localhost:5173/#teacher` |

* Point both sub-domains at the same built site (`frontend/dist`) in your DNS / hosting.
* For the `/admin` and `/teacher` **paths**, the server must serve `index.html` for unknown paths (SPA fallback).
  Sub-domains and `#admin` need no such rule.
* Add both sub-domains to the backend `CORS_ORIGINS`, e.g.
  `CORS_ORIGINS=https://aalahazrattrusts.in,https://admin.aalahazrattrusts.in,https://teacher.aalahazrattrusts.in`

## Database changes in this version (production, DDL_AUTO=validate)
Run once before starting the new backend: `backend/teacher_details.sql` (teacher DOB / designation / Aadhaar / PAN)
and `backend/dawat_record_students.sql` (number of students in a Dawat record).
