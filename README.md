# Pray-for-me-mobile-app
Pray for me Mobile application ran through Raact Native and Supabase

A faith-centered Android mobile application that allows individuals to request prayer, receive encouragement, and connect with a supportive community through prayer.

## Overview

Pray For Me was developed as a senior capstone project for Grand Canyon University’s Software Development program.

Many individuals experience difficult situations in life and may not have a church community, family support system, or trusted individuals they feel comfortable approaching for prayer. While social media platforms provide communication tools, they are not specifically designed for organizing prayer requests, tracking prayer support, or fostering a faith-centered environment.

Pray For Me addresses this problem by providing a dedicated platform where users can request prayer, encourage others, track prayer support, and share answered prayers.

---

## Features

### User Accounts
- User registration
- Secure authentication
- Login and logout functionality
- User profile management

### Prayer Requests
- Create prayer requests
- Edit prayer requests
- Delete prayer requests
- Categorize prayer requests
- Mark requests as answered

### Anonymous Posting
- Post prayer requests anonymously
- Protect user identity when desired

### Community Support
- Comment on prayer requests
- Encourage other users
- View community prayer activity

### Prayer Tracking
- "I Prayed" feature
- Prayer count tracking
- Community engagement indicators

### Notifications
- Prayer acknowledgements
- New comments
- Request updates

### Archive System
- Automatic archiving after 45 days
- User prayer history
- Answered prayer archive

---

## Technology Stack

### Frontend
- React Native
- JavaScript

### Backend
- Supabase

### Database
- PostgreSQL (Supabase)

### Authentication
- Supabase Auth

### Development Tools
- Visual Studio Code
- GitHub
- Android Emulator
- Android Devices

---

## Architecture

```text
User
  |
  v
React Native Mobile App
  |
  v
Supabase Authentication
  |
  v
Supabase PostgreSQL Database
  |
  +----------------------+
  |                      |
  v                      v
Prayer Requests      User Profiles
Comments             Categories
Prayer Counts        Archives
  |
  v
Notification Service
  |
  v
User Device
```

---

## Project Goals

The primary objectives of the project are:

- Provide a platform for prayer support
- Create a faith-centered community
- Allow anonymous prayer requests
- Encourage spiritual growth and connection
- Reduce barriers to requesting prayer
- Provide a positive and secure user experience

---

## Security

The application utilizes:

- Secure user authentication
- Protected user sessions
- Database access controls
- User ownership validation
- Secure API communication

Users may only modify their own content unless administrative privileges are granted.

---

## Future Enhancements

Potential future features include:

- Church communities
- Bible study groups
- Daily devotionals
- Prayer request sharing
- Prayer journals
- Push notification improvements
- Multi-platform support (iOS)

---

## Development Status

Current Status: In Development

This project is being developed as part of the CST-451 Capstone Project at Grand Canyon University.

---

## Author

Edgar Armenta

Bachelor of Science in Software Development

Grand Canyon University

---

## License

This project is intended for educational and portfolio purposes.
