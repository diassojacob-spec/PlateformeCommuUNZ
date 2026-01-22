/**
 * ============================================
 * GESTIONNAIRES SOCKET.IO - WEBRTC
 * Pour les appels audio/vidéo peer-to-peer
 * ============================================
 */

const logger = require('../utils/logger');

// Stockage des calls actifs
const activeCalls = new Map();

/**
 * Gérer: Initier un appel
 */
function handleCallInit(io, socket, data) {
  try {
    const { calleeId, callType, offer } = data; // callType: 'audio' ou 'video'
    const callerId = socket.userId;
    
    // Créer un ID unique pour l'appel
    const callId = `${callerId}-${calleeId}-${Date.now()}`;
    
    // Stocker les infos de l'appel
    activeCalls.set(callId, {
      callId,
      callerId,
      calleeId,
      callType,
      status: 'ringing',
      startedAt: new Date()
    });
    
    // Émettre l'appel entrant au destinataire
    io.to(`user:${calleeId}`).emit('call:incoming', {
      callId,
      callerId,
      callerName: socket.userMatricule, // TODO: Récupérer le nom complet
      callType,
      offer
    });
    
    logger.info(`📞 Appel ${callType} initié: ${callerId} → ${calleeId} (ID: ${callId})`);
    
    // Confirmer à l'appelant
    socket.emit('call:initiated', { callId });
    
  } catch (error) {
    logger.error('Erreur handleCallInit:', error);
    socket.emit('call:error', { message: 'Erreur lors de l\'initiation de l\'appel' });
  }
}

/**
 * Gérer: Accepter un appel
 */
function handleCallAccept(io, socket, data) {
  try {
    const { callId, answer } = data;
    const call = activeCalls.get(callId);
    
    if (!call) {
      socket.emit('call:error', { message: 'Appel non trouvé' });
      return;
    }
    
    // Mettre à jour le statut
    call.status = 'connected';
    call.acceptedAt = new Date();
    activeCalls.set(callId, call);
    
    // Envoyer la réponse WebRTC à l'appelant
    io.to(`user:${call.callerId}`).emit('call:accepted', {
      callId,
      answer
    });
    
    logger.info(`✅ Appel accepté: ${callId}`);
    
  } catch (error) {
    logger.error('Erreur handleCallAccept:', error);
    socket.emit('call:error', { message: 'Erreur lors de l\'acceptation' });
  }
}

/**
 * Gérer: Refuser un appel
 */
function handleCallReject(io, socket, data) {
  try {
    const { callId, reason } = data;
    const call = activeCalls.get(callId);
    
    if (!call) {
      return;
    }
    
    // Notifier l'appelant
    io.to(`user:${call.callerId}`).emit('call:rejected', {
      callId,
      reason: reason || 'declined'
    });
    
    // Supprimer l'appel
    activeCalls.delete(callId);
    
    logger.info(`❌ Appel refusé: ${callId} - Raison: ${reason}`);
    
  } catch (error) {
    logger.error('Erreur handleCallReject:', error);
  }
}

/**
 * Gérer: Terminer un appel
 */
function handleCallEnd(io, socket, data) {
  try {
    const { callId } = data;
    const call = activeCalls.get(callId);
    
    if (!call) {
      return;
    }
    
    // Calculer la durée
    const duration = call.acceptedAt 
      ? Math.floor((Date.now() - call.acceptedAt.getTime()) / 1000)
      : 0;
    
    // Notifier l'autre partie
    const otherUserId = call.callerId === socket.userId ? call.calleeId : call.callerId;
    
    io.to(`user:${otherUserId}`).emit('call:ended', {
      callId,
      duration,
      endedBy: socket.userId
    });
    
    // Confirmer à celui qui a raccroché
    socket.emit('call:ended', {
      callId,
      duration
    });
    
    // Supprimer l'appel
    activeCalls.delete(callId);
    
    logger.info(`📴 Appel terminé: ${callId} - Durée: ${duration}s`);
    
  } catch (error) {
    logger.error('Erreur handleCallEnd:', error);
  }
}

/**
 * Gérer: Échange de candidats ICE
 */
