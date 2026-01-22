/**
 * ============================================
 * CONTRÔLEUR: CANAUX
 * ============================================
 */

const Channel = require('../models/Channel');
const ChannelMember = require('../models/ChannelMember');
const { successResponse, errorResponse, generateSlug } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * Créer un canal
 * POST /api/channels
 */
exports.createChannel = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { name, description, type, category, allow_student_post, allow_file_upload } = req.body;
    
    // Générer le slug
    const slug = req.body.slug || generateSlug(name);
    
    // Vérifier si le slug existe déjà
    const existingChannel = await Channel.findBySlug(slug);
    if (existingChannel) {
      return res.status(409).json(
        errorResponse('Un canal avec ce nom existe déjà')
      );
    }
    
    // Créer le canal
    const channel = await Channel.create({
      name,
      slug,
      description,
      type,
      category,
      created_by: userId,
      allow_student_post,
      allow_file_upload
    });
    
    logger.info(`✅ Canal créé: ${channel.name} par user ${userId}`);
    
    res.status(201).json(
      successResponse(channel, 'Canal créé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur createChannel:', error);
    next(error);
  }
};

/**
 * Obtenir tous les canaux publics
 * GET /api/channels
 */
exports.getAllChannels = async (req, res, next) => {
  try {
    const channels = await Channel.findAllPublic();
    
    res.status(200).json(
      successResponse({
        channels,
        count: channels.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getAllChannels:', error);
    next(error);
  }
};

/**
 * Obtenir les canaux de l'utilisateur
 * GET /api/channels/my-channels
 */
exports.getMyChannels = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const channels = await Channel.findByUser(userId);
    
    res.status(200).json(
      successResponse({
        channels,
        count: channels.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getMyChannels:', error);
    next(error);
  }
};

/**
 * Obtenir un canal par ID
 * GET /api/channels/:id
 */
exports.getChannel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const channel = await Channel.findById(id);
    
    if (!channel) {
      return res.status(404).json(
        errorResponse('Canal non trouvé')
      );
    }
    
    // Vérifier si l'utilisateur est membre (pour les canaux privés)
    if (channel.type === 'private') {
      const isMember = await Channel.isMember(id, userId);
      if (!isMember) {
        return res.status(403).json(
          errorResponse('Accès refusé. Vous devez être membre de ce canal.')
        );
      }
    }
    
    res.status(200).json(
      successResponse(channel)
    );
    
  } catch (error) {
    logger.error('Erreur getChannel:', error);
    next(error);
  }
};

/**
 * Obtenir un canal par slug
 * GET /api/channels/slug/:slug
 */
exports.getChannelBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const userId = req.user.id;
    
    const channel = await Channel.findBySlug(slug);
    
    if (!channel) {
      return res.status(404).json(
        errorResponse('Canal non trouvé')
      );
    }
    
    // Vérifier si l'utilisateur est membre (pour les canaux privés)
    if (channel.type === 'private') {
      const isMember = await Channel.isMember(channel.id, userId);
      if (!isMember) {
        return res.status(403).json(
          errorResponse('Accès refusé')
        );
      }
    }
    
    res.status(200).json(
      successResponse(channel)
    );
    
  } catch (error) {
    logger.error('Erreur getChannelBySlug:', error);
    next(error);
  }
};

/**
 * Obtenir les canaux par catégorie
 * GET /api/channels/category/:category
 */
