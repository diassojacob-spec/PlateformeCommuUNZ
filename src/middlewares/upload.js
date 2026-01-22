/**
 * ============================================
 * MIDDLEWARE: UPLOAD DE FICHIERS (MULTER)
 * ============================================
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { errorResponse } = require('../utils/helpers');
const logger = require('../utils/logger');

// Créer les dossiers s'ils n'existent pas
const uploadDirs = {
  avatars: path.join(__dirname, '../../uploads/avatars'),
  attachments: path.join(__dirname, '../../uploads/attachments'),
  temp: path.join(__dirname, '../../uploads/temp')
};

Object.values(uploadDirs).forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

/**
 * Configuration du stockage
 */
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Déterminer le dossier selon le type de fichier
    let uploadPath = uploadDirs.temp;
    
    if (req.path.includes('avatar')) {
      uploadPath = uploadDirs.avatars;
    } else if (req.path.includes('attachment') || req.path.includes('message')) {
      uploadPath = uploadDirs.attachments;
    }
    
    cb(null, uploadPath);
  },
  
  filename: function (req, file, cb) {
    // Générer un nom unique
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

/**
 * Filtrer les types de fichiers
 */
const fileFilter = (req, file, cb) => {
  // Types autorisés
  const allowedMimes = process.env.ALLOWED_FILE_TYPES?.split(',') || [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'video/mp4',
    'video/webm',
    'audio/mpeg',
    'audio/wav'
  ];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Type de fichier non autorisé: ${file.mimetype}`), false);
  }
};

/**
 * Configuration de multer
 */
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 52428800, // 50MB par défaut
    files: 5 // Maximum 5 fichiers à la fois
  }
});

/**
 * Middleware pour un seul fichier (avatar)
 */
const uploadSingle = upload.single('file');

/**
 * Middleware pour plusieurs fichiers (attachments)
 */
const uploadMultiple = upload.array('files', 5);

/**
 * Gestionnaire d'erreurs Multer
 */
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    // Erreurs Multer
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json(
        errorResponse('Fichier trop volumineux. Taille maximale: 50MB')
      );
    }
    
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json(
        errorResponse('Trop de fichiers. Maximum: 5 fichiers')
      );
    }
    
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json(
        errorResponse('Nom de champ inattendu')
      );
    }
    
    return res.status(400).json(
      errorResponse(`Erreur upload: ${err.message}`)
    );
  } else if (err) {
    // Autres erreurs
    return res.status(400).json(
      errorResponse(err.message || 'Erreur lors de l\'upload du fichier')
    );
  }
  
  next();
};

/**
 * Déterminer le type de fichier
 */
function getFileType(mimetype) {
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.startsWith('video/')) return 'video';
  if (mimetype.startsWith('audio/')) return 'audio';
  if (mimetype.includes('pdf') || mimetype.includes('document') || mimetype.includes('sheet')) {
    return 'document';
  }
  return 'other';
}

/**
 * Supprimer un fichier
 */
async function deleteFile(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      logger.debug(`Fichier supprimé: ${filePath}`);
    }
  } catch (error) {
    logger.error('Erreur suppression fichier:', error);
  }
}

/**
 * Nettoyer les fichiers temporaires
 */
async function cleanTempFiles() {
  try {
    const files = fs.readdirSync(uploadDirs.temp);
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 heures
    
    let cleaned = 0;
    
    for (const file of files) {
      const filePath = path.join(uploadDirs.temp, file);
      const stats = fs.statSync(filePath);
      
      if (now - stats.mtimeMs > maxAge) {
        fs.unlinkSync(filePath);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      logger.info(`✅ ${cleaned} fichiers temporaires nettoyés`);
    }
  } catch (error) {
    logger.error('Erreur nettoyage fichiers temp:', error);
  }
}

// Nettoyer les fichiers temp toutes les heures
setInterval(cleanTempFiles, 60 * 60 * 1000);

module.exports = {
  uploadSingle,
  uploadMultiple,
  handleUploadError,
  getFileType,
  deleteFile,
  cleanTempFiles
};