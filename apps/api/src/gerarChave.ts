// Gera chaves seguras para o .env: npm run gen:key -w apps/api
import { randomBytes } from 'node:crypto';
console.log(`JWT_SECRET=${randomBytes(48).toString('base64url')}`);
console.log(`ENCRYPTION_KEY=${randomBytes(32).toString('base64')}`);
