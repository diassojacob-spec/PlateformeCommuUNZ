/**
 * ============================================
 * CONTRÔLEUR: AUTHENTIFICATION
 * ============================================
 */

const CampusFasoRegistry = require('../models/CampusFasoRegistry');
const User = require('../models/User');
const { hashPassword, comparePassword } = require('../utils/hash');
const { generateAccessToken, generateRefreshToken } = require('../utils/jwt');
const { successResponse, errorResponse } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * Vérifier si un matricule existe dans CampusFaso
 * POST /api/auth/check-matricule/:matricule
 */
exports.checkMatricule = async (req, res, next) => {
  try {
    const { matricule } = req.params;
    
    // Vérifier dans le registre CampusFaso
    const campusfasoUser = await CampusFasoRegistry.findByMatricule(matricule);
    
    if (!campusfasoUser) {
      return res.status(404).json(
        errorResponse('Matricule non trouvé dans le registre CampusFaso')
      );
    }
    
    // Vérifier si le compte est actif
    if (!campusfasoUser.is_active) {
      return res.status(403).json(
        errorResponse('Votre compte CampusFaso est désactivé')
      );
    }
    
    // Vérifier si l'utilisateur est déjà inscrit
    const existingUser = await User.findByMatricule(matricule);
    
    if (existingUser) {
      return res.status(409).json(
        errorResponse('Ce matricule est déjà enregistré. Veuillez vous connecter.')
      );
    }
    
    // Retourner les informations de base
    res.status(200).json(
      successResponse({
        matricule: campusfasoUser.matricule,
        nom: campusfasoUser.nom,
        prenom: campusfasoUser.prenom,
        email: campusfasoUser.email_institutionnel,
        type: campusfasoUser.type_utilisateur,
        UFR: campusfasoUser.UFR,
        filiere: campusfasoUser.filiere,
        niveau: campusfasoUser.niveau
      }, 'Matricule validé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur checkMatricule:', error);
    next(error);
  }
};

/**
 * Inscription d'un nouvel utilisateur
 * POST /api/auth/register
 */
exports.register = async (req, res, next) => {
  try {
    const { matricule, email, password } = req.body;
    
    // 1. Vérifier dans CampusFaso
    const campusfasoUser = await CampusFasoRegistry.findByMatricule(matricule);
    
    if (!campusfasoUser) {
      return res.status(404).json(
        errorResponse('Matricule non trouvé dans le registre')
      );
    }
    
    if (!campusfasoUser.is_active) {
      return res.status(403).json(
        errorResponse('Votre compte est désactivé')
      );
    }
    
    // 2. Vérifier que l'email correspond
    if (campusfasoUser.email_institutionnel !== email) {
      return res.status(400).json(
        errorResponse('L\'email ne correspond pas au matricule')
      );
    }
    
    // 3. Vérifier si déjà inscrit
    const existingUser = await User.exists(matricule);
    
    if (existingUser) {
      return res.status(409).json(
        errorResponse('Compte déjà existant. Connectez-vous.')
      );
    }
    
    // 4. Déterminer le rôle
    let role = 'student';
    if (campusfasoUser.type_utilisateur === 'enseignant') {
      role = 'teacher';
    } else if (campusfasoUser.type_utilisateur === 'administratif') {
      role = 'admin';
    }
    
    // 5. Créer l'utilisateur
    const newUser = await User.create({
      campusfaso_id: campusfasoUser.id,
      matricule: campusfasoUser.matricule,
      email: campusfasoUser.email_institutionnel,
      password,
      nom: campusfasoUser.nom,
      prenom: campusfasoUser.prenom,
      role,
      UFR: campusfasoUser.UFR,
      filiere: campusfasoUser.filiere,
      niveau: campusfasoUser.niveau
    });
    
    // 6. Mettre à jour la dernière connexion dans CampusFaso
    await CampusFasoRegistry.updateLastConnection(matricule);
    
    // 7. Générer les tokens
    const accessToken = generateAccessToken(newUser);
    const refreshToken = generateRefreshToken(newUser);
    
    logger.info(`✅ Nouvel utilisateur inscrit: ${email}`);
    
    res.status(201).json(
      successResponse({
        user: {
          id: newUser.id,
          matricule: newUser.matricule,
          email: newUser.email,
          nom_complet: newUser.nom_complet,
          role: newUser.role,
          UFR: newUser.UFR,
          avatar_url: newUser.avatar_url
        },
        tokens: {
          accessToken,
          refreshToken
        }
      }, 'Inscription réussie')
    );
    
  } catch (error) {
    logger.error('Erreur register:', error);
    next(error);
  }
};

/**
 * Connexion
 * POST /api/auth/login
 */
exports.login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;
    
    // 1. Trouver l'utilisateur par email OU matricule
    const user = await User.findByEmailOrMatricule(identifier);
    
    if (!user) {
      return res.status(401).json(
        errorResponse('Identifiants incorrects')
      );
    }
    
    // 2. Vérifier si le compte est actif
    if (!user.is_active) {
      return res.status(403).json(
        errorResponse('Votre compte est désactivé')
      );
    }
    
    // 3. Vérifier le mot de passe
    const isPasswordValid = await comparePassword(password, user.password_hash);
    
    if (!isPasswordValid) {
      return res.status(401).json(
        errorResponse('Identifiants incorrects')
      );
    }
    
    // 4. Mettre à jour last_seen et statut
    await User.updateStatus(user.id, 'online');
    await User.updateLastSeen(user.id);
    
    // 5. Mettre à jour CampusFaso
    await CampusFasoRegistry.updateLastConnection(user.matricule);
    
    // 6. Générer les tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    
    logger.info(`✅ Connexion réussie: ${user.email}`);
    
    res.status(200).json(
      successResponse({
        user: {
          id: user.id,
          matricule: user.matricule,
          email: user.email,
          nom_complet: user.nom_complet,
          avatar_url: user.avatar_url,
          role: user.role,
          UFR: user.UFR,
          filiere: user.filiere,
          niveau: user.niveau,
          status: 'online',
          theme: user.theme,
          notifications_enabled: user.notifications_enabled
        },
        tokens: {
          accessToken,
          refreshToken
        }
      }, 'Connexion réussie')
    );
    
  } catch (error) {
    logger.error('Erreur login:', error);
    next(error);
  }
};

