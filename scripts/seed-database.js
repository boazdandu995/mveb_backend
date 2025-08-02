const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_DATABASE || 'mveb_db',
});

const categories = [
  'Music',
  'Technology',
  'Food & Drink',
  'Arts & Culture',
  'Sports',
  'Business',
  'Education',
  'Entertainment',
  'Health & Wellness',
  'Networking'
];

const locations = [
  'New York, NY',
  'Los Angeles, CA',
  'San Francisco, CA',
  'Chicago, IL',
  'Miami, FL',
  'Austin, TX',
  'Seattle, WA',
  'Boston, MA',
  'Denver, CO',
  'Nashville, TN'
];

const eventTitles = [
  'Summer Music Festival',
  'Tech Conference 2024',
  'Food & Wine Expo',
  'Art Gallery Opening',
  'Sports Championship',
  'Business Networking Event',
  'Educational Workshop',
  'Comedy Night',
  'Yoga Retreat',
  'Startup Pitch Competition',
  'Jazz Concert',
  'AI & Machine Learning Summit',
  'Craft Beer Festival',
  'Photography Exhibition',
  'Basketball Tournament',
  'Entrepreneur Meetup',
  'Coding Bootcamp',
  'Stand-up Comedy Show',
  'Meditation Workshop',
  'Innovation Summit'
];

const eventDescriptions = [
  'Join us for an unforgettable evening of live music featuring top artists from around the world.',
  'Discover the latest trends in technology and network with industry leaders.',
  'Experience the finest cuisines and wines from renowned chefs and wineries.',
  'Explore contemporary art from emerging and established artists.',
  'Witness thrilling sports action with top athletes competing for glory.',
  'Connect with business professionals and expand your network.',
  'Learn new skills and gain valuable knowledge from experts.',
  'Laugh the night away with hilarious comedians.',
  'Rejuvenate your mind and body with guided wellness sessions.',
  'Watch innovative startups pitch their ideas to investors.',
  'Enjoy smooth jazz melodies in an intimate setting.',
  'Explore the future of artificial intelligence and machine learning.',
  'Taste unique craft beers from local and international breweries.',
  'Admire stunning photography from talented artists.',
  'Cheer for your favorite teams in an exciting tournament.',
  'Meet fellow entrepreneurs and share business insights.',
  'Master programming skills with hands-on coding sessions.',
  'Experience side-splitting humor from talented comedians.',
  'Find inner peace through guided meditation practices.',
  'Discover cutting-edge innovations that will shape the future.'
];

async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

async function createAdmin() {
  const hashedPassword = await hashPassword('password');
  
  const adminQuery = `
    INSERT INTO users (name, email, password, role, "isEmailVerified", "createdAt", "updatedAt")
    VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
    ON CONFLICT (email) DO UPDATE SET
      name = EXCLUDED.name,
      password = EXCLUDED.password,
      role = EXCLUDED.role,
      "isEmailVerified" = EXCLUDED."isEmailVerified",
      "updatedAt" = NOW()
    RETURNING id;
  `;
  
  const adminResult = await pool.query(adminQuery, [
    'Admin User',
    'admin@gmail.com',
    hashedPassword,
    'admin',
    true
  ]);
  
  console.log('✅ Admin user created/updated');
  return adminResult.rows[0].id;
}

async function createTestUser() {
  const hashedPassword = await hashPassword('password');
  
  const userQuery = `
    INSERT INTO users (name, email, password, role, "isEmailVerified", "createdAt", "updatedAt")
    VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
    ON CONFLICT (email) DO UPDATE SET
      name = EXCLUDED.name,
      password = EXCLUDED.password,
      role = EXCLUDED.role,
      "isEmailVerified" = EXCLUDED."isEmailVerified",
      "updatedAt" = NOW()
    RETURNING id;
  `;
  
  const userResult = await pool.query(userQuery, [
    'Test User',
    'user@example.com',
    hashedPassword,
    'user',
    true
  ]);
  
  console.log('✅ Test user created/updated');
  return userResult.rows[0].id;
}

