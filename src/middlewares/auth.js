/**
 * ============================================
 * MIDDLEWARE: AUTHENTIFICATION JWT
 * ============================================
 */

const { verifyToken, extractTokenFromHeader } = require('../utils/jwt');
const { errorResponse } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * Vérifier le token JWT
 */
const authenticate = async (req, res, next) => {
  try {
    // Extraire le token du header
    const token = extractTokenFromHeader(req.headers.authorization);
    
    if (!token) {
      return res.status(401).json(
        errorResponse('Token d\'authentification manquant')
      );
    }
    
    // Vérifier le token
    const decoded = verifyToken(token);
    
    // Ajouter les infos utilisateur à la requête
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      matricule: decoded.matricule
    };
    
    logger.debug(`Utilisateur authentifié: ${req.user.email}`);
    next();
    
  } catch (error) {
    logger.warn('Échec authentification:', error.message);
    
    return res.status(401).json(
      errorResponse('Token invalide ou expiré')
    );
  }
};

/**
 * Vérifier le rôle (teacher ou admin)
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json(
        errorResponse('Authentification requise')
      );
    }
    if (!roles.includes(req.user.role)) {
      logger.warn(`Accès refusé: user ${req.user.id} n'a pas le rôle requis`);
      return res.status(403).json(
        errorResponse('Accès refusé. Permissions insuffisantes.')
      );
    }
    
    next();
  };
};

/**
 * Vérifier si l'utilisateur est enseignant
 */
const requireTeacher = requireRole('teacher', 'admin');

/**
 * Vérifier si l'utilisateur est admin
 */
const requireAdmin = requireRole('admin');

/**
 * Middleware optionnel (ne bloque pas si pas de token)
 */
const optionalAuth = async (req, res, next) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);
    
    if (token) {
      const decoded = verifyToken(token);
      req.user = {
        id: decoded.userId,
        email: decoded.email,
        role: decoded.role,
        matricule: decoded.matricule
      };
    }
    
    next();
    
  } catch (error) {
    // Continuer même si le token est invalide
    next();
  }
};

module.exports = {
  authenticate,
  requireRole,
  requireTeacher,
  requireAdmin,
  optionalAuth
};