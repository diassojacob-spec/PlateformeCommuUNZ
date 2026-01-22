/**
 * ============================================
 * CONTRÔLEUR: MESSAGES
 * ============================================
 */

const Message = require('../models/Message');
const Attachment = require('../models/Attachment');
const Channel = require('../models/Channel');
const ChannelMember = require('../models/ChannelMember');
const Notification = require('../models/Notification');
const { successResponse, errorResponse, extractMentions } = require('../utils/helpers');
const { getFileType } = require('../middlewares/upload');
const logger = require('../utils/logger');

/**
 * Obtenir les messages d'un canal
 * GET /api/channels/:channelId/messages
 */
exports.getMessages = async (req, res, next) => {
  try {
    const { channelId } = req.params;
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    
    // Vérifier si l'utilisateur est membre du canal
    const isMember = await Channel.isMember(channelId, userId);
    if (!isMember) {
      return res.status(403).json(
        errorResponse('Accès refusé. Vous devez être membre de ce canal.')
      );
    }
    
    // Récupérer les messages
    const messages = await Message.findByChannel(channelId, limit, offset);
    
    // Récupérer les pièces jointes pour chaque message
    for (const message of messages) {
      message.attachments = await Attachment.findByMessage(message.id);
    }
    
    res.status(200).json(
      successResponse({
        messages,
        count: messages.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getMessages:', error);
    next(error);
  }
};

/**
 * Obtenir un message par ID
 * GET /api/messages/:id
 */
exports.getMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const message = await Message.findById(id);
    
    if (!message) {
      return res.status(404).json(
        errorResponse('Message non trouvé')
      );
    }
    
    // Vérifier si l'utilisateur est membre du canal
    const isMember = await Channel.isMember(message.channel_id, userId);
    if (!isMember) {
      return res.status(403).json(
        errorResponse('Accès refusé')
      );
    }
    
    // Récupérer les pièces jointes
    message.attachments = await Attachment.findByMessage(id);
    
    res.status(200).json(
      successResponse(message)
    );
    
  } catch (error) {
    logger.error('Erreur getMessage:', error);
    next(error);
  }
};

/**
 * Envoyer un message
 * POST /api/channels/:channelId/messages
 */
exports.sendMessage = async (req, res, next) => {
  try {
    const { channelId } = req.params;
    const userId = req.user.id;
    const { content, message_type, parent_message_id } = req.body;
    
    // Vérifier si l'utilisateur est membre du canal
    const isMember = await Channel.isMember(channelId, userId);
    if (!isMember) {
      return res.status(403).json(
        errorResponse('Vous devez être membre de ce canal pour envoyer des messages')
      );
    }
    
    // Vérifier les permissions d'écriture
    const channel = await Channel.findById(channelId);
    if (!channel.allow_student_post && req.user.role === 'student') {
      return res.status(403).json(
        errorResponse('Seuls les enseignants peuvent poster dans ce canal')
      );
    }
    
    // Extraire les mentions
    const mentions = extractMentions(content);
    
    // Créer le message
    const message = await Message.create({
      channel_id: channelId,
      sender_id: userId,
      content,
      message_type: message_type || 'text',
      parent_message_id: parent_message_id || null,
      mentions: mentions.length > 0 ? mentions : null
    });
    
    // Incrémenter le compteur de messages du canal
    await Channel.incrementMessageCount(channelId);
    
    // Créer des notifications pour les mentions
    if (mentions.length > 0) {
      // TODO: Convertir usernames en IDs et créer des notifications
      // Pour l'instant, on skip cette partie
    }
    
    // Récupérer le message complet avec les infos utilisateur
    const fullMessage = await Message.findById(message.id);
    
    logger.info(`✅ Message envoyé: ID ${message.id} dans canal ${channelId}`);
    
    res.status(201).json(
      successResponse(fullMessage, 'Message envoyé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur sendMessage:', error);
    next(error);
  }
};

/**
 * Envoyer un message avec fichiers
 * POST /api/channels/:channelId/messages/with-files
 */
exports.sendMessageWithFiles = async (req, res, next) => {
  try {
    const { channelId } = req.params;
    const userId = req.user.id;
    const { content } = req.body;
    const files = req.files;
    
    // Vérifier si l'utilisateur est membre du canal
    const isMember = await Channel.isMember(channelId, userId);
    if (!isMember) {
      return res.status(403).json(
        errorResponse('Accès refusé')
      );
    }
    
    // Vérifier les permissions d'upload
    const channel = await Channel.findById(channelId);
    if (!channel.allow_file_upload) {
      return res.status(403).json(
        errorResponse('L\'upload de fichiers n\'est pas autorisé dans ce canal')
      );
    }
    
    if (!channel.allow_student_post && req.user.role === 'student') {
      return res.status(403).json(
        errorResponse('Seuls les enseignants peuvent poster dans ce canal')
      );
    }
    
    // Créer le message
    const message = await Message.create({
      channel_id: channelId,
      sender_id: userId,
      content: content || '[Fichier(s) partagé(s)]',
      message_type: 'file'
    });
    
    // Ajouter les fichiers comme pièces jointes
    const attachments = [];
    
    for (const file of files) {
      const attachment = await Attachment.create({
        message_id: message.id,
        file_name: file.originalname,
        file_path: file.path.replace(/\\/g, '/'),
        file_size: file.size,
        mime_type: file.mimetype,
        file_type: getFileType(file.mimetype)
      });
      
      attachments.push(attachment);
    }
    
    // Récupérer le message complet
    const fullMessage = await Message.findById(message.id);
    fullMessage.attachments = attachments;
    
    logger.info(`✅ Message avec ${files.length} fichier(s) envoyé: ID ${message.id}`);
    
    res.status(201).json(
      successResponse(fullMessage, 'Message et fichiers envoyés avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur sendMessageWithFiles:', error);
    next(error);
  }
};

/**
 * Modifier un message
 * PUT /api/messages/:id
 */
exports.updateMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { content } = req.body;
    
    // Vérifier que le message appartient à l'utilisateur
    const message = await Message.findById(id);
    
    if (!message) {
      return res.status(404).json(
        errorResponse('Message non trouvé')
      );
    }
    
    if (message.sender_id !== userId) {
      return res.status(403).json(
        errorResponse('Vous ne pouvez modifier que vos propres messages')
      );
    }
    
    // Mettre à jour le message
    const updatedMessage = await Message.update(id, userId, content);
    
    if (!updatedMessage) {
      return res.status(404).json(
        errorResponse('Impossible de modifier le message')
      );
    }
    
    logger.info(`✅ Message modifié: ID ${id}`);
    
    res.status(200).json(
      successResponse(updatedMessage, 'Message modifié avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur updateMessage:', error);
    next(error);
  }
};

/**
 * Supprimer un message
 * DELETE /api/messages/:id
 */
exports.deleteMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Vérifier que le message appartient à l'utilisateur
    const message = await Message.findById(id);
    
    if (!message) {
      return res.status(404).json(
        errorResponse('Message non trouvé')
      );
    }
    
    // Seul l'auteur ou un admin peut supprimer
    if (message.sender_id !== userId && req.user.role !== 'admin') {
      return res.status(403).json(
        errorResponse('Vous ne pouvez supprimer que vos propres messages')
      );
    }
    
    // Supprimer le message
    const deleted = await Message.delete(id, userId);
    
    if (!deleted) {
      return res.status(404).json(
        errorResponse('Impossible de supprimer le message')
      );
    }
    
    logger.info(`✅ Message supprimé: ID ${id}`);
    
    res.status(200).json(
      successResponse(null, 'Message supprimé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur deleteMessage:', error);
    next(error);
  }
};

/**
 * Obtenir les réponses d'un thread
 * GET /api/messages/:id/replies
 */
exports.getThreadReplies = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Vérifier que le message parent existe
    const parentMessage = await Message.findById(id);
    
    if (!parentMessage) {
      return res.status(404).json(
        errorResponse('Message non trouvé')
      );
    }
    
    // Vérifier si l'utilisateur est membre du canal
    const isMember = await Channel.isMember(parentMessage.channel_id, userId);
    if (!isMember) {
      return res.status(403).json(
        errorResponse('Accès refusé')
      );
    }
    
    // Récupérer les réponses
    const replies = await Message.findReplies(id);
    
    res.status(200).json(
      successResponse({
        parent: parentMessage,
        replies,
        count: replies.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getThreadReplies:', error);
    next(error);
  }
};

/**
 * Marquer les messages comme lus
 * PUT /api/channels/:channelId/read
 */
exports.markAsRead = async (req, res, next) => {
  try {
    const { channelId } = req.params;
    const userId = req.user.id;
    const { lastMessageId } = req.body;
    
    // Mettre à jour le dernier message lu
    await ChannelMember.updateLastRead(channelId, userId, lastMessageId);
    
    // Réinitialiser le compteur de non-lus
    await ChannelMember.resetUnreadCount(channelId, userId);
    
    logger.debug(`Messages marqués comme lus dans canal ${channelId} pour user ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Messages marqués comme lus')
    );
    
  } catch (error) {
    logger.error('Erreur markAsRead:', error);
    next(error);
  }
};

/**
 * Rechercher dans les messages d'un canal
 * GET /api/channels/:channelId/messages/search
 */
exports.searchMessages = async (req, res, next) => {
  try {
    const { channelId } = req.params;
    const { q } = req.query;
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 20;
    
    // Vérifier si l'utilisateur est membre du canal
    const isMember = await Channel.isMember(channelId, userId);
    if (!isMember) {
      return res.status(403).json(
        errorResponse('Accès refusé')
      );
    }
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json(
        errorResponse('Le terme de recherche doit contenir au moins 2 caractères')
      );
    }
    
    // Rechercher dans les messages
    const messages = await Message.search(channelId, q.trim(), limit);
    
    res.status(200).json(
      successResponse({
        messages,
        count: messages.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur searchMessages:', error);
    next(error);
  }
};

/**
 * Obtenir les statistiques d'un canal
 * GET /api/channels/:channelId/stats
 */
exports.getChannelStats = async (req, res, next) => {
  try {
    const { channelId } = req.params;
    const userId = req.user.id;
    
    // Vérifier si l'utilisateur est membre du canal
    const isMember = await Channel.isMember(channelId, userId);
    if (!isMember) {
      return res.status(403).json(
        errorResponse('Accès refusé')
      );
    }
    
    const stats = await Message.getChannelStats(channelId);
    
    res.status(200).json(
      successResponse(stats)
    );
    
  } catch (error) {
    logger.error('Erreur getChannelStats:', error);
    next(error);
  }
};