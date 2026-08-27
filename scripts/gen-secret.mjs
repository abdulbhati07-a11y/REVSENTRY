#!/usr/bin/env node
/**
 * Generate a strong secret for SESSION_SECRET (or CRON_SECRET).
 *
 * Usage:  node scripts/gen-secret.mjs
 */
import { randomBytes } from 'node:crypto';

const secret = randomBytes(48).toString('hex');
console.log(secret);