exports.getChannelsByCategory = async (req, res, next) => {
  try {
    const { category } = req.params;
    
    const channels = await Channel.findByCategory(category);
    
    res.status(200).json(
      successResponse({
        category,
        channels,
        count: channels.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getChannelsByCategory:', error);
    next(error);
  }
};

/**
 * Rechercher des canaux
 * GET /api/channels/search?q=term
 */
exports.searchChannels = async (req, res, next) => {
  try {
    const { q } = req.query;
    const limit = parseInt(req.query.limit) || 20;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json(
        errorResponse('Le terme de recherche doit contenir au moins 2 caractères')
      );
    }
    
    const channels = await Channel.search(q.trim(), limit);
    
    res.status(200).json(
      successResponse({
        channels,
        count: channels.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur searchChannels:', error);
    next(error);
  }
};

/**
 * Mettre à jour un canal
 * PUT /api/channels/:id
 */
exports.updateChannel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const updates = req.body;
    
    // Vérifier si l'utilisateur est admin du canal
    const isAdmin = await Channel.isAdmin(id, userId);
    
    if (!isAdmin && req.user.role !== 'admin') {
      return res.status(403).json(
        errorResponse('Accès refusé. Seuls les admins du canal peuvent le modifier.')
      );
    }
    
    const updatedChannel = await Channel.update(id, updates);
    
    if (!updatedChannel) {
      return res.status(404).json(
        errorResponse('Canal non trouvé')
      );
    }
    
    logger.info(`✅ Canal mis à jour: ${id} par user ${userId}`);
    
    res.status(200).json(
      successResponse(updatedChannel, 'Canal mis à jour avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur updateChannel:', error);
    next(error);
  }
};

/**
 * Rejoindre un canal
 * POST /api/channels/:id/join
 */
exports.joinChannel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const channel = await Channel.findById(id);
    
    if (!channel) {
      return res.status(404).json(
        errorResponse('Canal non trouvé')
      );
    }
    
    // Vérifier si déjà membre
    const isMember = await Channel.isMember(id, userId);
    if (isMember) {
      return res.status(409).json(
        errorResponse('Vous êtes déjà membre de ce canal')
      );
    }
    
    // Les canaux privés nécessitent une invitation
    if (channel.type === 'private') {
      return res.status(403).json(
        errorResponse('Ce canal nécessite une invitation')
      );
    }
    
    // Ajouter l'utilisateur
    await ChannelMember.add(id, userId, 'member');
    
    logger.info(`✅ User ${userId} a rejoint le canal ${id}`);
    
    res.status(200).json(
      successResponse(null, 'Vous avez rejoint le canal avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur joinChannel:', error);
    next(error);
  }
};

/**
 * Quitter un canal
 * POST /api/channels/:id/leave
 */
exports.leaveChannel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Vérifier si membre
    const isMember = await Channel.isMember(id, userId);
    if (!isMember) {
      return res.status(404).json(
        errorResponse('Vous n\'êtes pas membre de ce canal')
      );
    }
    
    // Retirer l'utilisateur
    await ChannelMember.remove(id, userId);
    
    logger.info(`✅ User ${userId} a quitté le canal ${id}`);
    
    res.status(200).json(
      successResponse(null, 'Vous avez quitté le canal')
    );
    
  } catch (error) {
    logger.error('Erreur leaveChannel:', error);
    next(error);
  }
};

/**
 * Obtenir les membres d'un canal
 * GET /api/channels/:id/members
 */
exports.getChannelMembers = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Vérifier si le canal existe
    const channel = await Channel.findById(id);
    if (!channel) {
      return res.status(404).json(
        errorResponse('Canal non trouvé')
      );
    }
    
    // Pour les canaux privés, vérifier si l'utilisateur est membre
    if (channel.type === 'private') {
      const isMember = await Channel.isMember(id, userId);
      if (!isMember) {
        return res.status(403).json(
          errorResponse('Accès refusé')
        );
      }
    }
    
    const members = await ChannelMember.findByChannel(id);
    
    res.status(200).json(
      successResponse({
        members,
        count: members.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getChannelMembers:', error);
    next(error);
  }
};

/**
 * Inviter un utilisateur dans un canal
 * POST /api/channels/:id/invite
 */
exports.inviteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userId: targetUserId } = req.body;
    const userId = req.user.id;
    
    // Vérifier si l'utilisateur est admin du canal
    const isAdmin = await Channel.isAdmin(id, userId);
    if (!isAdmin) {
      return res.status(403).json(
        errorResponse('Seuls les admins peuvent inviter des membres')
      );
    }
    
    // Vérifier si déjà membre
    const isMember = await Channel.isMember(id, targetUserId);
    if (isMember) {
      return res.status(409).json(
        errorResponse('Cet utilisateur est déjà membre')
      );
    }
    
    // Ajouter l'utilisateur
    await ChannelMember.add(id, targetUserId, 'member');
    
    // TODO: Créer une notification
    const Notification = require('../models/Notification');
    await Notification.createChannelInvite(targetUserId, userId, id);
    
    logger.info(`✅ User ${targetUserId} invité dans canal ${id} par user ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Invitation envoyée avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur inviteUser:', error);
    next(error);
  }
};

/**
 * Retirer un membre (Admin uniquement)
 * DELETE /api/channels/:id/members/:userId
 */
exports.removeMember = async (req, res, next) => {
  try {
    const { id, userId: targetUserId } = req.params;
    const userId = req.user.id;
    
    // Vérifier si l'utilisateur est admin du canal
    const isAdmin = await Channel.isAdmin(id, userId);
    if (!isAdmin && req.user.role !== 'admin') {
      return res.status(403).json(
        errorResponse('Seuls les admins peuvent retirer des membres')
      );
    }
    
    // Retirer le membre
    const removed = await ChannelMember.remove(id, targetUserId);
    
    if (!removed) {
      return res.status(404).json(
        errorResponse('Membre non trouvé')
      );
    }
    
    logger.info(`✅ User ${targetUserId} retiré du canal ${id} par admin ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Membre retiré avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur removeMember:', error);
    next(error);
  }
};

