# Cloudinary Setup Guide

Cloudinary provides **free cloud file storage** with 25GB storage and 25GB bandwidth per month - perfect for your Minecraft marketplace!

## Why Cloudinary?

✅ **Free Tier**: 25GB storage + 25GB bandwidth/month  
✅ **Global CDN**: Fast file delivery worldwide  
✅ **Image Optimization**: Automatic compression and resizing  
✅ **Render Compatible**: Works perfectly with Render hosting  
✅ **Persistent Storage**: Files don't get deleted on redeploy  
✅ **File Support**: Images + plugin files (.jar, .zip, etc.)  

## Setup Steps

### 1. Create Free Account
1. Go to [cloudinary.com](https://cloudinary.com)
2. Click "Sign Up for Free"
3. Complete registration

### 2. Get Your Credentials
1. After login, go to your **Dashboard**
2. Find the "Account Details" section
3. Copy these 3 values:
   - **Cloud Name** (e.g., `dxyz123abc`)
   - **API Key** (e.g., `123456789012345`)
   - **API Secret** (e.g., `abcdefghijklmnopqrstuvwxyz123456`)

### 3. Add to Environment File
Open your `.env` file and add:

```env
# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME=your-cloud-name-here
CLOUDINARY_API_KEY=your-api-key-here
CLOUDINARY_API_SECRET=your-api-secret-here
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Test Upload
1. Start your server: `npm run dev`
2. Go to `/admin` and login
3. Try uploading an image or file
4. Check your Cloudinary dashboard to see the uploaded files

## File Organization

Your files will be organized in Cloudinary as:
```
seazon-studio/
├── images/          # Screenshots, logos
└── files/           # Plugin .jar, .zip files
```

## Free Tier Limits

- **Storage**: 25GB
- **Bandwidth**: 25GB/month
- **Transformations**: 25,000/month
- **Admin API calls**: 500/hour

This is more than enough for most Minecraft marketplaces!

## Troubleshooting

### Upload Fails
- Check your credentials in `.env`
- Restart your server after adding credentials
- Check file size limits (10MB for images, 100MB for files)

### Files Not Showing
- Verify the file uploaded to your Cloudinary dashboard
- Check browser console for errors
- Ensure file formats are supported

### Need More Storage?
Cloudinary paid plans start at $89/month for 75GB storage if you outgrow the free tier.

## Support

If you need help:
1. Check the [Cloudinary Documentation](https://cloudinary.com/documentation)
2. Join our Discord: https://discord.gg/z3feKTKbdT
3. Create an issue on GitHub

---

**That's it!** Your marketplace now has professional cloud file storage that scales with your growth. 🚀