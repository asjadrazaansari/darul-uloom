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