/**
 * Déconnexion
 * POST /api/auth/logout
 */
exports.logout = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    // Mettre le statut à offline
    await User.updateStatus(userId, 'offline');
    
    logger.info(`👋 Déconnexion: user ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Déconnexion réussie')
    );
    
  } catch (error) {
    logger.error('Erreur logout:', error);
    next(error);
  }
};

/**
 * Rafraîchir le token
 * POST /api/auth/refresh
 */
exports.refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(400).json(
        errorResponse('Refresh token manquant')
      );
    }
    
    // Vérifier le refresh token
    const { verifyToken } = require('../utils/jwt');
    const decoded = verifyToken(refreshToken);
    
    if (decoded.type !== 'refresh') {
      return res.status(401).json(
        errorResponse('Token invalide')
      );
    }
    
    // Récupérer l'utilisateur
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.is_active) {
      return res.status(401).json(
        errorResponse('Utilisateur non trouvé ou inactif')
      );
    }
    
    // Générer un nouveau access token
    const newAccessToken = generateAccessToken(user);
    
    res.status(200).json(
      successResponse({
        accessToken: newAccessToken
      }, 'Token rafraîchi')
    );
    
  } catch (error) {
    logger.error('Erreur refreshToken:', error);
    
    if (error.message === 'Token expiré') {
      return res.status(401).json(
        errorResponse('Refresh token expiré. Veuillez vous reconnecter.')
      );
    }
    
    next(error);
  }
};

/**
 * Obtenir l'utilisateur actuel
 * GET /api/auth/me
 */
exports.getMe = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json(
        errorResponse('Utilisateur non trouvé')
      );
    }
    
    // Obtenir les statistiques
    const stats = await User.getStats(userId);
    
    res.status(200).json(
      successResponse({
        id: user.id,
        matricule: user.matricule,
        email: user.email,
        nom_complet: user.nom_complet,
        avatar_url: user.avatar_url,
        bio: user.bio,
        role: user.role,
        UFR: user.UFR,
        filiere: user.filiere,
        niveau: user.niveau,
        status: user.status,
        theme: user.theme,
        notifications_enabled: user.notifications_enabled,
        language: user.language,
        created_at: user.created_at,
        stats
      })
    );
    
  } catch (error) {
    logger.error('Erreur getMe:', error);
    next(error);
  }
};

/**
 * Changer le mot de passe
 * PUT /api/auth/change-password
 */
exports.changePassword = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;
    
    // Récupérer l'utilisateur avec le hash du mot de passe
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json(
        errorResponse('Utilisateur non trouvé')
      );
    }
    
    // Vérifier le mot de passe actuel
    const userWithPassword = await User.findByEmail(user.email);
    const isPasswordValid = await comparePassword(
      currentPassword, 
      userWithPassword.password_hash
    );
    
    if (!isPasswordValid) {
      return res.status(401).json(
        errorResponse('Mot de passe actuel incorrect')
      );
    }
    
    // Mettre à jour le mot de passe
    await User.updatePassword(userId, newPassword);
    
    logger.info(`✅ Mot de passe changé: user ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Mot de passe modifié avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur changePassword:', error);
    next(error);
  }
};