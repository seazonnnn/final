const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Test connection on startup
cloudinary.api.ping()
  .then(() => console.log('✅ Cloudinary connection verified'))
  .catch(err => console.error('❌ Cloudinary connection failed:', err.error?.message || err.message));

// Storage for images (screenshots, logos)
const imageStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'seazon-studio/images',
    allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    transformation: [
      { quality: 'auto:good' },
      { fetch_format: 'auto' }
    ]
  }
});

// Storage for plugin files
const fileStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'seazon-studio/files',
    resource_type: 'raw', // Important for non-image files
    // Preserve original filename with timestamp to avoid conflicts
    public_id: (req, file) => {
      const timestamp = Date.now();
      const originalName = file.originalname.replace(/\.[^/.]+$/, ""); // Remove extension
      return `${originalName}-${timestamp}`;
    },
    // Keep original format
    format: async (req, file) => {
      const ext = file.originalname.split('.').pop();
      return ext;
    }
  }
});

// Multer configurations
const uploadImage = multer({ 
  storage: imageStorage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit for images
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

const uploadFile = multer({ 
  storage: fileStorage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit (Cloudinary Free plan limit for raw files)
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.jar', '.zip', '.rar', '.7z', '.tar', '.gz'];
    const fileExt = file.originalname.toLowerCase().substring(file.originalname.lastIndexOf('.'));
    
    if (allowedTypes.includes(fileExt)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${fileExt} not allowed. Only .jar, .zip, .rar, .7z, .tar, .gz files are allowed`), false);
    }
  }
});

// Helper function to delete files from Cloudinary
const deleteFile = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
    return result;
  } catch (error) {
    console.error('Cloudinary delete error:', error);
    throw error;
  }
};

// Helper function to delete images from Cloudinary
const deleteImage = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (error) {
    console.error('Cloudinary delete error:', error);
    throw error;
  }
};

// Helper function to get file info
const getFileInfo = (cloudinaryResult) => {
  return {
    url: cloudinaryResult.secure_url || cloudinaryResult.url || cloudinaryResult.path,
    publicId: cloudinaryResult.public_id,
    originalName: cloudinaryResult.original_filename || cloudinaryResult.originalname,
    size: cloudinaryResult.bytes || cloudinaryResult.size,
    format: cloudinaryResult.format
  };
};

module.exports = {
  cloudinary,
  uploadImage,
  uploadFile,
  deleteFile,
  deleteImage,
  getFileInfo
};