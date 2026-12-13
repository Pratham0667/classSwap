# ClassSwap Frontend

## 1. Overview

ClassSwap is a college timetable and faculty substitution management application. This document describes the frontend's planned React-based architecture, its user-facing pages, UI responsibilities, and frontend development conventions.

The frontend technology stack is:

- **React** for the component-based user interface.
- **Tailwind CSS** for styling and responsive layouts.
- **JavaScript** for application logic, interactions, validation, and communication with backend APIs.

The frontend is responsible for presenting information, collecting user input, managing client-side UI state, and communicating with backend endpoints. Authentication, authorisation, timetable rules, substitution eligibility, and data persistence must be enforced by the backend.

---

## 2. Frontend Technology

| Technology | Frontend Responsibility |
|---|---|
| React | Builds the frontend as a component-based application. Handles reusable UI components, page layouts, navigation, forms, state management, and user interactions. |
| Tailwind CSS | Provides utility-first styling for layouts, typography, colours, spacing, responsive design, and component appearance. |
| JavaScript | Handles application logic, event handling, API requests, data processing, form validation, and browser-side interactions. |

The frontend follows a **React-based application architecture**. React manages the UI and component structure, Tailwind CSS handles styling, and JavaScript implements frontend logic and communication with the backend APIs.

The previous Jinja2 and HTMX implementation is not the target frontend architecture. References to Jinja2-rendered pages, HTMX page updates, and inline template scripts should be removed as the migration is completed.

---

## 3. Frontend Architecture

The React frontend is organised around reusable components and page-level views.

### 3.1 React application

The React application provides:

- Reusable UI components.
- Role-based page layouts.
- Client-side navigation between views.
- Form state and input handling.
- API communication with the backend.
- Loading, success, error, and empty states.
- Responsive layouts for desktop, tablet, and mobile screens.

### 3.2 Component-based structure

Common interface elements should be implemented as reusable components rather than duplicated across pages.

Examples include:

- Sidebar and navigation menu.
- Top navigation bar.
- Page header and breadcrumbs.
- Dashboard metric cards.
- Timetable grid and period cards.
- Form fields and dropdowns.
- Confirmation dialogs and modals.
- Status badges.
- Notification panels.
- Data tables.
- Loading indicators and error messages.

### 3.3 Page and component separation

Keep page-level components responsible for arranging a page and coordinating its data. Keep reusable components focused on a specific UI responsibility.

For example, the dashboard page can compose summary cards, charts, filters, and recent activity components instead of implementing all of those elements in one large component.

---

## 4. Recommended Frontend Directory Structure

The following is a **recommended React structure**, not a claim about folders already present in the repository. Adjust it to match the actual frontend setup and build tooling selected by the project.

```text
frontend/
├── public/
│   └── assets/
│
├── src/
│   ├── assets/
│   │
│   ├── components/
│   │   ├── common/
│   │   ├── layout/
│   │   ├── forms/
│   │   ├── timetable/
│   │   └── dashboard/
│   │
│   ├── pages/
│   │   ├── auth/
│   │   ├── dean/
│   │   ├── hod/
│   │   ├── faculty/
│   │   └── student/
│   │
│   ├── services/
│   │   └── api.js
│   │
│   ├── hooks/
│   │
│   ├── context/
│   │
│   ├── utils/
│   │
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
│
└── package.json
```

### Directory responsibilities

