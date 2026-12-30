import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

async function seedAdmin() {
  try {
    const username = process.env.ADMIN_USERNAME;
    const email = process.env.ADMIN_EMAIL;
    const plainPassword = process.env.ADMIN_PASSWORD;

    if (!username || !email || !plainPassword) {
      throw new Error(
        'Set ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD in your environment before running seed:admin.'
      );
    }

    await connectDB();
    const role = 'admin';
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const existing = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existing) {
      existing.username = username;
      existing.email = email;
      existing.password = hashedPassword;
      existing.role = role;
      existing.isVerified = true;
      if (!existing.department) existing.department = 'PICT Administration';
      await existing.save();
      console.log('Admin user updated successfully:', existing.toSafeObject());
    } else {
      const admin = await User.create({
        username,
        email,
        password: hashedPassword,
        role,
        isVerified: true,
        department: 'PICT Administration',
      });
      console.log('Admin user created successfully:', admin.toSafeObject());
    }
    process.exit(0);
  } catch (err) {
    console.error('Failed to seed admin user:', err.message);
    process.exit(1);
  }
}

seedAdmin();
