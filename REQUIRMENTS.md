### Time Tracker: Requirements

**How it works**

- There will be three buttons, one for each event type.
- Events will be created through an API request.
- There will be two API URLs: one to create an event and another to get the active event.
- Clicking a button will call the create event API.
- If the same button is pressed again, then return the ongoing event as it is, without making any changes.
- The backend API will immediately stop the previous event (if any) and start a new one.
- After starting the new event, it will respond with the new event's details.

**Home page**

- The home page will show the active event and its elapsed time, the three buttons, and today's time usage as a bar graph.
- The graph will show the 24 hours of the day on the x-axis and a one-hour scale (0 to 60 minutes) on the y-axis.
- On the bar graph, productive time will be shown in green, personal or daily life time in gray, and wasted time in red.

**History page**

- There will be a page showing the history of all previous days.
- Clicking on a day will show all of its events as a bar graph, like the one on the home page.

**Reports page**

- It will show daily, weekly, and monthly reports with charts.

**Don’t need for now:**

- Authentication system

Note: When closing an event, check whether its start date and end date are the same. If they are not, close the previous event at the last moment of its start date. Then create a new event with the same event type, using the beginning of the end date as its start time and the requested end time as its end time. If the event spans more than two days, create a separate event for each day in between.

**Database Schema:**

| Column | Type | Data |
| --- | --- | --- |
| Id | bigint, primary key |  |
| type | enum | productive, personal, waste |
| started_at | timestamptz |  |
| ended_at | timestamptz, nullable |  |
| event_date | date | Time based on Asia/Dhaka |

**Event Types:**

1. Productive
2. Personal
3. Waste

**Technology:**

- **Next.js:** frontend and backend API
- **Neon:** serverless PostgreSQL database
- **Prisma:** ORM for database access and migrations
- **Vercel:** hosting and deployment
- **Tailwind CSS:** styling
- **Recharts:** bar charts for daily usage and reports
- **date-fns and date-fns-tz:** date and time handling in the `Asia/Dhaka` timezone