# Pray For Me

**A Full-Stack Web Application | Senior Capstone Project**

Pray For Me is a web application I developed for my senior capstone project while completing my Bachelor's degree in Software Development.

The idea behind the project was simple. I wanted to create a place where people could share prayer requests, support others through prayer, and connect with people who might be going through similar situations.

I also wanted to challenge myself by building an application that went beyond just the frontend. This project gave me experience working with databases, user authentication, application security, testing, and deployment.

## Technologies Used

- **React and JavaScript** – Built the frontend and user interface.
- **Supabase** – Handles user authentication and database communication.
- **PostgreSQL** – Stores prayer requests, comments, user information, and other application data.
- **Azure Static Web Apps** – Hosts the deployed application.
- **GitHub Actions** – Automates the build and deployment process.
- **Cloudflare** – Manages the custom domain.

## Application Features

Users can:

- Create an account and sign in.
- Submit prayer requests with different privacy options.
- Post requests anonymously.
- Browse and search prayer requests.
- Select "I Prayed" to show support.
- Leave comments on prayer requests.
- Save requests to view later.
- Mark their own requests as answered.
- View notifications about prayer activity.
- Manage their profile and archived requests.

The application also includes administrator functionality and database security policies to help control access to information.

## Challenges and What I Learned

One of the bigger challenges was connecting everything together and making sure the different parts of the application worked properly.

I spent time working through authentication issues, database permissions, and deployment problems. I also had to make changes after testing certain features, including improving how archived requests could be deleted.

This project helped me get more comfortable debugging problems, working with cloud services, and understanding how a full-stack application operates.

It also gave me hands-on experience with automated deployments using GitHub Actions and Azure, which is an area I want to continue learning more about.

## Testing

Throughout development, I tested the application to make sure its main features worked correctly.

Testing included user registration, authentication, prayer requests, comments, database permissions, and browser compatibility.

At the time of my final capstone review, I had documented **46 test cases, with 45 passing**. The logout test was still pending.

Browser and email notifications were also left for a future update.

## Running the Project Locally

To run the application locally, you'll need Node.js and npm installed.

Clone the repository:

```bash
git clone <your-repository-url>
```

Open the project folder and install dependencies:

```bash
npm install
```

Create a `.env.local` file with your own Supabase project URL and publishable key. Use the environment variable names referenced in the project's Supabase configuration.

Start the development server:

```bash
npm run dev
```

You'll need your own Supabase project and database configuration for the application to work correctly.

## Project Links

**Live Application:** https://prayformeapp.org/

**Project Portfolio:** https://arrmentaedgar11.github.io/pray-for-me-portofolio/

My portfolio includes additional information about the application's design, architecture, implementation, testing, and development process.

## Future Improvements

Although the application is deployed and functional, there are still things I would like to improve.

Some of my planned updates include adding a logout feature, improving the password recovery experience, and expanding notifications.

I plan to continue improving the application as I gain more experience.

---

Developed as my senior capstone project for my Bachelor's degree in Software Development.
