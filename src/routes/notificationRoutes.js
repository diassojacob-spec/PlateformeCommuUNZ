/**
 * ============================================
 * ROUTES: NOTIFICATIONS
 * ============================================
 */

const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { authenticate, requireAdmin } = require('../middlewares/auth');
const { validateResourceId } = require('../middlewares/validation');

/**
 * @route   GET /api/notifications
 * @desc    Obtenir toutes les notifications de l'utilisateur
 * @access  Private
 */
router.get(
  '/',
  authenticate,
  notificationController.getNotifications
);

/**
 * @route   GET /api/notifications/unread/count
 * @desc    Obtenir le nombre de notifications non lues
 * @access  Private
 */
router.get(
  '/unread/count',
  authenticate,
  notificationController.getUnreadCount
);

/**
 * @route   PUT /api/notifications/read-all
 * @desc    Marquer toutes les notifications comme lues
 * @access  Private
 */
router.put(
  '/read-all',
  authenticate,
  notificationController.markAllAsRead
);

/**
 * @route   DELETE /api/notifications/read
 * @desc    Supprimer toutes les notifications lues
 * @access  Private
 */
router.delete(
  '/read',
  authenticate,
  notificationController.deleteAllRead
);

/**
 * @route   POST /api/notifications/system
 * @desc    Créer une notification système (Admin)
 * @access  Admin
 */
router.post(
  '/system',
  authenticate,
  requireAdmin,
  notificationController.createSystemNotification
);

/**
 * @route   DELETE /api/notifications/cleanup
 * @desc    Nettoyer les notifications expirées (Admin)
 * @access  Admin
 */
router.delete(
  '/cleanup',
  authenticate,
  requireAdmin,
  notificationController.cleanupExpired
);

/**
 * @route   PUT /api/notifications/:id/read
 * @desc    Marquer une notification comme lue
 * @access  Private
 */
router.put(
  '/:id/read',
  authenticate,
  validateResourceId,
  notificationController.markAsRead
);

/**
 * @route   DELETE /api/notifications/:id
 * @desc    Supprimer une notification
 * @access  Private
 */
router.delete(
  '/:id',
  authenticate,
  validateResourceId,
  notificationController.deleteNotification
);

module.exports = router;