const express = require('express');
const {
  signup,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.patch('/me', authenticate, updateMe);
router.patch('/password', authenticate, changePassword);

module.exports = router;
