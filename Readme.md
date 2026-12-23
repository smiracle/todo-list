# Steven's Todo List
Created 7/2022

A persistent todo list built with Express, EJS, and MongoDB (Mongoose). Supports per-day lists with a calendar date picker, custom named lists (e.g. `/work`), **All / Active / Completed** filters, and **Clear completed**.

## Run locally

### Prerequisites

- Node.js
- MongoDB running locally (default fallback: `mongodb://127.0.0.1:27017/todolistDB`), **or** a MongoDB Atlas connection string

### Steps

```bash
npm install
npm start
```

Open `http://localhost:3000`.

To use a hosted MongoDB database locally instead of local MongoDB, create a `.env` file in the project root:

```env
REACT_APP_MONGODB_URL=mongodb+srv://<user>:<password>@<cluster>/<db>?retryWrites=true&w=majority
```

## Deploy / Redeploy on Render

1. **Initial setup (Web Service):**
   - Connect this GitHub repository in the [Render Dashboard](https://dashboard.render.com/).
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment Variables:** Add `REACT_APP_MONGODB_URL` set to your MongoDB Atlas connection string (Render automatically sets `PORT`).

2. **Redeploying changes:**
   - Commit and push your changes to the connected branch (`main`/`master`)—Render will auto-deploy if **Auto-Deploy** is enabled.
   - To trigger a manual redeploy, open the service in Render and click **Manual Deploy → Deploy latest commit** (or **Clear build cache & deploy** if dependencies changed).