/**
 * Changer le rôle d'un membre
 * PUT /api/channels/:id/members/:userId/role
 */
exports.updateMemberRole = async (req, res, next) => {
  try {
    const { id, userId: targetUserId } = req.params;
    const { role } = req.body;
    const userId = req.user.id;
    
    // Vérifier si l'utilisateur est admin du canal
    const isAdmin = await Channel.isAdmin(id, userId);
    if (!isAdmin && req.user.role !== 'admin') {
      return res.status(403).json(
        errorResponse('Seuls les admins peuvent modifier les rôles')
      );
    }
    
    // Mettre à jour le rôle
    await ChannelMember.updateRole(id, targetUserId, role);
    
    logger.info(`✅ Rôle de user ${targetUserId} mis à jour à ${role} dans canal ${id}`);
    
    res.status(200).json(
      successResponse(null, 'Rôle mis à jour avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur updateMemberRole:', error);
    next(error);
  }
};

/**
 * Archiver un canal (Admin uniquement)
 * PUT /api/channels/:id/archive
 */
exports.archiveChannel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Vérifier si l'utilisateur est admin du canal ou admin système
    const isAdmin = await Channel.isAdmin(id, userId);
    if (!isAdmin && req.user.role !== 'admin') {
      return res.status(403).json(
        errorResponse('Seuls les admins peuvent archiver ce canal')
      );
    }
    
    await Channel.archive(id);
    
    logger.info(`✅ Canal ${id} archivé par user ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Canal archivé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur archiveChannel:', error);
    next(error);
  }
};

/**
 * Désarchiver un canal (Admin uniquement)
 * PUT /api/channels/:id/unarchive
 */
exports.unarchiveChannel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Vérifier si l'utilisateur est admin du canal ou admin système
    const isAdmin = await Channel.isAdmin(id, userId);
    if (!isAdmin && req.user.role !== 'admin') {
      return res.status(403).json(
        errorResponse('Seuls les admins peuvent désarchiver ce canal')
      );
    }
    
    await Channel.unarchive(id);
    
    logger.info(`✅ Canal ${id} désarchivé par user ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Canal désarchivé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur unarchiveChannel:', error);
    next(error);
  }
};

/**
 * Supprimer un canal (Admin système uniquement)
 * DELETE /api/channels/:id
 */
exports.deleteChannel = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    await Channel.delete(id);
    
    logger.info(`✅ Canal ${id} supprimé`);
    
    res.status(200).json(
      successResponse(null, 'Canal supprimé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur deleteChannel:', error);
    next(error);
  }
};