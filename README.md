# learn-code

Learn &amp; Code (L&amp;C) session write-ups and source code for the Commute Pool application.

# Commute Pool

A fresh Java + Spring Boot + React web application for coordinating shared commutes. The initial implementation includes JWT authentication, member profiles, ride publishing/search, seat requests, provider decisions, dual confirmation, a waiting-list promotion flow, expiry scheduling, and responsive screens.

## Requirements

- Java 21 (JDK 21)
- Maven 3.9+
- Node.js 20+
- Microsoft SQL Server (local SQL Server or SQL Server Express)

## 1. Create the database

Open SQL Server Management Studio and run `backend/src/main/resources/db/schema.sql`. The script creates `CommutePoolDB`.

## 2. Configure backend

Edit `backend/src/main/resources/application.properties`, or set environment variables:

- `DB_URL` (default: `jdbc:sqlserver://localhost:1433;databaseName=CommutePoolDB;encrypt=true;trustServerCertificate=true`)
- `DB_USERNAME`
- `DB_PASSWORD`
- `JWT_SECRET` (set a private random value of at least 32 bytes outside development)

Make sure `JAVA_HOME` points to JDK 21 and `java -version` reports 21. From the `backend` directory:

```bash
mvn spring-boot:run
```

Backend: `http://localhost:8080`

Hibernate `ddl-auto=update` creates the entity tables on first startup. For a production deployment, replace this with versioned Flyway/Liquibase migrations and `validate`.

## 3. Start frontend

From the `frontend` directory:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Main API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET/PUT /api/profile`
- `POST /api/rides`, `GET /api/rides/search?start=...&destination=...&date=YYYY-MM-DD`, `GET /api/rides/mine`, `GET/PUT/DELETE /api/rides/{id}`
- `POST /api/requests/ride/{rideId}`, `GET /api/requests/mine`, `GET /api/requests/incoming`
- `POST /api/requests/{id}/decision?action=accept|reject`
- `POST /api/requests/{id}/confirm`, `DELETE /api/requests/{id}`
