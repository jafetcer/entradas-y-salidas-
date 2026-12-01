import {nodeHTTPRequestHandler} from '@trpc/server/adapters/node-http';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {appRouter} from '../server/routers.js';
import {createContext} from '../server/trpc.js';
export default async function handler(req:IncomingMessage&{query?:Record<string,unknown>},res:ServerResponse){
  res.setHeader('Cache-Control','private, no-store');
  const url=new URL(req.url||'/', 'http://localhost');
  const raw=req.query?.path||url.searchParams.get('path');
  const path=Array.isArray(raw)?raw.join('/'):typeof raw==='string'?raw:url.pathname.replace(/^\/api\/trpc\/?/,'');
  if(!path){res.statusCode=404;res.end(JSON.stringify({error:'Procedimiento no encontrado'}));return;}
  await nodeHTTPRequestHandler({req,res,path,router:appRouter,createContext:()=>createContext({req}),onError:({error})=>{if(error.code==='INTERNAL_SERVER_ERROR')console.error('[API]',error.code);}});
}