| Directory/File | Responsibility |
|---|---|
| `public/` | Static files served directly by the frontend application. |
| `src/assets/` | Images, logos, illustrations, and other imported assets. |
| `src/components/` | Reusable UI components shared across pages. |
| `src/components/common/` | General-purpose buttons, badges, inputs, modals, and status indicators. |
| `src/components/layout/` | Shared application layouts, sidebars, headers, and navigation. |
| `src/components/forms/` | Reusable form controls and form-related components. |
| `src/components/timetable/` | Timetable grids, period cards, and timetable-specific UI. |
| `src/components/dashboard/` | Dashboard cards, charts, filters, and summary components. |
| `src/pages/` | Page-level components grouped by application area or user role. |
| `src/services/` | API communication and frontend service functions. |
| `src/hooks/` | Reusable React hooks. |
| `src/context/` | Shared application state where React Context is appropriate. |
| `src/utils/` | Small reusable utility functions. |
| `App.jsx` | Main application component and route composition. |
| `main.jsx` | React application entry point. |
| `index.css` | Tailwind CSS entry point and any required global styles. |
| `package.json` | Frontend dependencies and development scripts. |

---

## 5. Role-Based Frontend Areas

ClassSwap is intended to provide a common application entry point and role-appropriate dashboards for four user roles: Dean, HOD, Faculty, and Student.

The frontend should display pages and navigation relevant to the authenticated user's role. This improves usability, but it is not a security boundary. The backend must independently verify the user's permissions for every protected operation and data request.

### 5.1 Dean Dashboard

**Purpose:** Provides a college-wide view of timetable operations and faculty substitution activity.

Potential frontend responsibilities:

- Display college-level summary information.
- Show department-wise timetable and substitution information.
- Provide a department filter or context selector where permitted.
- Display relevant reports and analytics.
- Present college-wide operational information.

### 5.2 HOD Dashboard

**Purpose:** Provides department-level timetable and substitution management.

Potential frontend responsibilities:

- Display department timetable information.
- Show faculty absence and substitution requests.
- Present substitute recommendations for review.
- Provide request approval or rejection actions where authorised.
- Display department-level reports and alerts.
- Show relevant timetable conflicts and coverage information.

If an HOD is authorised to manage more than one department, the interface should allow selection only from those authorised departments.

### 5.3 Faculty Dashboard

**Purpose:** Provides faculty members with their own timetable and substitution-related actions.

Potential frontend responsibilities:

- Display the faculty member's timetable.
- Provide regular absence submission.
- Provide emergency absence submission.
- Display incoming substitution requests.
- Allow authorised accept or decline actions.
- Show request status and relevant notifications.
- Display applicable missed-hour or compensation information.

### 5.4 Student Dashboard

**Purpose:** Provides students with timetable information relevant to their registered department, year, and section.

Potential frontend responsibilities:

- Display the student's current-day timetable.
- Show date-specific timetable changes.
- Display relevant class or period updates.
- Present notifications about timetable changes.

The student interface should show only the timetable information the authenticated student is authorised to access.

---

## 6. Main Frontend Pages and Features

The following page descriptions represent the intended frontend areas. Exact page names, routes, and implementation status should be kept aligned with the current React branch.

### 6.1 Authentication

**Purpose:** Provides the common sign-in entry point.

Frontend responsibilities:

- Display the login form.
- Collect the user's credentials.
- Show validation and authentication errors.
- Display additional verification steps when required.
- Provide password reset or recovery navigation where supported.
- Redirect the user to the appropriate application area after successful authentication.

The frontend must not store plain-text passwords or make authorisation decisions based only on client-side role values.

### 6.2 Department Selection

**Purpose:** Allows users assigned to multiple departments to select an authorised department context.

Frontend responsibilities:

- Display only the departments available to the authenticated user.
- Automatically continue when the user has only one authorised department, where appropriate.
- Allow users with multiple authorised departments to select one.
- Display the currently selected department in the application layout.

The backend must validate the selected department on every protected request. A department ID supplied by the browser must never be trusted as proof of access.

### 6.3 Dashboard

**Purpose:** Displays a role-specific overview of relevant ClassSwap activity.

Possible UI elements include:

- Summary metric cards.
- Timetable overview.
- Pending requests.
- Absence and substitution status.
- Notifications and alerts.
- Recent activity.
- Relevant charts and reports.

The data and available actions should depend on the authenticated user's permissions.

### 6.4 Timetable

