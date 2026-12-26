# Maths with U

Tuition class management web & mobile app (PWA) for **Uditha Sir**, built with **React + TypeScript + Tailwind CSS + Express + MongoDB Atlas**.

## Features
- **Teacher Sign In** (first-time setup creates your account with hashed passwords stored in MongoDB Atlas)
- **Unique Classes** (enforces unique class names)
- **Students & Mobile Numbers** (Sri Lankan network hints like Mobitel / Dialog)
- **Attendance + Instant Native SIM SMS** (`sms:` links for Mobitel SMS packages + Absent SMS Queue)
- **Class Fees + SMS Receipts** (Paid / Partial / Unpaid monthly tracking)
- **Class Fee Reminders** (pending queue + copy numbers + reminded timestamps)
- **Cloud Sync** with MongoDB Atlas (`localStorage` offline fallback) & JSON backup/restore

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your MongoDB Atlas URI:
   ```env
   MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/maths_with_u?retryWrites=true&w=majority"
   PORT=5000
   ```
3. Run the backend API server:
   ```bash
   npm run server
   ```
4. In a second terminal, run the frontend:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5173` — on first visit you will be prompted to create your teacher username and password.
