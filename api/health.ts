import type {IncomingMessage,ServerResponse} from 'node:http';
export default function handler(_req:IncomingMessage,res:ServerResponse){
  res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
  const configured=Boolean(process.env.VITE_SUPABASE_URL&&process.env.VITE_SUPABASE_PUBLISHABLE_KEY);
  res.statusCode=configured?200:503;res.end(JSON.stringify({ok:configured,application:'Control de material',database:'Supabase',authentication:'Supabase Auth'}));
}
