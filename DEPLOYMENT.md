# Deployment Guide

This guide covers deploying Seazon Studio to various platforms.

## Environment Variables

Before deploying, ensure you have these environment variables configured:

### Required
```env
JWT_SECRET=your-secure-jwt-secret-here
SITE_URL=https://your-domain.com
```

### Optional (but recommended)
```env
# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Cloudinary (for file uploads)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Discord Webhooks
DISCORD_WEBHOOK_PLUGINS=your-webhook-url
DISCORD_WEBHOOK_MODS=your-webhook-url
DISCORD_WEBHOOK_TEXTUREPACKS=your-webhook-url
DISCORD_WEBHOOK_REVIEWS=your-webhook-url
```

## Platform-Specific Deployment

### Vercel (Recommended for Frontend)

1. **Install Vercel CLI**
   ```bash
   npm i -g vercel
   ```

2. **Deploy**
   ```bash
   vercel --prod
   ```

3. **Configure Environment Variables**
   - Go to Vercel Dashboard → Project → Settings → Environment Variables
   - Add all required environment variables

### Railway (Recommended for Full-Stack)

1. **Connect GitHub Repository**
   - Go to [railway.app](https://railway.app)
   - Connect your GitHub repository

2. **Configure Build**
   - Build Command: `npm run build`
   - Start Command: `npm start`

3. **Add Environment Variables**
   - In Railway dashboard, add all environment variables

### Heroku

1. **Install Heroku CLI**
   ```bash
   npm install -g heroku
   ```

2. **Create Heroku App**
   ```bash
   heroku create your-app-name
   ```

3. **Configure Environment Variables**
   ```bash
   heroku config:set JWT_SECRET=your-secret
   heroku config:set SITE_URL=https://your-app.herokuapp.com
   # Add other variables...
   ```

4. **Deploy**
   ```bash
   git push heroku main
   ```

### DigitalOcean App Platform

1. **Create App**
   - Go to DigitalOcean → Apps → Create App
   - Connect GitHub repository

2. **Configure Build Settings**
   - Build Command: `npm run build`
   - Run Command: `npm start`

3. **Add Environment Variables**
   - In app settings, add all environment variables

### VPS/Dedicated Server

1. **Server Setup**
   ```bash
   # Install Node.js
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs

   # Install PM2 for process management
   npm install -g pm2
   ```

2. **Deploy Application**
   ```bash
   # Clone repository
   git clone <your-repo-url>
   cd seazon-studio

   # Install dependencies
   npm install

   # Build application
   npm run build

   # Create ecosystem file for PM2
   cat > ecosystem.config.js << EOF
   module.exports = {
     apps: [{
       name: 'seazon-studio',
       script: 'server/index.js',
       env: {
         NODE_ENV: 'production',
         PORT: 3000
       }
     }]
   }
   EOF

   # Start with PM2
   pm2 start ecosystem.config.js
   pm2 save
   pm2 startup
   ```

3. **Nginx Configuration**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;

       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

## Database Considerations

### SQLite (Default)
- Works great for small to medium applications
- File-based, no additional setup required
- Included in the application

### PostgreSQL (Recommended for Production)
If you want to upgrade to PostgreSQL:

1. **Install pg package**
   ```bash
   npm install pg
   ```

2. **Update database.js**
   - Replace sql.js with pg
   - Update connection configuration

3. **Environment Variables**
   ```env
   DATABASE_URL=postgresql://user:password@host:port/database
   ```

## SSL/HTTPS Setup

### Let's Encrypt (Free)
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

## Monitoring & Maintenance

### Health Checks
Add health check endpoint in `server/index.js`:
```javascript
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});
```

### Logging
Consider adding structured logging:
```bash
npm install winston
```

### Backup Strategy
- Regular database backups
- File upload backups (if using local storage)
- Environment variable backups

## Performance Optimization

### Caching
- Enable Redis for session storage
- Implement API response caching
- Use CDN for static assets

### Database Optimization
- Add database indexes
- Implement connection pooling
- Regular database maintenance

## Security Checklist

- [ ] Use HTTPS in production
- [ ] Set secure JWT secret (32+ characters)
- [ ] Configure CORS properly
- [ ] Enable rate limiting
- [ ] Regular security updates
- [ ] Backup strategy in place
- [ ] Monitor error logs
- [ ] Use environment variables for secrets

## Troubleshooting

### Common Issues

1. **Port Already in Use**
   ```bash
   # Find process using port
   lsof -i :3000
   # Kill process
   kill -9 <PID>
   ```

2. **Database Connection Issues**
   - Check file permissions for SQLite
   - Verify DATABASE_URL for PostgreSQL

3. **File Upload Issues**
   - Check Cloudinary credentials
   - Verify upload directory permissions

4. **Build Failures**
   - Clear node_modules and reinstall
   - Check Node.js version compatibility

### Getting Help

- Check application logs
- Review environment variables
- Test locally first
- Check platform-specific documentation

---

For additional support, create an issue on GitHub or join our Discord server.