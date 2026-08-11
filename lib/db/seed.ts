import { User } from './models/user';
import { Subscription } from './models/subscription';
import { DEMO_USER } from '@/lib/auth/demo-user';
import { connectDB } from './mongoose';
import { logger } from '@/lib/utils/logger';

/**
 * Seed the database with a demo user and FREE subscription
 * Called during development initialization
 */
export async function seedDemoUser() {
  await connectDB();
  try {
    // Check if demo user already exists
    const existingUser = await User.findOne({ email: DEMO_USER.email });

    if (existingUser) {
      logger.info('Demo user already exists in database', 'DB Seed');

      // Ensure subscription exists
      const existingSub = await Subscription.findOne({ userId: existingUser._id.toString() } as any);
      if (!existingSub) {
        logger.info('Creating default FREE subscription for existing demo user', 'DB Seed');
        await new Subscription({
          userId: existingUser._id.toString() as any,
          planId: 'FREE',
          status: 'ACTIVE',
          startedAt: new Date(),
        }).save();
      }
      return existingUser;
    }

    logger.info('Seeding database with demo user...', 'DB Seed');

    // Create User
    const user = new User({
      email: DEMO_USER.email,
      name: DEMO_USER.name,
      avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=bookvox',
    });
    await user.save();

    // Create Subscription
    const subscription = new Subscription({
      userId: user._id.toString() as any,
      planId: 'FREE',
      status: 'ACTIVE',
      startedAt: new Date(),
    });
    await subscription.save();

    logger.info('Database seeded successfully!', 'DB Seed');
    return user;
  } catch (error) {
    logger.error('Failed to seed database', error, 'DB Seed');
    throw error;
  }
}
