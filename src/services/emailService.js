/**
 * ============================================
 * SERVICE: EMAIL (NODEMAILER)
 * ============================================
 */

const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

// Créer le transporteur email
let transporter = null;

/**
 * Initialiser le transporteur
 */
function createTransporter() {
  try {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true', // true pour port 465
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD
      }
    });
    
    logger.info('✅ Transporteur email initialisé');
    return transporter;
    
  } catch (error) {
    logger.error('❌ Erreur initialisation transporteur email:', error);
    return null;
  }
}

/**
 * Obtenir le transporteur (lazy loading)
 */
function getTransporter() {
  if (!transporter) {
    transporter = createTransporter();
  }
  return transporter;
}

/**
 * Vérifier la connexion SMTP
 */
async function verifyConnection() {
  try {
    const transport = getTransporter();
    
    if (!transport) {
      return false;
    }
    
    await transport.verify();
    logger.info('✅ Connexion SMTP vérifiée');
    return true;
    
  } catch (error) {
    logger.warn('⚠️ Impossible de vérifier la connexion SMTP:', error.message);
    return false;
  }
}

/**
 * Envoyer un email
 */
async function sendEmail(to, subject, html, text = null) {
  try {
    const transport = getTransporter();
    
    if (!transport) {
      logger.warn('⚠️ Service email non configuré');
      return false;
    }
    
    const mailOptions = {
      from: `${process.env.APP_NAME || 'UNZ Communication'} <${process.env.EMAIL_FROM || process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text: text || subject
    };
    
    const info = await transport.sendMail(mailOptions);
    
    logger.info(`📧 Email envoyé à ${to} - ID: ${info.messageId}`);
    return true;
    
  } catch (error) {
    logger.error('❌ Erreur envoi email:', error);
    return false;
  }
}

/**
 * Email de bienvenue (inscription)
 */
async function sendWelcomeEmail(user) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #3B82F6; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .button { display: inline-block; padding: 10px 20px; background: #3B82F6; color: white; text-decoration: none; border-radius: 5px; margin-top: 15px; }
        .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎉 Bienvenue sur UNZ Communication !</h1>
        </div>
        <div class="content">
          <h2>Bonjour ${user.prenom} ${user.nom},</h2>
          <p>Nous sommes ravis de vous accueillir sur la plateforme de communication de l'Université Norbert ZONGO.</p>
          <p><strong>Votre compte a été créé avec succès !</strong></p>
          <p>Détails de votre compte :</p>
          <ul>
            <li><strong>Matricule :</strong> ${user.matricule}</li>
            <li><strong>Email :</strong> ${user.email}</li>
            <li><strong>UFR :</strong> ${user.UFR || 'N/A'}</li>
            <li><strong>Rôle :</strong> ${user.role === 'student' ? 'Étudiant' : user.role === 'teacher' ? 'Enseignant' : 'Administrateur'}</li>
          </ul>
          <p>Vous pouvez maintenant vous connecter et commencer à communiquer avec vos camarades et enseignants.</p>
          <a href="${process.env.APP_URL || 'http://localhost:3000'}" class="button">Se connecter</a>
        </div>
        <div class="footer">
          <p>© 2026 Université Norbert ZONGO - Tous droits réservés</p>
          <p>Cet email a été envoyé automatiquement, merci de ne pas y répondre.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  return await sendEmail(
    user.email,
    'Bienvenue sur UNZ Communication',
    html
  );
}

/**
 * Email de réinitialisation de mot de passe
 */
async function sendPasswordResetEmail(user, resetToken) {
  const resetUrl = `${process.env.APP_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #EF4444; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .button { display: inline-block; padding: 10px 20px; background: #EF4444; color: white; text-decoration: none; border-radius: 5px; margin-top: 15px; }
        .warning { background: #FEF3C7; border-left: 4px solid #F59E0B; padding: 15px; margin: 15px 0; }
        .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🔒 Réinitialisation de mot de passe</h1>
        </div>
        <div class="content">
          <h2>Bonjour ${user.prenom},</h2>
          <p>Vous avez demandé à réinitialiser votre mot de passe.</p>
          <p>Cliquez sur le bouton ci-dessous pour créer un nouveau mot de passe :</p>
          <a href="${resetUrl}" class="button">Réinitialiser mon mot de passe</a>
          <div class="warning">
            <strong>⚠️ Important :</strong>
            <ul>
              <li>Ce lien est valable pendant <strong>1 heure</strong></li>
              <li>Si vous n'avez pas demandé cette réinitialisation, ignorez cet email</li>
              <li>Ne partagez jamais ce lien avec personne</li>
            </ul>
          </div>
          <p>Si le bouton ne fonctionne pas, copiez et collez ce lien dans votre navigateur :</p>
          <p style="word-break: break-all; color: #3B82F6;">${resetUrl}</p>
        </div>
        <div class="footer">
          <p>© 2026 Université Norbert ZONGO</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  return await sendEmail(
    user.email,
    'Réinitialisation de votre mot de passe - UNZ Communication',
    html
  );
}

/**
 * Email de notification de nouveau message
 */
async function sendNewMessageEmail(user, sender, channelName, messagePreview) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #10B981; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .message { background: white; padding: 15px; border-left: 4px solid #10B981; margin: 15px 0; }
        .button { display: inline-block; padding: 10px 20px; background: #10B981; color: white; text-decoration: none; border-radius: 5px; margin-top: 15px; }
        .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>💬 Nouveau message</h1>
        </div>
        <div class="content">
          <h2>Bonjour ${user.prenom},</h2>
          <p><strong>${sender.nom_complet}</strong> vous a envoyé un message dans <strong>#${channelName}</strong></p>
          <div class="message">
            <p><em>${messagePreview}</em></p>
          </div>
          <a href="${process.env.APP_URL || 'http://localhost:3000'}/chat" class="button">Voir le message</a>
        </div>
        <div class="footer">
          <p>© 2026 Université Norbert ZONGO</p>
          <p>Vous pouvez désactiver ces notifications dans vos paramètres.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  return await sendEmail(
    user.email,
    `Nouveau message de ${sender.nom_complet}`,
    html
  );
}

/**
 * Email de notification système
 */
async function sendSystemEmail(to, subject, message) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #6366F1; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>📢 Notification UNZ</h1>
        </div>
        <div class="content">
          <h2>${subject}</h2>
          <p>${message}</p>
        </div>
        <div class="footer">
          <p>© 2026 Université Norbert ZONGO</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  return await sendEmail(to, subject, html);
}

module.exports = {
  createTransporter,
  verifyConnection,
  sendEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendNewMessageEmail,
  sendSystemEmail
};