/**
 * ============================================
 * GESTIONNAIRES SOCKET.IO - CHAT
 * ============================================
 */

const Message = require('../models/Message');
const Channel = require('../models/Channel');
const ChannelMember = require('../models/ChannelMember');
const Notification = require('../models/Notification');
const logger = require('../utils/logger');
const { extractMentions } = require('../utils/helpers');

/**
 * Gérer: Rejoindre un canal
 */
async function handleJoinChannel(io, socket, data) {
  try {
    const { channelId } = data;
    const userId = socket.userId;
    
    // Vérifier si l'utilisateur est membre
    const isMember = await Channel.isMember(channelId, userId);
    
    if (!isMember) {
      socket.emit('error', { message: 'Accès refusé à ce canal' });
      return;
    }
    
    // Joindre la room du canal
    socket.join(`channel:${channelId}`);
    
    logger.debug(`User ${userId} a rejoint la room channel:${channelId}`);
    
    // Notifier les autres membres
    socket.to(`channel:${channelId}`).emit('user:joined', {
      userId,
      channelId,
      timestamp: new Date()
    });
    
    socket.emit('channel:joined', { channelId });
    
  } catch (error) {
    logger.error('Erreur handleJoinChannel:', error);
    socket.emit('error', { message: 'Erreur lors de la connexion au canal' });
  }
}

/**
 * Gérer: Quitter un canal
 */
async function handleLeaveChannel(io, socket, data) {
  try {
    const { channelId } = data;
    const userId = socket.userId;
    
    // Quitter la room
    socket.leave(`channel:${channelId}`);
    
    logger.debug(`User ${userId} a quitté la room channel:${channelId}`);
    
    // Notifier les autres membres
    socket.to(`channel:${channelId}`).emit('user:left', {
      userId,
      channelId,
      timestamp: new Date()
    });
    
    socket.emit('channel:left', { channelId });
    
  } catch (error) {
    logger.error('Erreur handleLeaveChannel:', error);
  }
}

/**
 * Gérer: Envoyer un message
 */
