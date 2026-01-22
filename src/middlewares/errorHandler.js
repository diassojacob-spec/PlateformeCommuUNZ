/**
 * ============================================
 * MIDDLEWARE: GESTIONNAIRE D'ERREURS GLOBAL
 * ============================================
 */

const logger = require('../utils/logger');
const { errorResponse } = require('../utils/helpers');

/**
 * Gestionnaire d'erreurs global
 */
const errorHandler = (err, req, res, next) => {
  // Logger l'erreur
  logger.error('Erreur non gérée:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    ip: req.ip,
    user: req.user?.id
  });
  
  // Erreur de validation
  if (err.name === 'ValidationError') {
    return res.status(400).json(
      errorResponse('Erreur de validation', err.errors)
    );
  }
  
  // Erreur JWT
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json(
      errorResponse('Token invalide')
    );
  }
  
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json(
      errorResponse('Token expiré')
    );
  }
  
  // Erreur PostgreSQL
  if (err.code) {
    // Violation de contrainte unique
    if (err.code === '23505') {
      return res.status(409).json(
        errorResponse('Cette ressource existe déjà')
      );
    }
    
    // Violation de clé étrangère
    if (err.code === '23503') {
      return res.status(400).json(
        errorResponse('Référence invalide')
      );
    }
    
    // Violation de contrainte NOT NULL
    if (err.code === '23502') {
      return res.status(400).json(
        errorResponse('Champ requis manquant')
      );
    }
  }
  
  // Erreur Multer
  if (err.name === 'MulterError') {
    return res.status(400).json(
      errorResponse(`Erreur upload: ${err.message}`)
    );
  }
  
  // Erreur par défaut
  const statusCode = err.statusCode || err.status || 500;
  const message = process.env.NODE_ENV === 'production' 
    ? 'Une erreur est survenue' 
    : err.message;
  
  res.status(statusCode).json(
    errorResponse(message, process.env.NODE_ENV === 'development' ? { stack: err.stack } : null)
  );
};

/**
 * Gestionnaire pour les routes non trouvées
 */
const notFoundHandler = (req, res) => {
  logger.warn(`Route non trouvée: ${req.method} ${req.path}`);
  
  res.status(404).json(
    errorResponse('Route non trouvée', {
      path: req.path,
      method: req.method
    })
  );
};

module.exports = {
  errorHandler,
  notFoundHandler
};