**Purpose:** Displays timetable information in a clear, structured format.

Frontend responsibilities:

- Display timetable periods and scheduled classes.
- Provide relevant date, department, section, or faculty filters.
- Highlight date-specific timetable changes.
- Display substitution or coverage status where available.
- Show loading, empty, and error states.
- Provide authorised timetable management actions where applicable.

The frontend displays timetable data returned by the backend. It must not independently decide whether a timetable change is valid.

### 6.5 Regular Faculty Absence

**Purpose:** Allows faculty members to report a planned or regular absence.

The interface should support the absence duration options:

- Forenoon.
- Afternoon.
- Entire Day.

Frontend responsibilities:

- Allow the faculty member to select the absence date.
- Allow the faculty member to select the absence duration.
- Display the relevant scheduled classes for the selected date and duration when provided by the backend.
- Collect any required reason or additional information.
- Validate required fields before submission.
- Display submission status and feedback.

The backend is responsible for determining affected classes and applying timetable and substitution rules.

### 6.6 Emergency Absence

**Purpose:** Allows a faculty member to report an emergency or immediate unavailability.

Frontend responsibilities:

- Provide an emergency absence option.
- Collect the date and effective start time.
- Collect an end time or duration when known.
- Display the faculty member's affected classes for the selected day, grouped by section where the backend provides that information.
- Allow the faculty member to review the affected classes.
- Collect any required reason or category.
- Submit the emergency request.
- Display its status and any next steps.

The frontend should clearly communicate when an emergency request has been submitted and whether further HOD/Admin action is pending.

### 6.7 Substitute Suggestions

**Purpose:** Displays substitute recommendations returned by the backend.

Frontend responsibilities:

- Display available substitute options.
- Show relevant candidate information and recommendation explanations.
- Present multiple alternatives when returned.
- Display unavailable or no-match states.
- Provide authorised actions to proceed with a selected recommendation.

Candidate eligibility, conflict checking, workload rules, and recommendation ranking must be enforced by the backend.

### 6.8 Request Inbox

**Purpose:** Displays substitution requests relevant to the signed-in user.

Frontend responsibilities:

- List pending and processed requests.
- Display request details and status.
- Provide accept and decline actions where authorised.
- Ask for confirmation before consequential actions when appropriate.
- Refresh or update the relevant UI after an action.
- Display success and failure feedback.

### 6.9 Request Result and Status

**Purpose:** Communicates the outcome and current status of a substitution request.

Frontend responsibilities:

- Display the request status.
- Show relevant messages and details.
- Provide navigation to the timetable, dashboard, or request inbox.
- Clearly distinguish pending, approved, declined, cancelled, and failed states where those statuses are supported by the backend.

### 6.10 Reports and Analytics

**Purpose:** Presents operational reports to authorised users.

Possible frontend responsibilities:

- Display summary metrics.
- Present absence and substitution information.
- Show faculty or department-level reports according to permissions.
- Provide date and department filters where authorised.
- Display charts and tables.
- Provide export actions where supported.

The frontend is responsible for visualising report data. Data aggregation, report correctness, and export generation are handled by the relevant backend services.

### 6.11 Notifications

**Purpose:** Communicates relevant application updates to users.

Frontend responsibilities:

- Display notifications in the application layout.
- Show unread/read states where supported.
- Provide access to relevant request or timetable details.
- Display clear feedback when notification actions fail.

### 6.12 Error and Empty States

The React application should provide consistent UI states for:

- Page not found.
- Unexpected application errors.
- Failed API requests.
- Permission denied.
- Empty lists or search results.
- No available substitute recommendations.
- Loading or processing states.

Error messages should be useful without exposing stack traces, internal server details, or sensitive information.

---

## 7. Frontend Navigation and User Flow

A high-level application flow is:

