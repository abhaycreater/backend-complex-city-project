import dotenv from 'dotenv';
import connectDb from './db/server.js';

dotenv.config();

connectDb();