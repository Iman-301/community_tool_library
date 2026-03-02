import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { JwtPayload, User, PublicUser } from '../types';
import { config } from './config';

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function comparePassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, config.jwtSecret) as JwtPayload;
}

export function toPublicUser(user: User): PublicUser {
  const { password_hash, ...rest } = user;
  return rest;
}
