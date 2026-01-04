# Seazon Studio - Minecraft Marketplace

A modern, full-featured marketplace for Minecraft plugins, mods, and texture packs built with Next.js and Express.

## Features

### 🎯 Core Marketplace
- **Multi-Resource Support**: Plugins, Mods, and Texture Packs
- **Advanced Search & Filtering**: Category-based browsing with search functionality
- **User Authentication**: Secure login/register with Google OAuth support
- **Reviews & Ratings**: 5-star rating system with detailed reviews
- **Like System**: Heart-based favorites with user tracking
- **Download Tracking**: IP-based view and download counting (1 per IP)

### 📊 Analytics & Admin
- **Admin Dashboard**: Complete resource management interface
- **User Management**: Admin controls for user accounts
- **Statistics Tracking**: Views, downloads, likes, and ratings
- **Webhook Integration**: Discord notifications for new resources and reviews
- **File Management**: Support for both external links and direct file uploads

### 🎨 User Experience
- **Responsive Design**: Modern, mobile-friendly interface
- **Tabbed Navigation**: Overview, Dependencies, Updates, History tabs
- **Image Gallery**: Multiple screenshots/previews per resource
- **Version History**: Complete changelog and update tracking
- **User Profiles**: Editable profiles with activity tracking

### ☁️ Cloud Integration
- **Cloudinary Storage**: Free cloud storage for images and files
- **External File Support**: Direct links to external download sources
- **Automatic Resizing**: Optimized image handling

## Tech Stack

### Frontend
- **Next.js 14**: React framework with App Router
- **React 18**: Modern React with hooks
- **CSS3**: Custom styling with CSS variables
- **Responsive Design**: Mobile-first approach

### Backend
- **Express.js**: RESTful API server
- **SQLite**: Lightweight database with sql.js
- **JWT Authentication**: Secure token-based auth
- **Cloudinary**: Cloud storage integration
- **Discord Webhooks**: Real-time notifications

### Development
- **Nodemon**: Development server with hot reload
- **Concurrently**: Run multiple processes
- **bcryptjs**: Password hashing
- **Multer**: File upload handling

## Quick Start

### Prerequisites
- Node.js 16+ 
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd seazon-studio
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp .env.example .env
   ```
   
   Configure your `.env` file:
   ```env
   JWT_SECRET=your-jwt-secret-here
   GOOGLE_CLIENT_ID=your-google-oauth-client-id
   GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
   SITE_URL=http://localhost:3000
   
   # Cloudinary (Optional - for file uploads)
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   
   # Discord Webhooks (Optional)
   DISCORD_WEBHOOK_PLUGINS=your-webhook-url
   DISCORD_WEBHOOK_MODS=your-webhook-url
   DISCORD_WEBHOOK_TEXTUREPACKS=your-webhook-url
   DISCORD_WEBHOOK_REVIEWS=your-webhook-url
   ```

4. **Start Development**
   ```bash
   npm run dev
   ```
   
   This starts both the API server (port 3001) and Next.js client (port 3000)

5. **Production Build**
   ```bash
   npm run build
   npm start
   ```

## Project Structure

```
seazon-studio/
├── app/                    # Next.js App Router
│   ├── components/         # Reusable React components
│   ├── context/           # React Context providers
│   ├── admin/             # Admin dashboard pages
│   ├── plugins/           # Plugin pages
│   ├── mods/              # Mod pages
│   ├── texturepacks/      # Texture pack pages
│   ├── profile/           # User profile pages
│   ├── globals.css        # Global styles
│   ├── layout.js          # Root layout
│   └── page.js            # Homepage
├── server/                # Express.js backend
│   ├── routes/            # API route handlers
│   ├── middleware/        # Express middleware
│   ├── utils/             # Utility functions
│   ├── uploads/           # File upload directory
│   ├── database.js        # Database initialization
│   └── index.js           # Server entry point
├── public/                # Static assets
├── package.json           # Dependencies and scripts
└── README.md             # This file
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/google` - Google OAuth login
- `POST /api/auth/reset-password` - Password reset

### Resources
- `GET /api/plugins` - List resources (plugins/mods/texturepacks)
- `GET /api/plugins/:slug` - Get single resource
- `POST /api/plugins/:slug/review` - Add/update review
- `POST /api/plugins/:slug/like` - Toggle like
- `POST /api/plugins/:slug/download` - Download resource

### Admin
- `GET /api/admin/stats` - Dashboard statistics
- `POST /api/admin/plugins` - Create resource
- `PUT /api/admin/plugins/:id` - Update resource
- `DELETE /api/admin/plugins/:id` - Delete resource
- `POST /api/admin/upload/image` - Upload image
- `POST /api/admin/upload/file` - Upload file

## Configuration

### Cloudinary Setup
For file uploads, configure Cloudinary:

1. Create account at [cloudinary.com](https://cloudinary.com)
2. Get your credentials from the dashboard
3. Add to `.env` file
4. See `CLOUDINARY_SETUP.md` for detailed instructions

### Discord Webhooks
For notifications:

1. Create Discord webhooks in your server
2. Add webhook URLs to `.env`
3. Notifications will be sent for new resources and reviews

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions:
- Create an issue on GitHub
- Join our Discord server
- Check the documentation

---

**Made with ❤️ by Seazon**