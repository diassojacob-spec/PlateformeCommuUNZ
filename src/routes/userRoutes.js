/**
 * ============================================
 * ROUTES: UTILISATEURS
 * ============================================
 */

const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate, requireAdmin } = require('../middlewares/auth');
const { uploadSingle, handleUploadError } = require('../middlewares/upload');
const {
  validateUpdateProfile,
  validateUpdateStatus,
  validateResourceId,
  validateSearch
} = require('../middlewares/validation');

/**
 * @route   GET /api/users/search
 * @desc    Rechercher des utilisateurs
 * @access  Private
 */
router.get(
  '/search',
  authenticate,
  validateSearch,
  userController.searchUsers
);

/**
 * @route   GET /api/users/online
 * @desc    Obtenir les utilisateurs en ligne
 * @access  Private
 */
router.get(
  '/online',
  authenticate,
  userController.getOnlineUsers
);

/**
 * @route   GET /api/users/ufr/:ufr
 * @desc    Obtenir les utilisateurs d'une UFR
 * @access  Private
 */
router.get(
  '/ufr/:ufr',
  authenticate,
  userController.getUsersByUFR
);

/**
 * @route   PUT /api/users/profile
 * @desc    Mettre à jour le profil
 * @access  Private
 */
router.put(
  '/profile',
  authenticate,
  validateUpdateProfile,
  userController.updateProfile
);

/**
 * @route   PUT /api/users/avatar
 * @desc    Mettre à jour l'avatar
 * @access  Private
 */
router.put(
  '/avatar',
  authenticate,
  uploadSingle,
  handleUploadError,
  userController.updateAvatar
);

/**
 * @route   PUT /api/users/status
 * @desc    Mettre à jour le statut
 * @access  Private
 */
router.put(
  '/status',
  authenticate,
  validateUpdateStatus,
  userController.updateStatus
);

/**
 * @route   DELETE /api/users/account
 * @desc    Désactiver son propre compte
 * @access  Private
 */
router.delete(
  '/account',
  authenticate,
  userController.deactivateAccount
);

/**
 * @route   GET /api/users/:id
 * @desc    Obtenir le profil d'un utilisateur
 * @access  Private
 */
router.get(
  '/:id',
  authenticate,
  validateResourceId,
  userController.getUser
);

/**
 * @route   GET /api/users/:id/stats
 * @desc    Obtenir les statistiques d'un utilisateur
 * @access  Private
 */
router.get(
  '/:id/stats',
  authenticate,
  validateResourceId,
  userController.getUserStats
);

/**
 * @route   DELETE /api/users/:id/deactivate
 * @desc    Désactiver un utilisateur (Admin)
 * @access  Admin
 */
router.delete(
  '/:id/deactivate',
  authenticate,
  requireAdmin,
  validateResourceId,
  userController.deactivateUser
);

/**
 * @route   PUT /api/users/:id/activate
 * @desc    Réactiver un utilisateur (Admin)
 * @access  Admin
 */
router.put(
  '/:id/activate',
  authenticate,
  requireAdmin,
  validateResourceId,
  userController.activateUser
);

module.exports = router;