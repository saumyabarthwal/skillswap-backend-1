const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Storage for session resources (PDF, PPT, video)
var resourceStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: function(req, file) {
    var isVideo = file.mimetype.startsWith('video/');
    return {
      folder: 'skillswap/resources',
      resource_type: isVideo ? 'video' : 'raw',
      allowed_formats: ['pdf', 'ppt', 'pptx', 'mp4', 'mov', 'avi'],
      public_id: 'resource_' + Date.now()
    };
  }
});

// Storage for assignment submissions
var submissionStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'skillswap/submissions',
    resource_type: 'raw',
    allowed_formats: ['pdf', 'doc', 'docx', 'txt', 'zip'],
    public_id: function(req, file) { return 'submission_' + Date.now(); }
  }
});

var uploadResource = multer({ storage: resourceStorage });
var uploadSubmission = multer({ storage: submissionStorage });

module.exports = { cloudinary, uploadResource, uploadSubmission };
