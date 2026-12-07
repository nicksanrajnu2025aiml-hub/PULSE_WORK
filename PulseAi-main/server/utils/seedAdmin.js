const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

async function seedAdmin() {
  const name = (process.env.ADMIN_NAME || 'PulseWorks Admin').trim();
  const email = (process.env.ADMIN_EMAIL || 'admin@pulseworks.ai').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'AdminPass!2026';

  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
  }

  await connectDB();

  let user = await User.findOne({ email });
  if (user) {
    if (user.role !== 'admin') {
      user.role = 'admin';
      await user.save();
      console.log(`Promoted existing user ${email} to admin.`);
    } else {
      console.log(`Admin user ${email} already exists.`);
    }
  } else {
    user = await User.create({
      name,
      email,
      password,
      role: 'admin',
    });
    console.log(`Created admin user ${email} (id: ${user._id}).`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error('Admin seed failed:', err.message);
  process.exit(1);
});
