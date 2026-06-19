#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 ElectroShop Setup Assistant');
console.log('================================');

// Check if Node.js is installed
try {
  const nodeVersion = execSync('node --version', { encoding: 'utf8' });
  console.log(`✅ Node.js version: ${nodeVersion.trim()}`);
} catch (error) {
  console.error('❌ Node.js is not installed. Please install Node.js v14 or higher.');
  process.exit(1);
}

// Check if MySQL is installed
try {
  execSync('mysql --version', { encoding: 'utf8' });
  console.log('✅ MySQL is installed');
} catch (error) {
  console.error('❌ MySQL is not installed. Please install MySQL v8 or higher.');
  process.exit(1);
}

// Create .env file if it doesn't exist
const envPath = path.join(__dirname, '.env');
const envExamplePath = path.join(__dirname, '.env.example');

if (!fs.existsSync(envPath)) {
  if (fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath);
    console.log('✅ Created .env file from .env.example');
    console.log('⚠️  Please update .env with your database credentials');
  } else {
    console.log('⚠️  Creating basic .env file...');
    const envContent = `# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=electronics_ecommerce

# JWT Secret
JWT_SECRET=your_jwt_secret_key_here_change_this_in_production

# Server Configuration
PORT=5000
NODE_ENV=development

# File Upload Configuration
MAX_FILE_SIZE=5000000
UPLOAD_PATH=./uploads
`;
    fs.writeFileSync(envPath, envContent);
    console.log('✅ Created .env file');
    console.log('⚠️  Please update .env with your database credentials');
  }
} else {
  console.log('✅ .env file already exists');
}

// Create uploads directory if it doesn't exist
const uploadsPath = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
  console.log('✅ Created uploads directory');
} else {
  console.log('✅ Uploads directory already exists');
}

console.log('\n📋 Next Steps:');
console.log('1. Update .env with your MySQL credentials');
console.log('2. Create MySQL database: CREATE DATABASE electronics_ecommerce;');
console.log('3. Import database schema: mysql -u root -p electronics_ecommerce < database/schema.sql');
console.log('4. Install backend dependencies: npm install');
console.log('5. Install frontend dependencies: npm run install-client');
console.log('6. Start the application: npm start');
console.log('\n🎉 Setup complete! Follow the next steps to get started.');