async function handleSendMessage(io, socket, data) {
  try {
    const { channelId, content, message_type, parent_message_id } = data;
    const userId = socket.userId;
    
    // Vérifier si l'utilisateur est membre
    const isMember = await Channel.isMember(channelId, userId);
    
    if (!isMember) {
      socket.emit('error', { message: 'Accès refusé' });
      return;
    }
    
    // Vérifier les permissions
    const channel = await Channel.findById(channelId);
    if (!channel.allow_student_post && socket.userRole === 'student') {
      socket.emit('error', { message: 'Vous n\'avez pas la permission de poster' });
      return;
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
    
    // Récupérer le message complet avec infos utilisateur
    const fullMessage = await Message.findById(message.id);
    
    // Émettre le message à tous les membres du canal
    io.to(`channel:${channelId}`).emit('message:new', fullMessage);
    
    // Incrémenter les compteurs de non-lus pour les autres membres
    const members = await ChannelMember.findByChannel(channelId);
    
    for (const member of members) {
      if (member.user_id !== userId) {
        await ChannelMember.updateUnreadCount(channelId, member.user_id, true);
        
        // Émettre mise à jour du compteur
        io.to(`user:${member.user_id}`).emit('unread:update', {
          channelId,
          increment: true
        });
      }
    }
    
    // Créer des notifications pour les mentions
    if (mentions.length > 0) {
      // TODO: Convertir usernames en IDs et créer notifications
    }
    
    logger.info(`💬 Message envoyé: ID ${message.id} dans canal ${channelId} par user ${userId}`);
    
  } catch (error) {
    logger.error('Erreur handleSendMessage:', error);
    socket.emit('error', { message: 'Erreur lors de l\'envoi du message' });
  }
}

/**
 * Gérer: Modifier un message
 */
async function handleEditMessage(io, socket, data) {
  try {
    const { messageId, content } = data;
    const userId = socket.userId;
    
    // Vérifier que le message appartient à l'utilisateur
    const message = await Message.findById(messageId);
    
    if (!message) {
      socket.emit('error', { message: 'Message non trouvé' });
      return;
    }
    
    if (message.sender_id !== userId) {
      socket.emit('error', { message: 'Vous ne pouvez modifier que vos propres messages' });
      return;
    }
    
    // Mettre à jour le message
    const updatedMessage = await Message.update(messageId, userId, content);
    
    if (updatedMessage) {
      // Émettre la mise à jour à tous les membres du canal
      io.to(`channel:${message.channel_id}`).emit('message:edited', updatedMessage);
      
      logger.info(`✏️ Message modifié: ID ${messageId}`);
    }
    
  } catch (error) {
    logger.error('Erreur handleEditMessage:', error);
    socket.emit('error', { message: 'Erreur lors de la modification' });
  }
}

/**
 * Gérer: Supprimer un message
 */
async function handleDeleteMessage(io, socket, data) {
  try {
    const { messageId } = data;
    const userId = socket.userId;
    
    // Vérifier que le message appartient à l'utilisateur
    const message = await Message.findById(messageId);
    
    if (!message) {
      socket.emit('error', { message: 'Message non trouvé' });
      return;
    }
    
    if (message.sender_id !== userId && socket.userRole !== 'admin') {
      socket.emit('error', { message: 'Permission refusée' });
      return;
    }
    
    // Supprimer le message
    const deleted = await Message.delete(messageId, userId);
    
    if (deleted) {
      // Émettre la suppression à tous les membres du canal
      io.to(`channel:${message.channel_id}`).emit('message:deleted', {
        messageId,
        channelId: message.channel_id
      });
      
      logger.info(`🗑️ Message supprimé: ID ${messageId}`);
    }
    
  } catch (error) {
    logger.error('Erreur handleDeleteMessage:', error);
    socket.emit('error', { message: 'Erreur lors de la suppression' });
  }
}

/**
 * Gérer: Utilisateur en train d'écrire
 */
function handleTypingStart(io, socket, data) {
  try {
    const { channelId } = data;
    const userId = socket.userId;
    
    // Émettre aux autres membres du canal
    socket.to(`channel:${channelId}`).emit('typing:start', {
      userId,
      channelId,
      timestamp: new Date()
    });
    
    logger.debug(`⌨️ User ${userId} écrit dans canal ${channelId}`);
    
  } catch (error) {
    logger.error('Erreur handleTypingStart:', error);
  }
}

/**
 * Gérer: Utilisateur a arrêté d'écrire
 */
function handleTypingStop(io, socket, data) {
  try {
    const { channelId } = data;
    const userId = socket.userId;
    
    // Émettre aux autres membres du canal
    socket.to(`channel:${channelId}`).emit('typing:stop', {
      userId,
      channelId,
      timestamp: new Date()
    });
    
    logger.debug(`⌨️ User ${userId} a arrêté d'écrire dans canal ${channelId}`);
    
  } catch (error) {
    logger.error('Erreur handleTypingStop:', error);
  }
}

/**
 * Gérer: Marquer les messages comme lus
 */
async function handleMarkAsRead(io, socket, data) {
  try {
    const { channelId, lastMessageId } = data;
    const userId = socket.userId;
    
    // Mettre à jour le dernier message lu
    await ChannelMember.updateLastRead(channelId, userId, lastMessageId);
    
    // Réinitialiser le compteur de non-lus
    await ChannelMember.resetUnreadCount(channelId, userId);
    
    // Émettre confirmation
    socket.emit('messages:read', {
      channelId,
      lastMessageId
    });
    
    logger.debug(`📖 Messages marqués comme lus: canal ${channelId} par user ${userId}`);
    
  } catch (error) {
    logger.error('Erreur handleMarkAsRead:', error);
  }
}

module.exports = {
  handleJoinChannel,
  handleLeaveChannel,
  handleSendMessage,
  handleEditMessage,
  handleDeleteMessage,
  handleTypingStart,
  handleTypingStop,
  handleMarkAsRead
};