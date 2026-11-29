# OPmaint — Deployment Guide

This document describes the deployment configuration and verification process for the OPmaint Permit-to-Work (PTW) application.

The application uses MongoDB Atlas, Render and Vercel.

## 1. Live Deployment Details

| Component | Platform | URL |
|---|---|---|
| Frontend | Vercel | https://opmaint-ptw-orcin.vercel.app/ |
| Backend API | Render | https://opmaint-ptw-mdox.onrender.com |
| API Health Check | Render | https://opmaint-ptw-mdox.onrender.com/api/health |
| Database | MongoDB Atlas | Managed database |
| GitHub Repository | GitHub | https://github.com/rahulyadav7418/opmaint-ptw |

### Current Deployment Configuration

| Component | Configuration |
|---|---|
| Frontend Root Directory | `client` |
| Backend Root Directory | `server` |
| Frontend Build Command | `npm run build` |
| Frontend Output Directory | `dist` |
| Backend Build Command | `npm install` |
| Backend Start Command | `npm start` |
| Database | MongoDB Atlas |

---

## 2. MongoDB Atlas Setup

The application uses MongoDB Atlas as its hosted database.

### Setup Steps

1. Create a MongoDB Atlas account.
2. Create a MongoDB cluster.
3. Create a database user with a strong password.
4. Configure Network Access to allow connections from your backend hosting provider.
5. Copy the MongoDB connection string.
6. Replace the username and password placeholders with your database credentials.

Use the connection string as the backend `MONGODB_URI` environment variable.

### Database Security

- Keep database credentials private.
- Never commit MongoDB connection strings to GitHub.
- Use a strong database password.
- Restrict network access to trusted sources where possible.
- Avoid using unrestricted network access unless required by the hosting configuration.

**Important:** Never share your database credentials in public documentation, source code or Loom recordings.

---

## 3. Backend Deployment — Render

The backend is deployed on Render.

### Service Configuration

| Setting | Value |
|---|---|
| Service Name | `opmaint-ptw` |
| Repository | `rahulyadav7418/opmaint-ptw` |
| Branch | `main` |
| Root Directory | `server` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

### Environment Variables

Configure these variables in the Render dashboard:

| Variable | Value |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Long, random and secure secret |
| `CLIENT_URL` | `https://opmaint-ptw-orcin.vercel.app` |
| `PORT` | Provided by Render |

Do not upload your local `.env` file.

### Backend Health Check

Open:

https://opmaint-ptw-mdox.onrender.com/api/health

Expected response:

```json
{
  "status": "ok",
  "service": "opmaint-ptw-api"
}
```

A successful response confirms that the backend health endpoint is responding.

---

## 4. Frontend Deployment — Vercel

The frontend is deployed on Vercel.

### Project Configuration

| Setting | Value |
|---|---|
| Project | `opmaint-ptw` |
| Repository | `rahulyadav7418/opmaint-ptw` |
| Production Branch | `main` |
| Root Directory | `client` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |

### Environment Variable

Configure the following environment variable in Vercel:

```env
VITE_API_URL=https://opmaint-ptw-mdox.onrender.com/api
```

Make sure the variable is configured for the required deployment environments.

After changing environment variables, trigger a new deployment so that the Vite frontend uses the updated configuration.

### CORS Configuration

The backend's Render environment variable `CLIENT_URL` must contain the exact deployed frontend origin:

```text
https://opmaint-ptw-orcin.vercel.app
```

Avoid adding unnecessary paths or trailing slashes.

---

## 5. Deployment Workflow

The application is connected to GitHub.

The deployment workflow is:

1. Make changes locally.
2. Test the frontend and backend.
3. Commit the changes.
4. Push the changes to the `main` branch.
5. Render builds and deploys the backend when relevant backend files change.
6. Vercel builds and deploys the frontend when relevant frontend files change.
7. Verify the live application after deployment.

Useful Git commands:

