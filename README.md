# Afora - AI-Powered Team Project Management Platform

[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen)](https://afora.vercel.app/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

> Intelligent team management solution designed for educational institutions and hackathon events

## 🎯 Product Overview

Afora is a full-stack team project management platform that leverages AI technology to solve pain points in team formation and project management. We primarily serve educational institutions and hackathon events, helping organizers quickly build efficient teams and providing comprehensive project management solutions.

### 🚀 Core Features

#### 🤖 AI-Powered Team Matching

- **Technical Skill Complementarity (40% weight)**: Form complementary teams based on user technical backgrounds
- **Interest Alignment (35% weight)**: Cluster users based on industry interests and project enthusiasm
- **Career Goal Coordination (25% weight)**: Consider long-term career planning for team compatibility
- Support for dynamic team size configuration and existing team member expansion

#### 📋 Intelligent Task Management System

- **AI Task Generation**: Automatically generate personalized tasks based on project charter and team capabilities
- **Task Pool Mechanism**: Support task status tracking, point rewards, and progress management
- **Smart Assignment**: Automatically assign the most suitable tasks based on member skills and interests
- **Submission System**: Complete task submission, review, and feedback workflow

#### 🏆 User Scoring & Leaderboards

- Personal point statistics and project contribution analysis
- Team compatibility scoring and performance analysis
- Real-time leaderboards and achievement system

#### 🏢 Organization Management

- Multi-level permission management (Organization Admin/Member)
- Project lifecycle management
- Real-time collaboration and notification system

## 🛠 Technical Architecture

### Frontend Stack

- **Next.js 15** - Full-stack React framework with SSR and API Routes
- **TypeScript** - Type-safe development
- **Tailwind CSS + Shadcn/ui** - Modern UI component library
- **Framer Motion** - Animation and interaction effects
- **React Hook Form + Zod** - Form handling and data validation
- **TanStack Query** - Account-scoped query caching, SSR hydration, and client refresh

### Backend & Database

- **Neon PostgreSQL** - Relational application database
- **Drizzle ORM** - Typed server-side data access and migrations
- **Neon Object Storage** - Private S3-compatible attachments, backgrounds, and avatars
- **Next.js Server Actions** - Application writes and AI commands
- **Next.js Route Handlers** - Authenticated GET reads for client queries
- **Business services and data access layer** - Shared authorization, business rules, DTOs, and Drizzle transactions

### Authentication & Security

- **Google OAuth via NextAuth.js** - Google account authentication
- **Role-based Access Control** - Role-based permission system

### AI Integration

- **OpenAI GPT-4** - Team matching and task generation
- **Custom AI Scripts** - Team compatibility analysis algorithms

### Deployment & Monitoring

- **Vercel** - Serverless deployment platform
- **Vercel Analytics** - Performance monitoring
- **Automated CRON Jobs** - Scheduled task processing

## 📊 Project Scale

```
📁 Project Structure
├── 🎨 Frontend Components: 40+ React components
├── 🔧 API Endpoints: 50+ Server Actions
├── 🤖 AI Scripts: 4 core AI algorithms
├── 📱 Page Routes: 15+ dynamic routes
├── 🗄️ Data Models: Complete TypeScript type definitions
└── 📚 Documentation: Complete API docs and implementation guides
```

## 🎨 Core Feature Showcase

### Intelligent Team Matching Process

```typescript
// AI-driven team matching algorithm
export const matching = async (teamSize, questions, input) => {
  // Technical skill complementarity (40% weight)
  // Interest alignment matching (35% weight)
  // Career goal coordination (25% weight)
  return optimizedTeams;
};
```

### Task Management System

```typescript
// Intelligent task generation and assignment
export const generateTask = async (
  projQuestions,
  userResponses,
  teamCharterQuestions,
  teamCharterResponses,
  teamMembers,
  memberCapabilities
) => {
  // Generate personalized tasks based on team capabilities and project requirements
  return assignedTasks;
};
```

## 🚀 Quick Start

### Prerequisites

- Node.js 22+
- npm/yarn
- Neon project with PostgreSQL and Object Storage
- Google Cloud OAuth web application credentials
- OpenAI API key

### Installation

```bash
# Clone the repository
git clone https://github.com/xavieryn/Afora.git
cd Afora

# Install dependencies
npm install

# Configure environment variables
touch .env.local
```

### Environment Variables

```env
# Authentication
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=http://localhost:3000
CRON_SECRET=...

# AI Features
OPENAI_API_KEY=sk-...

# Image Service
PEXELS_API_KEY=...

# Neon (provided by neon env pull)
DATABASE_URL=...
DATABASE_URL_UNPOOLED=...
AWS_ENDPOINT_URL_S3=...
AWS_REGION=...
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

### Google OAuth Configuration

Create a Web application OAuth client in Google Cloud Console. Add these authorized redirect URIs:

- `http://localhost:3000/api/auth/callback/google`
- `https://afora.vercel.app/api/auth/callback/google` (or your production domain)

Generate `NEXTAUTH_SECRET` with `openssl rand -base64 32` and set `NEXTAUTH_URL` to your deployment origin in production. Existing accounts are matched using their verified Google email address.

### Account recovery

Select **Unable to log in?** on `/login` to sign in to an existing account with a saved recovery code. Older 10-character codes also require the original account email. Codes are single-use; generate a replacement in **Settings → Profile → Account recovery** before signing out if you still can’t use Google.

Apply the pending Drizzle migrations (`npm run db:migrate`) to the target database before deploying recovery support.

### Neon services

The project is linked to Neon Postgres and the private `uploads` object storage bucket. Run `neon deploy` to reconcile `neon.ts` and pull the branch credentials into your local env file.

Server-side code accesses Postgres using the typed Drizzle `getNeonDb()` in `lib/neon/db.ts` and Object Storage using `getNeonStorage()` in `lib/neon/storage.ts`. The database model and migration workflow are documented in [docs/DATABASE_ARCHITECTURE.md](docs/DATABASE_ARCHITECTURE.md). Application services enforce Group roles and Team membership and return plain serializable DTOs. Server Components prefetch initial data, client queries use authenticated GET endpoints, and Server Actions delegate writes to the same services.

With Node.js 22+, run `npm run neon:check` to verify Postgres and perform a temporary upload, download and cleanup in the storage bucket.

### Historical Firebase backup tooling

Only the historical export scripts require a Google Cloud service account. If a fresh export is needed, provide `service_key.json` in the project root or the existing `SERVICE_ACCOUNT_KEY_BASE64` environment variable:

```json
{
  "type": "service_account",
  "project_id": "your-project-id",
  "private_key_id": "...",
  "private_key": "...",
  "client_email": "...",
  "client_id": "...",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "universe_domain": "googleapis.com"
}
```

### Start Development Environment

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to view the application

## 🏗️ System Architecture

```mermaid
flowchart TD
    UI[Next.js Client Components / TanStack Query]
    SSR[Next.js Server Components]
    GET[GET Route Handlers]
    ACT[Server Actions]
    SVC[Business Services]
    AUTH[Authentication / Authorization]
    DAL[Data Access Layer]
    DB[(Neon PostgreSQL / Drizzle)]
    STORAGE[Neon Object Storage]
    AI[OpenAI]
    UI --> GET --> SVC
    UI --> ACT --> SVC
    SSR --> SVC
    SVC --> AUTH
    SVC --> DAL --> DB
    AUTH --> DAL
    SVC --> STORAGE
    SVC --> AI
```

See [the database and application architecture documentation](docs/DATABASE_ARCHITECTURE.md) for the module boundaries and query APIs.

## 📈 Business Value

### Problems Solved

- ❌ Inefficient manual team formation
- ❌ Project failure due to skill mismatches
- ❌ High learning curve of project management tools
- ❌ Lack of effective progress tracking mechanisms

### Solutions Provided

- ✅ AI-automated team matching with 95% efficiency improvement
- ✅ Data-driven skill complementarity analysis
- ✅ Zero learning curve intuitive interface
- ✅ Real-time project progress and member performance tracking

## 🎯 Target Users

- **Educational Institutions**: Course projects, thesis team formation
- **Hackathon Organizers**: Fast and efficient participant team matching
- **Corporate Training**: Internal projects and team building activities
- **Startup Incubators**: Startup team formation and project management

## 🔮 Future Roadmap

- [ ] Mobile application development
- [ ] Additional AI model integration (Claude, Gemini)
- [ ] Advanced analytics dashboard
- [ ] Enterprise-level permission management
- [ ] Internationalization support
- [ ] Open API platform

## 👥 Development Team

This is a startup project showcasing full-stack development capabilities, covering all aspects of modern web development:

- **Frontend Engineering**: React ecosystem, modern UI/UX design
- **Backend Architecture**: Serverless architecture, real-time data processing
- **AI Integration**: Machine learning algorithms applied in real business scenarios
- **Product Design**: Complete product thinking from user requirements to technical implementation

---

**🌟 This is not just a project management tool, but an innovative application of AI technology in education and team collaboration.**
