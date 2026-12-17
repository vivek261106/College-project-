# Blood Donation Management System

A simple full-stack web app (built as an internship project): donors and
recipients (hospitals/patients) can register/login, recipients can search
for available donors and send blood requests, and donors can manage their
availability and respond to requests.

## Tech Stack

- **Backend:** Plain Node.js (built-in `http` module only — no npm install
  required, no external dependencies like Express).
- **Data storage:** A simple JSON file (`backend/data/db.json`) acting as
  the database. No database server setup needed.
- **Frontend:** Plain HTML, CSS, and JavaScript (no frameworks).

## Folder Structure

```
blood-donation-system/
├── backend/
│   ├── server.js        -> the whole backend (API + serves the frontend)
│   └── data/
│       └── db.json      -> stores users & blood requests
├── frontend/
│   ├── index.html        -> landing page (choose donor/recipient)
│   ├── donor-login.html
│   ├── donor-register.html
│   ├── donor-dashboard.html      -> availability toggle, requests, history
│   ├── recipient-login.html
│   ├── recipient-register.html
│   ├── recipient-dashboard.html  -> search donors, send/view requests
│   ├── css/style.css
│   └── js/api.js
└── README.md
```

## How to Run

**Requirement:** [Node.js](https://nodejs.org) must be installed on your
computer (any recent version works). No other installation is needed.

1. Open a terminal in the project folder.
2. Go into the backend folder:
   ```
   cd backend
   ```
3. Start the server:
   ```
   node server.js
   ```
4. You should see:
   ```
   Blood Donation Management System is running!
   Open your browser at: http://localhost:3000
   ```
5. Open your browser and go to **http://localhost:3000**

The same server serves both the frontend pages and the backend API, so you
only need to run one command.

## How to Use

1. On the home page, choose **Donor** or **Recipient**.
2. Register a new account:
   - Donors provide blood group, age, and city.
   - Recipients provide a hospital/location name and city.
3. Login.
4. **As a recipient:** search for donors by blood group and/or city, then
   click "Request Blood" on a donor's card to send a request (units needed,
   urgency, and an optional message). Track the status of all your requests
   in the table below.
5. **As a donor:** toggle your availability on/off at any time. View
   incoming requests and Accept or Decline them. Once you've actually
   donated, mark the request as "Donated" — this automatically records it
   in your donation history, sets your last donation date, and marks you
   unavailable (with a suggested 90-day next-eligible date, following the
   standard blood donation rest period).

## Notes for the Project Report

- Data is stored in `backend/data/db.json` and persists between server
  restarts (a real production system would use a database like MySQL or
  MongoDB, but a JSON file keeps this simple and easy to explain).
- Passwords are hashed with SHA-256 before being stored (not
  production-grade security, but good enough to demonstrate the concept).
- Donors are automatically marked unavailable for 90 days after a
  completed donation, matching standard blood donation guidelines, and can
  also manually toggle their availability at any time.
- Login session is kept simple using the browser's `localStorage` (no JWT
  or cookies) — enough to demonstrate login-protected pages.

## Resetting the Data

To start fresh (remove all registered users and requests), just replace the
contents of `backend/data/db.json` with:

```json
{
  "users": [],
  "requests": [],
  "nextUserId": 1,
  "nextRequestId": 1
}
```