```text
Common Login
    |
    v
Authentication / Additional Verification
    |
    v
Resolve Authenticated User and Role
    |
    +--> Dean Dashboard
    |
    +--> HOD Dashboard
    |
    +--> Faculty Dashboard
    |
    +--> Student Dashboard
```

A faculty absence workflow can follow this flow:

```text
Faculty Dashboard
    |
    v
Select Regular or Emergency Absence
    |
    v
Enter Absence Details
    |
    v
Review Affected Classes
    |
    v
Submit Absence Request
    |
    v
View Request Status / Substitute Suggestions
```

A substitution request workflow can follow this flow:

```text
Substitute Suggestions
    |
    v
Review Available Alternatives
    |
    v
Select an Option
    |
    v
Submit or Forward for Required Approval
    |
    v
View Request Status
    |
    v
View Updated Timetable When Published
```

These flows describe the intended user experience. The backend remains responsible for workflow transitions and approval rules.

---

## 8. API Communication

The React frontend communicates with the backend through API requests.

Frontend API responsibilities include:

- Sending user input to the appropriate API endpoint.
- Sending required authentication information using the project's agreed authentication mechanism.
- Handling successful responses.
- Handling validation errors and unsuccessful HTTP responses.
- Handling network failures and timeouts.
- Updating the relevant React state after successful operations.
- Avoiding unnecessary duplicate requests.

Keep API communication in a dedicated service layer where practical. Avoid scattering raw `fetch()` calls throughout unrelated UI components.

Example service function:

```javascript
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function getTimetable() {
  const response = await fetch(`${API_BASE_URL}/timetable`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Unable to fetch timetable.");
  }

  return response.json();
}
```

This is an illustrative example. Update the endpoint, authentication mechanism, and request options to match the actual backend API contract. Do not assume cookie-based authentication or a particular endpoint until it is confirmed by the backend implementation.

### API handling standards

- Keep the backend API base URL in environment configuration.
- Do not hardcode secrets or private keys in frontend code.
- Treat all browser input as untrusted.
- Check response status before using response data.
- Show user-friendly error messages.
- Do not expose sensitive backend error details.
- Ensure protected API endpoints enforce authentication and authorisation on the server.

---

## 9. State and Form Handling

React state should be used for interface data that changes during interaction.

Examples include:

- Current form values.
- Selected date and absence duration.
- Selected department context.
- Current filters.
- Open or closed modal state.
- Request status after an action.
- Loading and error indicators.

Use component state for local UI behaviour. Use shared state or React Context only when multiple parts of the application genuinely need the same state.

### Form handling

Forms should:

- Use controlled inputs where appropriate.
- Have clear labels.
- Validate required fields.
- Display field-level validation messages.
- Prevent accidental duplicate submissions.
- Show a loading state during submission.
- Display success or failure feedback.
- Preserve user input when a recoverable request fails, where appropriate.

Client-side validation improves usability but does not replace backend validation.

---

## 10. Styling and Responsive Design

Tailwind CSS is used for the frontend's styling and responsive layout.

Use Tailwind utility classes to maintain consistent:

- Layout and alignment.
- Spacing.
- Typography.
- Colours.
- Borders and shadows.
- Responsive breakpoints.
- Hover, focus, disabled, and active states.

### Responsive design requirements

The interface should remain usable across:

- Desktop screens.
- Laptops.
- Tablets.
- Mobile phones.

Important considerations:

- Make navigation usable on narrow screens.
- Ensure timetable views remain readable on mobile.
- Prevent forms and dialogs from overflowing the viewport.
- Allow wide tables to scroll horizontally when necessary.
- Keep primary actions easy to find.
- Maintain sufficient spacing between interactive controls.

### Accessibility requirements

- Use semantic HTML elements.
- Associate form labels with their inputs.
- Ensure interactive elements are keyboard accessible.
- Provide visible focus indicators.
- Use accessible names for icon-only buttons.
- Do not communicate status through colour alone.
- Maintain readable text contrast.
- Associate validation messages with the relevant form controls.

---

