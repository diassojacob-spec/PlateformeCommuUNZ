/**
 * ============================================
 * ROUTES: CANAUX
 * ============================================
 */

const express = require('express');
const router = express.Router();
const channelController = require('../controllers/channelController');
const { authenticate, requireAdmin } = require('../middlewares/auth');
const {
  validateCreateChannel,
  validateUpdateChannel,
  validateResourceId,
  validateSearch
} = require('../middlewares/validation');

/**
 * @route   GET /api/channels
 * @desc    Obtenir tous les canaux publics
 * @access  Private
 */
router.get(
  '/',
  authenticate,
  channelController.getAllChannels
);

/**
 * @route   POST /api/channels
 * @desc    Créer un canal
 * @access  Private
 */
router.post(
  '/',
  authenticate,
  validateCreateChannel,
  channelController.createChannel
);

/**
 * @route   GET /api/channels/my-channels
 * @desc    Obtenir les canaux de l'utilisateur
 * @access  Private
 */
router.get(
  '/my-channels',
  authenticate,
  channelController.getMyChannels
);

/**
 * @route   GET /api/channels/search
 * @desc    Rechercher des canaux
 * @access  Private
 */
router.get(
  '/search',
  authenticate,
  validateSearch,
  channelController.searchChannels
);

/**
 * @route   GET /api/channels/category/:category
 * @desc    Obtenir les canaux par catégorie
 * @access  Private
 */
router.get(
  '/category/:category',
  authenticate,
  channelController.getChannelsByCategory
);

/**
 * @route   GET /api/channels/slug/:slug
 * @desc    Obtenir un canal par slug
 * @access  Private
 */
router.get(
  '/slug/:slug',
  authenticate,
  channelController.getChannelBySlug
);

/**
 * @route   GET /api/channels/:id
 * @desc    Obtenir un canal par ID
 * @access  Private
 */
router.get(
  '/:id',
  authenticate,
  validateResourceId,
  channelController.getChannel
);

/**
 * @route   PUT /api/channels/:id
 * @desc    Mettre à jour un canal
 * @access  Private (Admin du canal)
 */
router.put(
  '/:id',
  authenticate,
  validateResourceId,
  validateUpdateChannel,
  channelController.updateChannel
);

/**
 * @route   DELETE /api/channels/:id
 * @desc    Supprimer un canal
 * @access  Admin
 */
router.delete(
  '/:id',
  authenticate,
  requireAdmin,
  validateResourceId,
  channelController.deleteChannel
);

/**
 * @route   POST /api/channels/:id/join
 * @desc    Rejoindre un canal
 * @access  Private
 */
router.post(
  '/:id/join',
  authenticate,
  validateResourceId,
  channelController.joinChannel
);

/**
 * @route   POST /api/channels/:id/leave
 * @desc    Quitter un canal
 * @access  Private
 */
router.post(
  '/:id/leave',
  authenticate,
  validateResourceId,
  channelController.leaveChannel
);

/**
 * @route   GET /api/channels/:id/members
 * @desc    Obtenir les membres d'un canal
 * @access  Private
 */
router.get(
  '/:id/members',
  authenticate,
  validateResourceId,
  channelController.getChannelMembers
);

/**
 * @route   POST /api/channels/:id/invite
 * @desc    Inviter un utilisateur
 * @access  Private (Admin du canal)
 */
router.post(
  '/:id/invite',
  authenticate,
  validateResourceId,
  channelController.inviteUser
);

/**
 * @route   DELETE /api/channels/:id/members/:userId
 * @desc    Retirer un membre
 * @access  Private (Admin du canal)
 */
router.delete(
  '/:id/members/:userId',
  authenticate,
  validateResourceId,
  channelController.removeMember
);

/**
 * @route   PUT /api/channels/:id/members/:userId/role
 * @desc    Changer le rôle d'un membre
 * @access  Private (Admin du canal)
 */
router.put(
  '/:id/members/:userId/role',
  authenticate,
  validateResourceId,
  channelController.updateMemberRole
);

/**
 * @route   PUT /api/channels/:id/archive
 * @desc    Archiver un canal
 * @access  Private (Admin du canal)
 */
router.put(
  '/:id/archive',
  authenticate,
  validateResourceId,
  channelController.archiveChannel
);

/**
 * @route   PUT /api/channels/:id/unarchive
 * @desc    Désarchiver un canal
 * @access  Private (Admin du canal)
 */
router.put(
  '/:id/unarchive',
  authenticate,
  validateResourceId,
  channelController.unarchiveChannel
);

module.exports = router;