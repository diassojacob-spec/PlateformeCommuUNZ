/**
 * ============================================
 * GESTION JWT (JSON Web Tokens)
 * ============================================
 */

const jwt = require('jsonwebtoken');
const logger = require('./logger');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-me';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '24h';
const JWT_REFRESH_EXPIRE = process.env.JWT_REFRESH_EXPIRE || '7d';

/**
 * Générer un token JWT
 */
function generateToken(payload, expiresIn = JWT_EXPIRE) {
  try {
    const token = jwt.sign(payload, JWT_SECRET, {
      expiresIn,
      issuer: 'unz-communication',
    });
    
    logger.debug(`🔑 Token généré pour user ID: ${payload.userId}`);
    return token;
  } catch (error) {
    logger.error('❌ Erreur génération token:', error);
    throw new Error('Erreur lors de la génération du token');
  }
}

/**
 * Générer un access token
 */
function generateAccessToken(user) {
  const payload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    matricule: user.matricule,
    type: 'access'
  };
  
  return generateToken(payload, JWT_EXPIRE);
}

/**
 * Générer un refresh token
 */
function generateRefreshToken(user) {
  const payload = {
    userId: user.id,
    type: 'refresh'
  };
  
  return generateToken(payload, JWT_REFRESH_EXPIRE);
}

/**
 * Vérifier un token JWT
 */
function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'unz-communication'
    });
    
    logger.debug(`✅ Token vérifié pour user ID: ${decoded.userId}`);
    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      logger.warn('⏱️  Token expiré');
      throw new Error('Token expiré');
    } else if (error.name === 'JsonWebTokenError') {
      logger.warn('❌ Token invalide');
      throw new Error('Token invalide');
    } else {
      logger.error('❌ Erreur vérification token:', error);
      throw new Error('Erreur lors de la vérification du token');
    }
  }
}

/**
 * Décoder un token sans le vérifier (pour debug)
 */
function decodeToken(token) {
  try {
    return jwt.decode(token);
  } catch (error) {
    logger.error('❌ Erreur décodage token:', error);
    return null;
  }
}

/**
 * Extraire le token du header Authorization
 */
function extractTokenFromHeader(authHeader) {
  if (!authHeader) {
    return null;
  }
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }
  
  return parts[1];
}

/**
 * Vérifier si un token est expiré
 */
function isTokenExpired(token) {
  try {
    const decoded = jwt.decode(token);
    if (!decoded || !decoded.exp) {
      return true;
    }
    
    const currentTime = Math.floor(Date.now() / 1000);
    return decoded.exp < currentTime;
  } catch (error) {
    return true;
  }
}

module.exports = {
  generateToken,
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
  decodeToken,
  extractTokenFromHeader,
  isTokenExpired
};