## 11. Frontend Security Responsibilities

The frontend must follow secure development practices.

1. **Do not rely on hidden UI elements for access control.** The backend must enforce permissions for every protected endpoint.
2. **Do not trust role or department values supplied by the browser.** The backend must derive and validate access from the authenticated user.
3. **Do not store passwords or secrets in frontend source code.**
4. **Do not expose private API keys in client-side environment variables.** Frontend environment variables are generally included in the built application and must be treated as public.
5. **Handle authentication information according to the backend's security design.**
6. **Avoid rendering untrusted HTML.** Do not use unsafe HTML injection unless content is strictly sanitised and there is a justified requirement.
7. **Handle API errors safely.** Do not display stack traces, database details, or internal server information to users.
8. **Validate all important data on the backend.** Client-side validation is not a security control.
9. **Protect state-changing requests.** Follow the backend's CSRF and authentication requirements.
10. **Scope department data on the backend.** A user must not gain access to another department by modifying a request or browser state.

---

## 12. Frontend Development Conventions

1. **Build reusable components:** Avoid duplicating the same UI structure across pages.
2. **Keep components focused:** A component should have a clear responsibility.
3. **Separate pages and shared components:** Page-level components should compose reusable UI components.
4. **Centralise API communication:** Use service functions for backend requests.
5. **Use consistent naming:** Use clear names for components, functions, variables, and files.
6. **Keep state minimal:** Do not duplicate values that can be derived from existing state.
7. **Handle all request states:** Include loading, success, empty, validation, and error states.
8. **Use Tailwind consistently:** Follow shared spacing, colour, and responsive design conventions.
9. **Keep secrets out of the frontend:** Never commit credentials or private keys.
10. **Test user flows:** Verify role-specific navigation, forms, API interactions, and responsive layouts.
11. **Keep documentation current:** Update this README when frontend pages, components, or project structure change.

---

## 13. Testing Checklist

Before merging frontend changes, verify:

- [ ] The application starts and builds successfully.
- [ ] React components render without console errors.
- [ ] Navigation works for the intended user role.
- [ ] Users cannot access unauthorised data through the UI.
- [ ] Forms validate required fields.
- [ ] Duplicate submissions are prevented where necessary.
- [ ] API success and failure responses are handled.
- [ ] Loading and empty states are displayed correctly.
- [ ] Timetable and dashboard layouts work on desktop and mobile.
- [ ] Keyboard navigation and visible focus states work.
- [ ] No secrets or private keys are included in the frontend bundle.
- [ ] Existing user workflows have been regression-tested.

---

## 14. Migration Note: Previous Frontend

The earlier repository snapshot contained a FastAPI/Jinja2 server-rendered frontend with HTMX and JavaScript. The updated frontend direction is React with Tailwind CSS and JavaScript.

During migration:

- Replace Jinja2 page templates with React page components.
- Rebuild the shared application shell as reusable React layout components.
- Replace HTMX interactions with React state updates and API requests.
- Move page-specific browser logic into appropriate React components, hooks, or service functions.
- Recreate the existing user workflows and verify that they still work.
- Remove obsolete frontend dependencies and template files only after confirming that the React implementation has replaced their functionality.
- Keep the backend API contract and frontend integration aligned.

The migration should be incremental and tested. Do not remove the existing implementation until the replacement pages and workflows are working.

---

## 15. Summary

The ClassSwap frontend is planned as a **React-based application styled with Tailwind CSS and written in JavaScript**.

React provides the component-based UI and page structure. Tailwind CSS provides responsive styling. JavaScript handles frontend logic, form interactions, state updates, and communication with backend APIs.

The frontend will support the Dean, HOD, Faculty, and Student user experiences, including authentication, dashboards, timetable views, absence submission, substitute suggestions, request handling, notifications, and reports.

All critical business rules, authentication checks, department-level data access, timetable validation, and substitution decisions must remain enforced by the backend.
