/**
 * ============================================
 * MIDDLEWARE: LIMITATION DE REQUÊTES
 * ============================================
 */

const rateLimit = require('express-rate-limit');
const { errorResponse } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * Limiter global (toutes les routes)
 */
const globalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: errorResponse('Trop de requêtes, veuillez réessayer plus tard'),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Rate limit dépassé: ${req.ip}`);
    res.status(429).json(
      errorResponse('Trop de requêtes. Veuillez patienter avant de réessayer.')
    );
  }
});

/**
 * Limiter pour l'authentification (plus strict)
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 tentatives max
  message: errorResponse('Trop de tentatives de connexion'),
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    logger.warn(`Trop de tentatives de connexion: ${req.ip}`);
    res.status(429).json(
      errorResponse('Trop de tentatives. Veuillez patienter 15 minutes.')
    );
  }
});

/**
 * Limiter pour l'inscription
 */
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 heure
  max: 3, // 3 inscriptions max par heure
  message: errorResponse('Trop d\'inscriptions'),
  handler: (req, res) => {
    logger.warn(`Trop d'inscriptions: ${req.ip}`);
    res.status(429).json(
      errorResponse('Trop d\'inscriptions. Veuillez patienter.')
    );
  }
});

/**
 * Limiter pour les messages
 */
const messageLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 messages max par minute
  message: errorResponse('Trop de messages envoyés'),
  handler: (req, res) => {
    logger.warn(`Trop de messages: user ${req.user?.id || req.ip}`);
    res.status(429).json(
      errorResponse('Vous envoyez trop de messages. Ralentissez un peu.')
    );
  }
});

/**
 * Limiter pour l'upload de fichiers
 */
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 heure
  max: 20, // 20 uploads max par heure
  message: errorResponse('Trop d\'uploads'),
  handler: (req, res) => {
    logger.warn(`Trop d'uploads: user ${req.user?.id || req.ip}`);
    res.status(429).json(
      errorResponse('Trop d\'uploads de fichiers. Veuillez patienter.')
    );
  }
});

/**
 * Limiter pour la recherche
 */
const searchLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // 20 recherches max par minute
  message: errorResponse('Trop de recherches'),
  handler: (req, res) => {
    logger.warn(`Trop de recherches: user ${req.user?.id || req.ip}`);
    res.status(429).json(
      errorResponse('Trop de recherches. Ralentissez un peu.')
    );
  }
});

module.exports = {
  globalLimiter,
  authLimiter,
  registerLimiter,
  messageLimiter,
  uploadLimiter,
  searchLimiter
};