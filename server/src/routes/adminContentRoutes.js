const express = require('express');
const { body, param } = require('express-validator');
const { query } = require('express-validator');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validateRequest');
const controller = require('../controllers/contentController');

const router = express.Router();
const { categories, goals, slugPattern } = controller.validators;
const slug = body('slug').optional().matches(slugPattern);
const branchRules = [body('name').optional().isString().trim().notEmpty().isLength({ max: 100 }), slug, body('code').optional().isString().trim().notEmpty().isLength({ max: 20 }), body('description').optional().isString().isLength({ max: 2000 }), body('status').optional().isIn(['live', 'coming_soon']), body('order').optional().isNumeric(), body('icon').optional().isString().isLength({ max: 50 })];
const courseRules = [body('title').optional().isString().trim().notEmpty().isLength({ max: 200 }), slug, body('description').optional().isString().trim().notEmpty().isLength({ max: 5000 }), body('thumbnailUrl').optional().isString().isLength({ max: 2048 }), body('branch').optional({ nullable: true }).custom((v) => v === null || typeof v === 'string'), body('category').optional().isIn(categories), body('accessType').optional().isIn(['free', 'paid']), body('price').optional().isInt({ min: 0, max: Number.MAX_SAFE_INTEGER }), body('yearFrom').optional().isInt({ min: 1, max: 4 }), body('yearTo').optional().isInt({ min: 1, max: 4 }), body('goals').optional().isArray(), body('goals.*').optional().isIn(goals), body('tags').optional().isArray(), body('tags.*').optional().matches(/^[a-z0-9-]+$/i), body('companyTags').optional().isArray(), body('companyTags.*').optional().matches(/^[a-z0-9-]+$/i), body('order').optional().isNumeric(), body('status').optional().isIn(['draft', 'published'])];
const lessonRules = [body('course').optional().isMongoId(), body('title').optional().isString().trim().notEmpty().isLength({ max: 200 }), body('videoUrl').optional().isString().isLength({ max: 2048 }), body('notes').optional().isString(), body('durationMin').optional().isInt({ min: 0 }), body('order').optional().isNumeric(), body('isPreview').optional().isBoolean()];
router.use(protect, allowRoles('admin'));

router.post('/branches', [...branchRules, body('name').exists().isString().trim().notEmpty(), body('slug').exists().matches(slugPattern), body('code').exists().isString().trim().notEmpty(), validate], controller.createBranch);
router.put('/branches/:id', [param('id').isMongoId(), ...branchRules, validate], controller.updateBranch);
router.patch('/branches/:id/status', [param('id').isMongoId(), body('status').isIn(['live', 'coming_soon']), validate], controller.setBranchStatus);

router.post('/courses', [...courseRules, body('title').exists().isString().trim().notEmpty(), body('slug').exists().matches(slugPattern), body('description').exists().isString().trim().notEmpty(), body('category').exists().isIn(categories), body('accessType').exists().isIn(['free', 'paid']), body('price').exists().isInt({ min: 0, max: Number.MAX_SAFE_INTEGER }), validate], controller.createCourse);
router.get('/courses', [query('status').optional().isIn(['draft', 'published']), query('branch').optional().isString(), query('category').optional().isIn(categories), validate], controller.listAdminCourses);
router.get('/courses/:id', [param('id').isMongoId(), validate], controller.getAdminCourse);
router.put('/courses/:id', [param('id').isMongoId(), ...courseRules, validate], controller.updateCourse);
router.delete('/courses/:id', [param('id').isMongoId(), validate], controller.deleteCourse);
router.patch('/courses/:id/publish', [param('id').isMongoId(), validate], controller.publishCourse);
router.patch('/courses/:id/unpublish', [param('id').isMongoId(), validate], controller.unpublishCourse);

router.post('/lessons', [...lessonRules, body('course').exists().isMongoId(), body('title').exists().isString().trim().notEmpty(), validate], controller.createLesson);
router.get('/lessons', [query('course').optional().isMongoId(), validate], controller.listAdminLessons);
router.put('/lessons/:id', [param('id').isMongoId(), ...lessonRules, validate], controller.updateLesson);
router.delete('/lessons/:id', [param('id').isMongoId(), validate], controller.deleteLesson);
module.exports = router;
