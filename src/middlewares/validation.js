/**
 * ============================================
 * MIDDLEWARE: VALIDATION DES DONNÉES
 * ============================================
 */

const { body, param, query, validationResult } = require('express-validator');
const { errorResponse } = require('../utils/helpers');
const {
  isValidMatricule,
  isValidEmail,
  isValidChannelName,
  isValidSlug,
  isValidUFR,
  isValidNiveau,
  isValidMessageType,
  isValidUserStatus
} = require('../utils/validators');

/**
 * Gérer les erreurs de validation
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(err => ({
      field: err.path || err.param,
      message: err.msg
    }));
    
    return res.status(400).json(
      errorResponse('Erreurs de validation', formattedErrors)
    );
  }
  
  next();
};

/**
 * Validation - Vérification matricule
 */
const validateCheckMatricule = [
  param('matricule')
    .trim()
    .notEmpty().withMessage('Le matricule est requis')
    .custom(isValidMatricule).withMessage('Format de matricule invalide'),
  handleValidationErrors
];

/**
 * Validation - Inscription
 */
const validateRegister = [
  body('matricule')
    .trim()
    .notEmpty().withMessage('Le matricule est requis')
    .custom(isValidMatricule).withMessage('Format de matricule invalide'),
  
  body('email')
    .trim()
    .notEmpty().withMessage('L\'email est requis')
    .isEmail().withMessage('Format d\'email invalide')
    .normalizeEmail(),
  
  body('password')
    .trim()
    .notEmpty().withMessage('Le mot de passe est requis')
    .isLength({ min: 8 }).withMessage('Le mot de passe doit contenir au moins 8 caractères')
    .matches(/[A-Z]/).withMessage('Le mot de passe doit contenir au moins une majuscule')
    .matches(/[a-z]/).withMessage('Le mot de passe doit contenir au moins une minuscule')
    .matches(/\d/).withMessage('Le mot de passe doit contenir au moins un chiffre'),
  
  body('confirmPassword')
    .trim()
    .notEmpty().withMessage('La confirmation du mot de passe est requise')
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Les mots de passe ne correspondent pas'),
  
  handleValidationErrors
];

/**
 * Validation - Connexion
 */
const validateLogin = [
  body('identifier')
    .trim()
    .notEmpty().withMessage('L\'identifiant (email ou matricule) est requis'),
  
  body('password')
    .trim()
    .notEmpty().withMessage('Le mot de passe est requis'),
  
  handleValidationErrors
];

/**
 * Validation - Mise à jour profil
 */
const validateUpdateProfile = [
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('La bio ne peut pas dépasser 500 caractères'),
  
  body('theme')
    .optional()
    .isIn(['light', 'dark']).withMessage('Thème invalide'),
  
  body('language')
    .optional()
    .isIn(['fr', 'en']).withMessage('Langue invalide'),
  
  body('notifications_enabled')
    .optional()
    .isBoolean().withMessage('Valeur booléenne attendue'),
  
  handleValidationErrors
];

/**
 * Validation - Changement de mot de passe
 */
const validateChangePassword = [
  body('currentPassword')
    .trim()
    .notEmpty().withMessage('Le mot de passe actuel est requis'),
  
  body('newPassword')
    .trim()
    .notEmpty().withMessage('Le nouveau mot de passe est requis')
    .isLength({ min: 8 }).withMessage('Le mot de passe doit contenir au moins 8 caractères')
    .matches(/[A-Z]/).withMessage('Le mot de passe doit contenir au moins une majuscule')
    .matches(/[a-z]/).withMessage('Le mot de passe doit contenir au moins une minuscule')
    .matches(/\d/).withMessage('Le mot de passe doit contenir au moins un chiffre'),
  
  body('confirmPassword')
    .trim()
    .notEmpty().withMessage('La confirmation est requise')
    .custom((value, { req }) => value === req.body.newPassword)
    .withMessage('Les mots de passe ne correspondent pas'),
  
  handleValidationErrors
];

