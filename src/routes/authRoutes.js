/**
 * ============================================
 * ROUTES: AUTHENTIFICATION
 * ============================================
 */

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { authLimiter, registerLimiter } = require('../middlewares/rateLimiter');
const {
  validateCheckMatricule,
  validateRegister,
  validateLogin,
  validateChangePassword
} = require('../middlewares/validation');

/**
 * @route   GET /api/auth/check-matricule/:matricule
 * @desc    Vérifier si un matricule existe dans CampusFaso
 * @access  Public
 */
router.get(
  '/check-matricule/:matricule',
  validateCheckMatricule,
  authController.checkMatricule
);

/**
 * @route   POST /api/auth/register
 * @desc    Inscription d'un nouvel utilisateur
 * @access  Public
 */
router.post(
  '/register',
  registerLimiter,
  validateRegister,
  authController.register
);

/**
 * @route   POST /api/auth/login
 * @desc    Connexion
 * @access  Public
 */
router.post(
  '/login',
  authLimiter,
  validateLogin,
  authController.login
);

/**
 * @route   POST /api/auth/logout
 * @desc    Déconnexion
 * @access  Private
 */
router.post(
  '/logout',
  authenticate,
  authController.logout
);

/**
 * @route   POST /api/auth/refresh
 * @desc    Rafraîchir le token d'accès
 * @access  Public
 */
router.post(
  '/refresh',
  authController.refreshToken
);

/**
 * @route   GET /api/auth/me
 * @desc    Obtenir l'utilisateur actuel
 * @access  Private
 */
router.get(
  '/me',
  authenticate,
  authController.getMe
);

/**
 * @route   PUT /api/auth/change-password
 * @desc    Changer le mot de passe
 * @access  Private
 */
router.put(
  '/change-password',
  authenticate,
  validateChangePassword,
  authController.changePassword
);

module.exports = router;