const express = require('express');
const { getUsers, getUserById } = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/users', getUsers);
router.get('/users/:id', getUserById);

module.exports = router;
