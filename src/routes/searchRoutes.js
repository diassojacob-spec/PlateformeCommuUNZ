/**
 * ============================================
 * ROUTES: RECHERCHE
 * ============================================
 */

const express = require('express');
const router = express.Router();
const searchController = require('../controllers/searchController');
const { authenticate } = require('../middlewares/auth');
const { searchLimiter } = require('../middlewares/rateLimiter');
const { validateSearch } = require('../middlewares/validation');

/**
 * @route   GET /api/search
 * @desc    Recherche globale
 * @access  Private
 */
router.get(
  '/',
  authenticate,
  searchLimiter,
  validateSearch,
  searchController.globalSearch
);

/**
 * @route   GET /api/search/users
 * @desc    Rechercher des utilisateurs
 * @access  Private
 */
router.get(
  '/users',
  authenticate,
  searchLimiter,
  validateSearch,
  searchController.searchUsers
);

/**
 * @route   GET /api/search/channels
 * @desc    Rechercher des canaux
 * @access  Private
 */
router.get(
  '/channels',
  authenticate,
  searchLimiter,
  validateSearch,
  searchController.searchChannels
);

/**
 * @route   GET /api/search/messages
 * @desc    Rechercher dans les messages (Elasticsearch)
 * @access  Private
 */
router.get(
  '/messages',
  authenticate,
  searchLimiter,
  validateSearch,
  searchController.searchMessagesAdvanced
);

/**
 * @route   GET /api/search/ufr/:ufr
 * @desc    Rechercher par UFR
 * @access  Private
 */
router.get(
  '/ufr/:ufr',
  authenticate,
  searchController.searchByUFR
);

/**
 * @route   GET /api/search/suggestions
 * @desc    Obtenir des suggestions de recherche
 * @access  Private
 */
router.get(
  '/suggestions',
  authenticate,
  searchController.getSuggestions
);

/**
 * @route   POST /api/search/advanced
 * @desc    Recherche avancée avec filtres
 * @access  Private
 */
router.post(
  '/advanced',
  authenticate,
  searchLimiter,
  searchController.advancedSearch
);

module.exports = router;