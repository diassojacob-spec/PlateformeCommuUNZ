/**
 * ============================================
 * EXPORT DE TOUS LES MIDDLEWARES
 * ============================================
 */

module.exports = {
  ...require('./auth'),
  ...require('./validation'),
  ...require('./upload'),
  ...require('./rateLimiter'),
  ...require('./errorHandler')
};