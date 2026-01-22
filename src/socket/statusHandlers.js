/**
 * ============================================
 * GESTIONNAIRES SOCKET.IO - STATUT
 * ============================================
 */

const User = require('../models/User');
const logger = require('../utils/logger');

/**
 * Gérer: Utilisateur en ligne
 */
async function handleUserOnline(io, socket) {
  try {
    const userId = socket.userId;
    
    // Mettre à jour le statut dans la base de données
    await User.updateStatus(userId, 'online');
    await User.updateLastSeen(userId);
    
    // Émettre le changement de statut à tous les clients
    io.emit('user:status', {
      userId,
      status: 'online',
      timestamp: new Date()
    });
    
    logger.info(`🟢 User ${userId} est en ligne`);
    
  } catch (error) {
    logger.error('Erreur handleUserOnline:', error);
  }
}

/**
 * Gérer: Utilisateur hors ligne
 */
async function handleUserOffline(io, socket) {
  try {
    const userId = socket.userId;
    
    // Vérifier s'il reste d'autres connexions actives pour cet utilisateur
    const sockets = await io.in(`user:${userId}`).fetchSockets();
    
    // S'il ne reste plus de socket pour cet utilisateur
    if (sockets.length <= 1) {
      // Mettre à jour le statut dans la base de données
      await User.updateStatus(userId, 'offline');
      await User.updateLastSeen(userId);
      
      // Émettre le changement de statut
      io.emit('user:status', {
        userId,
        status: 'offline',
        timestamp: new Date()
      });
      
      logger.info(`🔴 User ${userId} est hors ligne`);
    }
    
  } catch (error) {
    logger.error('Erreur handleUserOffline:', error);
  }
}

/**
 * Gérer: Changement de statut
 */
async function handleStatusChange(io, socket, data) {
  try {
    const { status } = data;
    const userId = socket.userId;
    
    // Valider le statut
    const validStatuses = ['online', 'offline', 'away', 'busy'];
    
    if (!validStatuses.includes(status)) {
      socket.emit('error', { message: 'Statut invalide' });
      return;
    }
    
    // Mettre à jour le statut
    await User.updateStatus(userId, status);
    
    // Émettre le changement de statut à tous les clients
    io.emit('user:status', {
      userId,
      status,
      timestamp: new Date()
    });
    
    // Confirmer au client
    socket.emit('status:changed', { status });
    
    logger.info(`📊 User ${userId} a changé son statut: ${status}`);
    
  } catch (error) {
    logger.error('Erreur handleStatusChange:', error);
    socket.emit('error', { message: 'Erreur lors du changement de statut' });
  }
}

/**
 * Gérer: Demande de liste des utilisateurs en ligne
 */
async function handleGetOnlineUsers(io, socket) {
  try {
    const onlineUsers = await User.getOnlineUsers();
    
    socket.emit('users:online', {
      users: onlineUsers,
      count: onlineUsers.length
    });
    
    logger.debug(`📋 Liste des utilisateurs en ligne envoyée à user ${socket.userId}`);
    
  } catch (error) {
    logger.error('Erreur handleGetOnlineUsers:', error);
  }
}

/**
 * Gérer: Heartbeat (pour maintenir la connexion)
 */
async function handleHeartbeat(io, socket) {
  try {
    const userId = socket.userId;
    
    // Mettre à jour last_seen
    await User.updateLastSeen(userId);
    
    // Répondre au client
    socket.emit('heartbeat:ack', {
      timestamp: new Date()
    });
    
    logger.debug(`💓 Heartbeat de user ${userId}`);
    
  } catch (error) {
    logger.error('Erreur handleHeartbeat:', error);
  }
}

/**
 * Notifier un utilisateur spécifique
 */
function notifyUser(io, userId, eventName, data) {
  try {
    io.to(`user:${userId}`).emit(eventName, data);
    logger.debug(`📣 Notification envoyée à user ${userId}: ${eventName}`);
  } catch (error) {
    logger.error('Erreur notifyUser:', error);
  }
}

/**
 * Diffuser à tous les utilisateurs
 */
function broadcast(io, eventName, data) {
  try {
    io.emit(eventName, data);
    logger.debug(`📢 Broadcast: ${eventName}`);
  } catch (error) {
    logger.error('Erreur broadcast:', error);
  }
}

module.exports = {
  handleUserOnline,
  handleUserOffline,
  handleStatusChange,
  handleGetOnlineUsers,
  handleHeartbeat,
  notifyUser,
  broadcast
};