```bash
git status
git add .
git commit -m "Update PTW application"
git push origin main
```

Never commit `.env` files or sensitive credentials.

---

## 6. Database Safety Warning

The `server/src/seed.js` script deletes existing records from application collections before inserting demo data.

**Never run the destructive seed script against the production MongoDB Atlas database.**

Do not execute:

```bash
npm run seed
```

against a database containing existing or production data.

For local testing, use a separate disposable database.

For the hosted application, create users and reference data through the Admin interface or use a separately reviewed, non-destructive data initialization process.

---

## 7. Post-Deployment Testing

After deployment, verify the following functionality.

### A. Application Availability

- Open the frontend URL.
- Confirm that the login page loads.
- Open the backend health-check endpoint.
- Check that the backend responds successfully.
- Verify frontend-to-backend communication.

### B. Authentication and Roles

- Log in using configured application accounts.
- Verify the correct role is displayed.
- Confirm role-based access restrictions.
- Verify users cannot access unauthorized permits.
- Confirm that a requester cannot approve their own permit.

### C. Plant Selection and Dashboard

- Confirm that plants are available.
- Select a plant.
- Verify that dashboard data corresponds to the selected plant.
- Refresh the browser.
- Confirm that the selected plant is retained.
- Verify that the first permits request uses the selected plant ID.
- Confirm that the dashboard displays the correct permit information.

### D. Permit Creation and Approval

- Create a permit.
- Save it as a draft.
- Submit it for approval.
- Approve it as Area Owner.
- Approve it as Safety Officer.
- Confirm that approval order is enforced.

### E. Permit Lifecycle

- Activate within the planned validity window.
- Add a work log while ACTIVE.
- Confirm work logs are rejected after suspension or closure.
- Suspend and resume with mandatory notes.
- Close with completion notes and clean-area confirmation.
- Verify closure as Safety Officer.

### F. Audit and Expiry

- Confirm audit timeline entries are visible.
- Confirm important actions record the correct actor and status changes.
- Confirm the expiry worker updates overdue permits even when no browser is open.

### G. Notifications

- Verify that relevant permit notifications are displayed.
- Check pending approvals and expiry-related notifications.
- Verify read/unread behaviour.

### H. Final Checks

- Check the browser console for frontend errors.
- Check Render deployment logs.
- Verify MongoDB connectivity.
- Test frontend-to-backend communication.
- Refresh the application and confirm it continues to work.

---

## 8. Security Checklist

Before sharing the application:

- Never commit `.env` files.
- Never expose MongoDB credentials.
- Use a strong JWT secret.
- Do not share production credentials in Loom recordings.
- Restrict database network access where possible.
- Do not run the destructive seed script against production data.
- Use separate demo and production databases.
- Verify backend authorization for protected operations.
- Avoid including sensitive personal or operational information in demo records.

---

## 9. Deployment Status

| Component | Status |
|---|---|
| GitHub Repository | Available |
| MongoDB Atlas | Configured |
| Render Backend | Deployed |
| Backend Health Check | Responding successfully |
| Vercel Frontend | Deployed |
| Frontend-to-Backend Connection | Configured |
| Plant-Based Dashboard Filtering | Implemented |
| Live Application | Available |

### Deployment Links

**Frontend Application**

https://opmaint-ptw-orcin.vercel.app/

**Backend API**

https://opmaint-ptw-mdox.onrender.com

**Health Check**

https://opmaint-ptw-mdox.onrender.com/api/health

**GitHub Repository**

https://github.com/rahulyadav7418/opmaint-ptw

---

## 10. Important Notes

- Render free instances may take some time to respond after a period of inactivity.
- Vercel frontend environment variables are applied during builds.
- MongoDB Atlas credentials must remain private.
- The backend expiry worker runs independently of the frontend browser.
- The application should be tested using the deployed environment before final submission.

**Deployment configuration:** MongoDB Atlas + Render + Vercel.

**Project:** OPmaint — Permit to Work (PTW).