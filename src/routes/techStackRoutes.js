// src/routes/techStackRoutes.js
// Mounted at /api/tech-stack in src/app.js
// Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7
const { Router }          = require('express');
const techStackController = require('../controllers/techStackController');
const authMiddleware      = require('../middleware/authMiddleware');

const router = Router();

// ---------------------------------------------------------------------------
// Public read route
// ---------------------------------------------------------------------------

// GET /api/tech-stack — returns all groups with nested items
router.get('/', techStackController.listGroups);

// ---------------------------------------------------------------------------
// Group CRUD (protected)
// ---------------------------------------------------------------------------

// POST /api/tech-stack/groups — create a new group
router.post('/groups', authMiddleware, techStackController.createGroup);

// PUT /api/tech-stack/groups/:groupId — update a group
router.put('/groups/:groupId', authMiddleware, techStackController.updateGroup);

// DELETE /api/tech-stack/groups/:groupId — delete a group (cascades to items)
router.delete('/groups/:groupId', authMiddleware, techStackController.deleteGroup);

// ---------------------------------------------------------------------------
// Item CRUD (protected)
// ---------------------------------------------------------------------------

// POST /api/tech-stack/groups/:groupId/items — create an item in a group
router.post('/groups/:groupId/items', authMiddleware, techStackController.createItem);

// PUT /api/tech-stack/groups/:groupId/items/:itemId — update an item
router.put('/groups/:groupId/items/:itemId', authMiddleware, techStackController.updateItem);

// DELETE /api/tech-stack/groups/:groupId/items/:itemId — delete an item
router.delete('/groups/:groupId/items/:itemId', authMiddleware, techStackController.deleteItem);

module.exports = router;