/**
 * Validation - Création de canal
 */
const validateCreateChannel = [
  body('name')
    .trim()
    .notEmpty().withMessage('Le nom du canal est requis')
    .isLength({ min: 3, max: 50 }).withMessage('Le nom doit contenir entre 3 et 50 caractères')
    .custom(isValidChannelName).withMessage('Format de nom invalide (lettres minuscules, chiffres et tirets uniquement)'),
  
  body('slug')
    .trim()
    .notEmpty().withMessage('Le slug est requis')
    .custom(isValidSlug).withMessage('Format de slug invalide'),
  
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('La description ne peut pas dépasser 500 caractères'),
  
  body('type')
    .trim()
    .notEmpty().withMessage('Le type est requis')
    .isIn(['public', 'private', 'direct']).withMessage('Type de canal invalide'),
  
  body('category')
    .optional()
    .trim()
    .isLength({ max: 50 }).withMessage('La catégorie ne peut pas dépasser 50 caractères'),
  
  handleValidationErrors
];

/**
 * Validation - Mise à jour de canal
 */
const validateUpdateChannel = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 3, max: 50 }).withMessage('Le nom doit contenir entre 3 et 50 caractères')
    .custom(isValidChannelName).withMessage('Format de nom invalide'),
  
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('La description ne peut pas dépasser 500 caractères'),
  
  body('allow_student_post')
    .optional()
    .isBoolean().withMessage('Valeur booléenne attendue'),
  
  body('allow_file_upload')
    .optional()
    .isBoolean().withMessage('Valeur booléenne attendue'),
  
  handleValidationErrors
];

/**
 * Validation - Envoi de message
 */
const validateSendMessage = [
  body('content')
    .trim()
    .notEmpty().withMessage('Le contenu du message est requis')
    .isLength({ max: 5000 }).withMessage('Le message ne peut pas dépasser 5000 caractères'),
  
  body('message_type')
    .optional()
    .custom(isValidMessageType).withMessage('Type de message invalide'),
  
  body('parent_message_id')
    .optional()
    .isInt({ min: 1 }).withMessage('ID de message parent invalide'),
  
  handleValidationErrors
];

/**
 * Validation - Modification de message
 */
const validateUpdateMessage = [
  body('content')
    .trim()
    .notEmpty().withMessage('Le contenu du message est requis')
    .isLength({ max: 5000 }).withMessage('Le message ne peut pas dépasser 5000 caractères'),
  
  handleValidationErrors
];

/**
 * Validation - Mise à jour du statut
 */
const validateUpdateStatus = [
  body('status')
    .trim()
    .notEmpty().withMessage('Le statut est requis')
    .custom(isValidUserStatus).withMessage('Statut invalide'),
  
  handleValidationErrors
];

/**
 * Validation - Paramètres de pagination
 */
const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('Le numéro de page doit être un entier positif')
    .toInt(),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 }).withMessage('La limite doit être entre 1 et 100')
    .toInt(),
  
  handleValidationErrors
];

/**
 * Validation - Recherche
 */
const validateSearch = [
  query('q')
    .trim()
    .notEmpty().withMessage('Le terme de recherche est requis')
    .isLength({ min: 2, max: 100 }).withMessage('La recherche doit contenir entre 2 et 100 caractères'),
  
  handleValidationErrors
];

/**
 * Validation - ID de ressource
 */
const validateResourceId = [
  param('id')
    .isInt({ min: 1 }).withMessage('ID invalide')
    .toInt(),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateCheckMatricule,
  validateRegister,
  validateLogin,
  validateUpdateProfile,
  validateChangePassword,
  validateCreateChannel,
  validateUpdateChannel,
  validateSendMessage,
  validateUpdateMessage,
  validateUpdateStatus,
  validatePagination,
  validateSearch,
  validateResourceId
};