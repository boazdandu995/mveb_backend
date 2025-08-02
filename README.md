# Multi-Vendor Event Booking Platform

A comprehensive event booking platform that allows multiple vendors to create, manage, and sell tickets for their events, while users can browse and book these events.

## Features

### Frontend (Next.js)
- **Landing Page**: Display featured events with basic details
- **Event Details Page**: Full event information with Static Generation (SSG) and ISR
- **Search & Filter Page**: Search by title, vendor, date range, and filter by category/location
- **User Authentication**: Custom JWT-based sign up, login, logout
- **User Dashboard**: View and manage personal bookings
- **Vendor Dashboard**: Create, edit, delete events and view bookings
- **Admin Dashboard**: Manage users, vendors, and moderate events

### Backend (NestJS)
- **Authentication APIs**: Register, login, and JWT handling
- **CRUD APIs**: Users, Vendors, Events, Bookings
- **Role-based Access Control**: Middleware protecting routes by roles (User, Vendor, Admin)
- **Notifications**: Email notifications for bookings using Nodemailer
- **Search & Filter**: Advanced event search and filtering capabilities

## Tech Stack

### Backend
- **Framework**: NestJS
- **Database**: PostgreSQL with TypeORM
- **Authentication**: JWT with Passport
- **Validation**: Class-validator
- **Documentation**: Swagger/OpenAPI
- **Email**: Nodemailer
- **Testing**: Jest

### Frontend
- **Framework**: Next.js 15 with App Router
- **Styling**: Tailwind CSS
- **State Management**: React Query + Redux Toolkit
- **Forms**: React Hook Form with Zod validation
- **Icons**: Lucide React
- **Date Handling**: date-fns

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd mveb-backend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Setup

Create a `.env` file in the root directory:

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=your_username
DB_PASSWORD=your_password
DB_DATABASE=mveb_db

# JWT
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=24h

# Email (for notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

# App
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5500
```

### 4. Database Setup

```bash
# Create database
createdb mveb_db

# Run migrations (if using TypeORM migrations)
npm run migration:run

# Or seed the database with sample data
npm run seed
```

### 5. Start the Backend

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod
```

The API will be available at `http://localhost:3000`
Swagger documentation at `http://localhost:3000/api`

### 6. Frontend Setup

```bash
cd ../mveb-frontend
npm install
npm run dev
```

## API Documentation

### Authentication Endpoints

- `POST /auth/register` - Register a new user
- `POST /auth/login` - Login user
- `POST /auth/logout` - Logout user
- `POST /auth/verify-email` - Verify email address
- `POST /auth/resend-verification` - Resend verification email

### Events Endpoints

- `GET /events` - Get all approved events
- `GET /events/search` - Search and filter events
- `GET /events/categories` - Get all event categories
- `GET /events/featured` - Get featured events
- `GET /events/:id` - Get event by ID
- `POST /events` - Create new event (Vendor only)
- `PATCH /events/:id` - Update event (Vendor only)
- `DELETE /events/:id` - Delete event (Vendor only)
- `PATCH /events/:id/status` - Update event status (Admin only)

### Bookings Endpoints

- `POST /bookings` - Create booking (User only)
- `GET /bookings/my-bookings` - Get user bookings
- `GET /bookings/my-bookings/analytics` - Get user booking analytics
- `GET /bookings/vendor` - Get vendor bookings (Vendor only)
- `GET /bookings/event/:eventId` - Get event bookings
- `PATCH /bookings/:id` - Update booking
- `DELETE /bookings/:id` - Cancel booking

### Users Endpoints

- `GET /users/profile` - Get user profile
- `PATCH /users/profile` - Update user profile
- `GET /users` - Get all users (Admin only)
- `PATCH /users/:id` - Update user (Admin only)
- `DELETE /users/:id` - Delete user (Admin only)

### Vendors Endpoints

- `GET /vendors/profile` - Get vendor profile
- `PATCH /vendors/profile` - Update vendor profile
- `GET /vendors` - Get all vendors (Admin only)
- `PATCH /vendors/:id` - Update vendor (Admin only)
- `DELETE /vendors/:id` - Delete vendor (Admin only)

## Database Schema

### Users
- `id` (Primary Key)
- `name`
- `email` (Unique)
- `password` (Hashed)
- `role` (user, vendor, admin)
- `isActive`
- `createdAt`
- `updatedAt`

### Vendors
- `id` (Primary Key)
- `userId` (Foreign Key)
- `vendorName`
- `description`
- `createdAt`
- `updatedAt`

### Events
- `id` (Primary Key)
- `vendorId` (Foreign Key)
- `title`
- `description`
- `date`
- `location`
- `category`
- `availableTickets`
- `ticketPrice`
- `image`
- `featured`
- `status` (pending, approved, rejected)
- `createdAt`
- `updatedAt`

### Bookings
- `id` (Primary Key)
- `userId` (Foreign Key)
- `eventId` (Foreign Key)
- `bookingDate`
- `numberOfTickets`
- `totalAmount`
- `status` (confirmed, cancelled)
- `createdAt`
- `updatedAt`

## Authentication & Authorization

The platform uses JWT-based authentication with role-based access control:

- **Users**: Can browse events, make bookings, view their booking history
- **Vendors**: Can create/manage events, view bookings for their events
- **Admins**: Can manage users, vendors, and moderate events

## Email Notifications

The platform sends email notifications for:
- Welcome emails on registration
- Booking confirmations
- Booking cancellations

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Scripts

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod

# Database
npm run seed

# Testing
npm run test
npm run test:e2e

# Linting
npm run lint
npm run format
```

## Additional Features Implemented

- **Event Analytics**: Vendors can view detailed analytics for their events
- **User Analytics**: Users can view their booking history and spending patterns
- **Advanced Search**: Search events by title, vendor, date range, category, and location
- **Featured Events**: Highlight special events on the landing page
- **Responsive Design**: Mobile-friendly UI with Tailwind CSS
- **Real-time Updates**: ISR (Incremental Static Regeneration) for event pages


**Note**: This is a simplified test version of the Multi-Vendor Event Booking Platform. In a production environment, you would want to add additional features like payment processing, real-time notifications, advanced analytics, and more robust error handling.
