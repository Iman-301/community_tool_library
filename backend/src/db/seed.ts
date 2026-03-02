import db from './database';
import { hashPassword } from '../utils/auth';

console.log('Seeding database...');

// Clear existing data
db.exec(`
  DELETE FROM ratings;
  DELETE FROM borrow_requests;
  DELETE FROM tools;
  DELETE FROM users;
`);

const insertUser = db.prepare(`
  INSERT INTO users (email, password_hash, name, neighborhood, role)
  VALUES (?, ?, ?, ?, ?)
`);

const insertTool = db.prepare(`
  INSERT INTO tools (owner_id, name, description, category, condition, neighborhood, deposit, image_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const seedTx = db.transaction(() => {
  // Users (password: "password123" for all)
  const hash = hashPassword('password123');

  const admin = insertUser.run('admin@example.com', hash, 'Admin User', 'Downtown', 'admin');
  const alice = insertUser.run('alice@example.com', hash, 'Alice Johnson', 'Riverside', 'user');
  const bob = insertUser.run('bob@example.com', hash, 'Bob Smith', 'Oak Hill', 'user');
  const carol = insertUser.run('carol@example.com', hash, 'Carol Davis', 'Riverside', 'user');

  const aliceId = alice.lastInsertRowid as number;
  const bobId = bob.lastInsertRowid as number;
  const carolId = carol.lastInsertRowid as number;

  // Tools
  insertTool.run(aliceId, 'Cordless Drill', '18V DeWalt with two batteries and charger', 'Power Tools', 'excellent', 'Riverside', 20, 'https://images.unsplash.com/photo-1504148455328-c376907d081c?w=400');
  insertTool.run(aliceId, 'Circular Saw', '7.25" blade, corded', 'Power Tools', 'good', 'Riverside', 30, 'https://images.unsplash.com/photo-1572981779307-38b8cabb2407?w=400');
  insertTool.run(aliceId, 'Pressure Washer', 'Electric 1800 PSI', 'Outdoor', 'good', 'Riverside', 25, null);

  insertTool.run(bobId, 'Ladder 8ft', 'Aluminum step ladder', 'Ladders & Scaffolding', 'excellent', 'Oak Hill', null, 'https://images.unsplash.com/photo-1595246140520-4c15b24d7b2a?w=400');
  insertTool.run(bobId, 'Tile Saw', 'Wet tile saw with stand', 'Power Tools', 'fair', 'Oak Hill', 40, null);
  insertTool.run(bobId, 'Wheelbarrow', 'Steel 6 cu ft', 'Outdoor', 'good', 'Oak Hill', null, null);

  insertTool.run(carolId, 'Socket Wrench Set', 'Metric + SAE, 120 pieces', 'Hand Tools', 'excellent', 'Riverside', 10, 'https://images.unsplash.com/photo-1609205807107-171cfd4a7b6e?w=400');
  insertTool.run(carolId, 'Miter Saw', '12" compound miter saw', 'Power Tools', 'good', 'Riverside', 35, null);
  insertTool.run(carolId, 'Shop Vac', '16 gallon wet/dry', 'Cleaning', 'good', 'Riverside', null, null);

  console.log('Seed complete:');
  console.log('  Admin: admin@example.com / password123');
  console.log('  Users: alice@example.com, bob@example.com, carol@example.com / password123');
});

seedTx();
db.close();
