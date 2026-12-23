# CommutePool — corrected project

Stack: React + Vite, Spring Boot 3.5, Java 21, SQL Server, JWT authentication, React-Leaflet.

## Database

This project maps to the existing `Users`, `Rides`, and `Ride_Requests` tables. It does not create or alter tables: `spring.jpa.hibernate.ddl-auto=validate` is enabled. Keep your existing data and schema.

## Backend (Windows PowerShell)

1. Open PowerShell in `CommutePool\backend`.
2. Set your SQL Server connection values for this PowerShell session (replace the examples with your own local values):

```powershell
$env:DB_URL = "jdbc:sqlserver://localhost:1433;databaseName=CommutePoolDB;encrypt=true;trustServerCertificate=true"
$env:DB_USERNAME = "YOUR_SQL_USERNAME"
$env:DB_PASSWORD = "YOUR_SQL_PASSWORD"
$env:JWT_SECRET = "replace-with-a-random-secret-at-least-32-characters-long"
```

3. Run: `\.mvnw.cmd spring-boot:run`

Backend URL: `http://localhost:8080`.

## Frontend (second PowerShell window)

```powershell
cd ..\frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Main API routes

- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/profile`
- `POST /api/rides`, `GET /api/rides/mine`, `GET /api/rides/search?date=YYYY-MM-DD`
- `PUT /api/rides/{id}`, `DELETE /api/rides/{id}`, `POST /api/rides/{id}/complete`
- `POST /api/rides/{rideId}/requests`, `GET /api/rides/{rideId}/requests`
- `POST /api/rides/{rideId}/requests/{requestId}/accept|reject`
- `GET /api/requests/mine`, `POST /api/requests/{id}/confirm|cancel`

## Notes

- Confirmation deadline defaults to 30 minutes.
- Map markers appear when coordinates are supplied.
- No online payment integration is included.
- Do not commit credentials or JWT secrets to source control.
