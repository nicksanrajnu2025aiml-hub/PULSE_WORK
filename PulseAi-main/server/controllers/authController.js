const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken, getCookieOptions } = require('../utils/jwt');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function setAuthCookie(res, token) {
  res.cookie('pw_token', token, getCookieOptions());
}

async function signup(req, res, next) {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return next(new AppError('Name must be at least 2 characters.', 400));
    }
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return next(new AppError('Please provide a valid email address.', 400));
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return next(new AppError('Password must be at least 8 characters.', 400));
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return next(new AppError('Passwords do not match.', 400));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return next(new AppError('An account with this email already exists.', 400));
    }

    // Never trust client-supplied role during signup; always assign 'member'
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'member',
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: {
        user: user.toSafeObject(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return next(new AppError('Please provide a valid email address.', 400));
    }
    if (!password || typeof password !== 'string') {
      return next(new AppError('Password is required.', 400));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      data: {
        user: user.toSafeObject(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res) {
  const cookieOpts = getCookieOptions();
  res.clearCookie('pw_token', {
    httpOnly: cookieOpts.httpOnly,
    secure: cookieOpts.secure,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeObject(),
    },
  });
}

async function updateMe(req, res, next) {
  try {
    if (req.body.role !== undefined) {
      return next(new AppError('Role cannot be modified through profile settings.', 403));
    }

    const { name } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      return next(new AppError('Name must be between 2 and 80 characters.', 400));
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    user.name = name.trim();
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        user: user.toSafeObject(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || typeof currentPassword !== 'string') {
      return next(new AppError('Current password is required.', 400));
    }
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      return next(new AppError('New password must be at least 8 characters.', 400));
    }
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return next(new AppError('New passwords do not match.', 400));
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return next(new AppError('Current password is incorrect.', 401));
    }

    user.password = newPassword;
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  signup,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
};
