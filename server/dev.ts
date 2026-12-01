import 'dotenv/config';
import express from 'express';
import handler from '../api/trpc';
import health from '../api/health';
const app=express();
app.use('/api/trpc', (req,res)=>{req.url='/api/trpc'+req.url;void handler(req,res);});
app.get('/api/health',health);
app.listen(3002,'127.0.0.1',()=>console.log('API de pruebas: http://127.0.0.1:3002'));
