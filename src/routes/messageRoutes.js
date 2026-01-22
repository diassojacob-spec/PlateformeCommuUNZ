/**
 * ============================================
 * ROUTES: MESSAGES
 * ============================================
 */

const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const { authenticate } = require('../middlewares/auth');
const { uploadMultiple, handleUploadError } = require('../middlewares/upload');
const { messageLimiter, uploadLimiter } = require('../middlewares/rateLimiter');
const {
  validateSendMessage,
  validateUpdateMessage,
  validateResourceId,
  validatePagination,
  validateSearch
} = require('../middlewares/validation');

/**
 * @route   GET /api/channels/:channelId/messages
 * @desc    Obtenir les messages d'un canal
 * @access  Private
 */
router.get(
  '/channels/:channelId/messages',
  authenticate,
  validateResourceId,
  validatePagination,
  messageController.getMessages
);

/**
 * @route   POST /api/channels/:channelId/messages
 * @desc    Envoyer un message
 * @access  Private
 */
router.post(
  '/channels/:channelId/messages',
  authenticate,
  messageLimiter,
  validateResourceId,
  validateSendMessage,
  messageController.sendMessage
);

/**
 * @route   POST /api/channels/:channelId/messages/with-files
 * @desc    Envoyer un message avec fichiers
 * @access  Private
 */
router.post(
  '/channels/:channelId/messages/with-files',
  authenticate,
  uploadLimiter,
  validateResourceId,
  uploadMultiple,
  handleUploadError,
  messageController.sendMessageWithFiles
);

/**
 * @route   GET /api/channels/:channelId/messages/search
 * @desc    Rechercher dans les messages d'un canal
 * @access  Private
 */
router.get(
  '/channels/:channelId/messages/search',
  authenticate,
  validateResourceId,
  validateSearch,
  messageController.searchMessages
);

/**
 * @route   PUT /api/channels/:channelId/read
 * @desc    Marquer les messages comme lus
 * @access  Private
 */
router.put(
  '/channels/:channelId/read',
  authenticate,
  validateResourceId,
  messageController.markAsRead
);

/**
 * @route   GET /api/channels/:channelId/stats
 * @desc    Obtenir les statistiques d'un canal
 * @access  Private
 */
router.get(
  '/channels/:channelId/stats',
  authenticate,
  validateResourceId,
  messageController.getChannelStats
);

/**
 * @route   GET /api/messages/:id
 * @desc    Obtenir un message par ID
 * @access  Private
 */
router.get(
  '/messages/:id',
  authenticate,
  validateResourceId,
  messageController.getMessage
);

/**
 * @route   PUT /api/messages/:id
 * @desc    Modifier un message
 * @access  Private
 */
router.put(
  '/messages/:id',
  authenticate,
  validateResourceId,
  validateUpdateMessage,
  messageController.updateMessage
);

/**
 * @route   DELETE /api/messages/:id
 * @desc    Supprimer un message
 * @access  Private
 */
router.delete(
  '/messages/:id',
  authenticate,
  validateResourceId,
  messageController.deleteMessage
);

/**
 * @route   GET /api/messages/:id/replies
 * @desc    Obtenir les réponses d'un thread
 * @access  Private
 */
router.get(
  '/messages/:id/replies',
  authenticate,
  validateResourceId,
  messageController.getThreadReplies
);

module.exports = router;