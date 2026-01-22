/**
 * ============================================
 * CONFIGURATION SOCKET.IO
 * ============================================
 */

const { Server } = require('socket.io');
const { verifyToken } = require('../utils/jwt');
const logger = require('../utils/logger');
const chatHandlers = require('./chatHandlers');
const statusHandlers = require('./statusHandlers');

let io;

/**
 * Initialiser Socket.io
 */
function initializeSocket(server) {
  io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST']
    },
    pingTimeout: parseInt(process.env.SOCKET_PING_TIMEOUT) || 60000,
    pingInterval: parseInt(process.env.SOCKET_PING_INTERVAL) || 25000,
    transports: ['websocket', 'polling']
  });

  // Middleware d'authentification Socket.io
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Token manquant'));
      }

      // Vérifier le token
      const decoded = verifyToken(token);
      
      // Attacher les infos utilisateur au socket
      socket.userId = decoded.userId;
      socket.userEmail = decoded.email;
      socket.userRole = decoded.role;
      socket.userMatricule = decoded.matricule;
      
      logger.debug(`Socket authentifié: user ${decoded.userId}`);
      next();
      
    } catch (error) {
      logger.error('Erreur auth Socket.io:', error.message);
      next(new Error('Authentification échouée'));
    }
  });

  // Événements de connexion
  io.on('connection', (socket) => {
    logger.info(`🔌 Nouvelle connexion Socket.io: user ${socket.userId} (${socket.id})`);
    
    // Joindre une room personnelle (pour les notifications)
    socket.join(`user:${socket.userId}`);
    
    // Événement: Utilisateur connecté
    socket.on('user:online', () => {
      statusHandlers.handleUserOnline(io, socket);
    });
    
    // Événement: Rejoindre un canal
    socket.on('channel:join', (data) => {
      chatHandlers.handleJoinChannel(io, socket, data);
    });
    
    // Événement: Quitter un canal
    socket.on('channel:leave', (data) => {
      chatHandlers.handleLeaveChannel(io, socket, data);
    });
    
    // Événement: Envoyer un message
    socket.on('message:send', (data) => {
      chatHandlers.handleSendMessage(io, socket, data);
    });
    
    // Événement: Modifier un message
    socket.on('message:edit', (data) => {
      chatHandlers.handleEditMessage(io, socket, data);
    });
    
    // Événement: Supprimer un message
    socket.on('message:delete', (data) => {
      chatHandlers.handleDeleteMessage(io, socket, data);
    });
    
    // Événement: Utilisateur en train d'écrire
    socket.on('typing:start', (data) => {
      chatHandlers.handleTypingStart(io, socket, data);
    });
    
    // Événement: Utilisateur a arrêté d'écrire
    socket.on('typing:stop', (data) => {
      chatHandlers.handleTypingStop(io, socket, data);
    });
    
    // Événement: Marquer les messages comme lus
    socket.on('messages:read', (data) => {
      chatHandlers.handleMarkAsRead(io, socket, data);
    });
    
    // Événement: Changement de statut
    socket.on('status:change', (data) => {
      statusHandlers.handleStatusChange(io, socket, data);
    });
    
    // Événement: Déconnexion
    socket.on('disconnect', () => {
      logger.info(`🔌 Déconnexion Socket.io: user ${socket.userId} (${socket.id})`);
      statusHandlers.handleUserOffline(io, socket);
    });
    
    // Événement: Erreur
    socket.on('error', (error) => {
      logger.error('Erreur Socket.io:', error);
    });
  });

  logger.info('✅ Socket.io initialisé');
  return io;
}

/**
 * Obtenir l'instance Socket.io
 */
function getIO() {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
}

/**
 * Émettre une notification à un utilisateur
 */
function emitNotification(userId, notification) {
  if (io) {
    io.to(`user:${userId}`).emit('notification', notification);
    logger.debug(`📬 Notification envoyée à user ${userId}`);
  }
}

/**
 * Émettre un message dans un canal
 */
function emitMessage(channelId, message) {
  if (io) {
    io.to(`channel:${channelId}`).emit('message:new', message);
    logger.debug(`💬 Message émis dans canal ${channelId}`);
  }
}

/**
 * Émettre un changement de statut
 */
function emitStatusChange(userId, status) {
  if (io) {
    io.emit('user:status', { userId, status });
    logger.debug(`👤 Statut émis: user ${userId} → ${status}`);
  }
}

/**
 * Obtenir les utilisateurs connectés
 */
async function getOnlineUsers() {
  if (!io) return [];
  
  const sockets = await io.fetchSockets();
  const userIds = new Set();
  
  sockets.forEach(socket => {
    if (socket.userId) {
      userIds.add(socket.userId);
    }
  });
  
  return Array.from(userIds);
}

/**
 * Vérifier si un utilisateur est connecté
 */
async function isUserOnline(userId) {
  const onlineUsers = await getOnlineUsers();
  return onlineUsers.includes(userId);
}

module.exports = {
  initializeSocket,
  getIO,
  emitNotification,
  emitMessage,
  emitStatusChange,
  getOnlineUsers,
  isUserOnline
};