function handleIceCandidate(io, socket, data) {
  try {
    const { callId, candidate } = data;
    const call = activeCalls.get(callId);
    
    if (!call) {
      return;
    }
    
    // Envoyer le candidat à l'autre partie
    const otherUserId = call.callerId === socket.userId ? call.calleeId : call.callerId;
    
    io.to(`user:${otherUserId}`).emit('webrtc:ice-candidate', {
      callId,
      candidate
    });
    
    logger.debug(`🧊 ICE candidate échangé pour call ${callId}`);
    
  } catch (error) {
    logger.error('Erreur handleIceCandidate:', error);
  }
}

/**
 * Gérer: Toggle vidéo
 */
function handleToggleVideo(io, socket, data) {
  try {
    const { callId, enabled } = data;
    const call = activeCalls.get(callId);
    
    if (!call) {
      return;
    }
    
    // Notifier l'autre partie
    const otherUserId = call.callerId === socket.userId ? call.calleeId : call.callerId;
    
    io.to(`user:${otherUserId}`).emit('call:video-toggled', {
      callId,
      userId: socket.userId,
      enabled
    });
    
    logger.debug(`📹 Vidéo ${enabled ? 'activée' : 'désactivée'} pour call ${callId}`);
    
  } catch (error) {
    logger.error('Erreur handleToggleVideo:', error);
  }
}

/**
 * Gérer: Toggle audio
 */
function handleToggleAudio(io, socket, data) {
  try {
    const { callId, enabled } = data;
    const call = activeCalls.get(callId);
    
    if (!call) {
      return;
    }
    
    // Notifier l'autre partie
    const otherUserId = call.callerId === socket.userId ? call.calleeId : call.callerId;
    
    io.to(`user:${otherUserId}`).emit('call:audio-toggled', {
      callId,
      userId: socket.userId,
      enabled
    });
    
    logger.debug(`🎤 Audio ${enabled ? 'activé' : 'désactivé'} pour call ${callId}`);
    
  } catch (error) {
    logger.error('Erreur handleToggleAudio:', error);
  }
}

/**
 * Gérer: Partage d'écran
 */
function handleScreenShare(io, socket, data) {
  try {
    const { callId, enabled } = data;
    const call = activeCalls.get(callId);
    
    if (!call) {
      return;
    }
    
    // Notifier l'autre partie
    const otherUserId = call.callerId === socket.userId ? call.calleeId : call.callerId;
    
    io.to(`user:${otherUserId}`).emit('call:screen-share', {
      callId,
      userId: socket.userId,
      enabled
    });
    
    logger.info(`🖥️ Partage d'écran ${enabled ? 'démarré' : 'arrêté'} pour call ${callId}`);
    
  } catch (error) {
    logger.error('Erreur handleScreenShare:', error);
  }
}

/**
 * Nettoyer les appels d'un utilisateur déconnecté
 */
function cleanupUserCalls(io, userId) {
  try {
    let cleaned = 0;
    
    for (const [callId, call] of activeCalls.entries()) {
      if (call.callerId === userId || call.calleeId === userId) {
        // Notifier l'autre partie
        const otherUserId = call.callerId === userId ? call.calleeId : call.callerId;
        
        io.to(`user:${otherUserId}`).emit('call:ended', {
          callId,
          reason: 'disconnected',
          endedBy: userId
        });
        
        // Supprimer l'appel
        activeCalls.delete(callId);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      logger.info(`🧹 ${cleaned} appel(s) nettoyé(s) pour user ${userId}`);
    }
    
  } catch (error) {
    logger.error('Erreur cleanupUserCalls:', error);
  }
}

/**
 * Obtenir les statistiques des appels
 */
function getCallStats() {
  return {
    totalActiveCalls: activeCalls.size,
    calls: Array.from(activeCalls.values())
  };
}

module.exports = {
  handleCallInit,
  handleCallAccept,
  handleCallReject,
  handleCallEnd,
  handleIceCandidate,
  handleToggleVideo,
  handleToggleAudio,
  handleScreenShare,
  cleanupUserCalls,
  getCallStats
};