async function createVendor(vendorNumber) {
  const hashedPassword = await hashPassword('password');
  const vendorEmail = `vendor_${vendorNumber}@gmail.com`;
  const vendorName = `Vendor ${vendorNumber}`;
  
  const userQuery = `
    INSERT INTO users (name, email, password, role, "isEmailVerified", "createdAt", "updatedAt")
    VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
    ON CONFLICT (email) DO UPDATE SET
      name = EXCLUDED.name,
      password = EXCLUDED.password,
      role = EXCLUDED.role,
      "isEmailVerified" = EXCLUDED."isEmailVerified",
      "updatedAt" = NOW()
    RETURNING id;
  `;
  
  const userResult = await pool.query(userQuery, [
    vendorName,
    vendorEmail,
    hashedPassword,
    'vendor',
    true
  ]);
  
  const userId = userResult.rows[0].id;
  
  const vendorQuery = `
    INSERT INTO vendors ("userId", "vendorName", description, "createdAt", "updatedAt")
    VALUES ($1, $2, $3, NOW(), NOW())
    ON CONFLICT ("userId") DO UPDATE SET
      "vendorName" = EXCLUDED."vendorName",
      description = EXCLUDED.description,
      "updatedAt" = NOW()
    RETURNING id;
  `;
  
  const vendorResult = await pool.query(vendorQuery, [
    userId,
    `${vendorName} Events`,
    `Professional event management company specializing in ${categories[vendorNumber % categories.length]} events.`
  ]);
  
  console.log(`✅ Vendor ${vendorNumber} created/updated`);
  return vendorResult.rows[0].id;
}

async function createEvent(vendorId, eventNumber) {
  const title = eventTitles[eventNumber % eventTitles.length];
  const description = eventDescriptions[eventNumber % eventDescriptions.length];
  const category = categories[eventNumber % categories.length];
  const location = locations[eventNumber % locations.length];
  const ticketPrice = Math.floor(Math.random() * 150) + 25;
  const availableTickets = Math.floor(Math.random() * 100) + 50;
  const capacity = availableTickets + Math.floor(Math.random() * 50) + 20; // Capacity is always higher than available tickets
  
  const eventDate = new Date();
  eventDate.setDate(eventDate.getDate() + Math.floor(Math.random() * 365) + 30);
  
  const eventQuery = `
    INSERT INTO events ("vendorId", title, description, date, location, category, "availableTickets", capacity, "ticketPrice", status, "createdAt", "updatedAt")
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
    RETURNING id;
  `;
  
  const eventResult = await pool.query(eventQuery, [
    vendorId,
    title,
    description,
    eventDate.toISOString(),
    location,
    category,
    availableTickets,
    capacity,
    ticketPrice,
    'approved'
  ]);
  
  return eventResult.rows[0].id;
}

async function seedDatabase() {
  try {
    console.log('🌱 Starting database seeding...');
    
    const adminId = await createAdmin();
    const testUserId = await createTestUser();
    
    const vendorIds = [];
    for (let i = 1; i <= 5; i++) {
      const vendorId = await createVendor(i);
      vendorIds.push(vendorId);
      
      console.log(`📅 Creating 20 events for vendor ${i}...`);
      for (let j = 1; j <= 20; j++) {
        await createEvent(vendorId, (i - 1) * 20 + j);
      }
      console.log(`✅ Created 20 events for vendor ${i}`);
    }
    
    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📋 Login Credentials:');
    console.log('Admin: admin@gmail.com / password');
    console.log('Test User: user@example.com / password');
    console.log('Vendor 1: vendor_1@gmail.com / password');
    console.log('Vendor 2: vendor_2@gmail.com / password');
    console.log('Vendor 3: vendor_3@gmail.com / password');
    console.log('Vendor 4: vendor_4@gmail.com / password');
    console.log('Vendor 5: vendor_5@gmail.com / password');
    console.log('\n📊 Summary:');
    console.log(`- 1 Admin user`);
    console.log(`- 1 Test user`);
    console.log(`- 5 Vendor users (all verified)`);
    console.log(`- 100 Events (20 per vendor, all approved)`);
    
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('\n✅ Seeding completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = { seedDatabase }; 