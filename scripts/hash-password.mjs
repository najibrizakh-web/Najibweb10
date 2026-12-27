import crypto from 'node:crypto';
import readline from 'node:readline';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

const argPassword = process.argv[2];

if (argPassword && argPassword.length > 0) {
  if (argPassword.length < 8) {
    console.error('Error: Please use a password with at least 8 characters.');
    process.exit(1);
  }
  console.log(hashPassword(argPassword));
  process.exit(0);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Enter admin password to hash (min 8 chars): ', (answer) => {
  rl.close();
  const trimmed = answer.trim();
  if (trimmed.length < 8) {
    console.error('Error: Please use a password with at least 8 characters.');
    process.exit(1);
  }
  console.log('\nADMIN_PASSWORD_HASH=');
  console.log(hashPassword(trimmed));
});
