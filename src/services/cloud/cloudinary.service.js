const cloudinary = require('../../config/cloudinary');
const fs = require('fs');
const logger = require('../../utils/logger');

const uploadToCloudinary = async (filePath, folder, resourceType = 'auto') => {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: `opsmind/${folder}`,
      resource_type: resourceType,
      use_filename: true,
    });
    // Clean up temp file
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return { url: result.secure_url, publicId: result.public_id, format: result.format, size: result.bytes };
  } catch (err) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    logger.error(`Cloudinary upload error: ${err.message}`);
    throw err;
  }
};

const deleteFromCloudinary = async (publicId, resourceType = 'image') => {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (err) {
    logger.error(`Cloudinary delete error: ${err.message}`);
  }
};

const getSecureUrl = (publicId, options = {}) => {
  return cloudinary.url(publicId, { secure: true, ...options });
};

module.exports = { uploadToCloudinary, deleteFromCloudinary, getSecureUrl };
