# Wage Tool

This repository contains a stateless wage scheduler application intended for small businesses. It consists of a Spring Boot backend (`backend` folder) and an Angular frontend (`frontend` folder).

## Project Structure

- `backend` - Spring Boot REST API with H2 database for employee persistence.
- `frontend` - Angular application for user interface (to be generated via Angular CLI).

## Backend setup

1. Navigate to `backend` and build using Maven:

   ```bash
   cd backend
   mvn clean package
   ```

2. Run the application:

   ```bash
   mvn spring-boot:run
   ```

3. API endpoints are available at `http://localhost:8080/api/employees`.

H2 console available at `http://localhost:8080/h2-console` (jdbc url `jdbc:h2:mem:wagetool`).

## Frontend setup

Generate a new Angular app using the Angular CLI (if not installed, `npm install -g @angular/cli`):

```bash
cd frontend
ng new wage-tool-frontend --routing=true --style=scss
```

After generation, integrate translation libraries (`ngx-translate`), create components for the scheduler, employee management, and language toggle. Configure environment to point to backend API.

## Features Planning

- Editable rows with employee names and rates.
- Weekly/biweekly toggle for schedule view.
- Language switcher (English/Spanish) using runtime translation.
- Export/print schedule.
- Employees stored persistently via backend; no login required.

The backend uses an in-memory H2 database for now but can be replaced with a persistent store for scaling.

---

This README will be updated as the project evolves.
