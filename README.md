# 🙏 Pray For Me

A faith-centered web application that provides a safe and supportive community where individuals can request prayer, encourage others, and share answered prayers.

Developed using **React**, **JavaScript**, and **Supabase**, Pray For Me is designed to foster meaningful spiritual connections while providing a modern, secure, and responsive user experience.

---

## 📖 Overview

Many people experience difficult seasons in life without having a church family, close friends, or trusted individuals they feel comfortable asking for prayer. Although social media allows people to communicate, it is not designed specifically for organizing prayer requests or creating a focused faith-centered community.

**Pray For Me** addresses this need by providing a dedicated platform where users can:

- Submit prayer requests
- Encourage others through prayer
- Track community prayer support
- Share answered prayers
- Build meaningful connections through faith

---

## ✨ Features

### 👤 User Accounts

- Secure account registration and login
- Email authentication with Supabase Auth
- Password recovery
- User profile management
- Optional profile pictures

### 🙏 Prayer Requests

- Create prayer requests
- Edit and delete your own requests
- Categorize prayer requests
- Optional anonymous posting
- Mark requests as answered
- Automatic archiving after 45 days

### ❤️ Community Engagement

- Pray for others using the **"🙏 I Prayed"** feature
- Prayer count tracking
- Public comments and encouragement
- Save favorite prayer requests
- Search and filter prayer requests

### 🔔 Notifications

- Prayer acknowledgements
- New comments
- Prayer request updates
- Real-time notifications using Supabase

### 🛡️ Administration

- Content moderation
- Category management
- Administrative activity logging
- User management

---

## 🛠 Technology Stack

### Frontend

- React
- JavaScript
- HTML5
- CSS3

### Backend

- Supabase

### Database

- PostgreSQL

### Authentication

- Supabase Authentication

### Storage

- Supabase Storage

### Development Tools

- Visual Studio Code
- Git
- GitHub
- Vite

---

## 🏗️ System Architecture

```text
                        Users
                          │
                          ▼
             React Web Application
                          │
          HTTPS / RESTful API Requests
                          │
                          ▼
             Supabase Backend Services
        ┌──────────────┬───────────────┬──────────────┐
        │              │               │              │
        ▼              ▼               ▼              ▼
 Authentication   PostgreSQL DB    Storage      Realtime
        │              │               │              │
        └──────────────┴───────────────┴──────────────┘
                          │
                          ▼
                 Prayer For Me Platform
```

---

## 📂 Core Database Entities

- User Profiles
- Prayer Requests
- Prayer Categories
- Comments
- Prayer Acknowledgements
- Saved Requests
- Prayer Updates
- Notifications
- Administrative Actions

---

## 🔒 Security

The application follows modern web security practices including:

- Secure authentication with Supabase Auth
- HTTPS encrypted communication
- Row Level Security (RLS)
- Protected API endpoints
- Role-based authorization
- User ownership validation
- Secure session management

Users are only permitted to modify resources they own unless administrator permissions are granted.

---

## 🎯 Project Goals

The objectives of Pray For Me are to:

- Provide a dedicated space for requesting prayer
- Encourage spiritual growth through community support
- Reduce barriers to asking for prayer
- Allow anonymous participation when desired
- Foster encouragement through positive interaction
- Deliver a secure, responsive, and accessible web experience

---

## 🚀 Future Enhancements

Planned improvements include:

- Church and ministry communities
- Bible reading plans
- Daily devotionals
- Prayer journals
- Email notifications
- Push notifications
- Scripture recommendations
- Mobile application
- Multi-language support

---

## 📈 Project Status

**Status:** 🚧 Active Development

This project is currently being developed as the senior capstone project for the Bachelor of Science in Software Development program at **Grand Canyon University (CST-451/CST-452)**.

---

## 📸 Planned Screens

- Home Dashboard
- Prayer Requests
- Request Details
- Add Prayer Request
- Notifications
- User Profile
- Authentication
- Administration Dashboard

---

## 🤝 Contributing

This project is currently being developed for educational purposes. Contributions, suggestions, and feedback are always welcome.

---

## 👨‍💻 Author

**Edgar Armenta**

Bachelor of Science – Software Development  
Grand Canyon University

---

## 📄 License

This project is licensed for educational and portfolio purposes. It is intended to demonstrate software engineering principles, full-stack web development, and modern cloud application architecture.
