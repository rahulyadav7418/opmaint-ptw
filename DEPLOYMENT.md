# OPmaint — Deployment Guide

This guide explains how to deploy the Permit-to-Work application using MongoDB Atlas, Render/Railway and Vercel/Netlify.

## 1. MongoDB Atlas Setup

1. Create a MongoDB Atlas account.
2. Create a new cluster.
3. Create a database user with a strong password.
4. Configure Network Access to allow connections from your backend hosting provider.
5. Copy the MongoDB connection string.
6. Replace the username and password placeholders with your database credentials.

Use the connection string as the backend `MONGODB_URI` environment variable.

**Important:** Keep database credentials private. Never commit them to GitHub.

## 2. Backend Deployment

The backend can be deployed using Render, Railway or a similar Node.js hosting provider.

### Configuration

| Setting | Value |
|---|---|
| Root Directory | `server` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

### Environment Variables

Configure these variables in your hosting provider:

| Variable | Value |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Long, random and secure secret |
| `CLIENT_URL` | Deployed frontend origin |
| `PORT` | Provider-assigned port, if required |

Do not upload your local `.env` file.

### After Deployment

Open the backend health-check endpoint:

```text
https://YOUR-BACKEND-URL/api/health
```

Confirm that the API responds successfully.

**Database safety warning:**

Do not run `npm run seed` against a production database.

The seed script deletes existing records from application collections before inserting demo data.

If demo data is required, use a separate fresh and disposable database after reviewing the seed script.

For production, create users through the Admin interface.

## 3. Frontend Deployment

The frontend can be deployed using Vercel or Netlify.

### Configuration

| Setting | Value |
|---|---|
| Root Directory | `client` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

### Environment Variable

Configure:

```env
VITE_API_URL=https://YOUR-BACKEND-URL/api
```

Replace `YOUR-BACKEND-URL` with the actual deployed backend URL.

### CORS Configuration

Ensure the backend `CLIENT_URL` contains the exact deployed frontend origin.

For example:

```text
https://your-frontend.vercel.app
```

Avoid adding unnecessary trailing paths.

## 4. Post-Deployment Testing

Before sharing the live application, verify the following.

### Authentication and Roles

- Login with each configured demo or production role.
- Confirm role-based access restrictions.
- Verify that users cannot access unauthorized permits.

### Permit Creation and Approval

- Create a permit.
- Save it as a draft.
- Submit it for approval.
- Approve it as Area Owner.
- Approve it as Safety Officer.
- Confirm that approval order is enforced.

### Permit Lifecycle

- Activate within the planned validity window.
- Add a work log while ACTIVE.
- Confirm work logs are rejected after suspension or closure.
- Suspend and resume with mandatory notes.
- Close with completion notes and clean-area confirmation.
- Verify closure as Safety Officer.

### Audit and Expiry

- Confirm audit timeline entries are visible.
- Confirm important actions record the correct actor and status changes.
- Confirm the expiry worker updates overdue permits even when no browser is open.

### Final Checks

- Check browser console for frontend errors.
- Check backend deployment logs.
- Verify MongoDB connection.
- Test frontend-to-backend communication.
- Confirm the application works after refreshing the browser.

## 5. Security Checklist

- Never commit `.env` files.
- Never expose MongoDB credentials.
- Use a strong JWT secret.
- Do not share production credentials in Loom recordings.
- Restrict database network access where possible.
- Do not run the destructive seed script against production data.
- Use separate demo and production databases.

## 6. Deployment URLs

Complete these after deployment:

| Component | URL |
|---|---|
| Frontend | To be added |
| Backend API | To be added |
| API Health Check | To be added |
| GitHub Repository | To be added |

---

**Deployment status:** Pending deployment and live verification.