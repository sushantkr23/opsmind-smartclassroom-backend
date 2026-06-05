const { body, param, query } = require('express-validator');

const validateLogin = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];

const validateSignup = [
  body('name').trim().notEmpty().withMessage('Name required').isLength({ min: 2 }).withMessage('Min 2 chars'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
  body('role').isIn(['student', 'faculty', 'admin']).withMessage('Invalid role'),
  body('department').notEmpty().withMessage('Department required'),
];

const validateClassroom = [
  body('subject').notEmpty().withMessage('Subject required'),
  body('semester').isIn(['1st','2nd','3rd','4th','5th','6th','7th','8th']).withMessage('Valid semester required (1st-8th)'),
  body('section').isIn(['A','B','C','D','E','F','G','H','ALL']).withMessage('Valid section required (A-H or ALL)'),
  body('date').isISO8601().withMessage('Valid date required'),
  body('time').notEmpty().withMessage('Time required'),
];

const validateAssignment = [
  body('title').notEmpty().withMessage('Title required'),
  body('subject').notEmpty().withMessage('Subject required'),
  body('dueDate').isISO8601().withMessage('Valid due date required'),
  body('maxMarks').isNumeric().withMessage('Max marks must be a number'),
];

const validateObjectId = (field = 'id') => [
  param(field).isMongoId().withMessage('Invalid ID format'),
];

const validatePagination = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be 1-100'),
];

module.exports = { validateLogin, validateSignup, validateClassroom, validateAssignment, validateObjectId, validatePagination };
