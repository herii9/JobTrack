// Entry point server backend JobTrack; default bind ke 127.0.0.1 agar hanya bisa diakses lokal sesuai PRD Bagian 10.

import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.PORT, env.HOST, () => {
  console.log(`JobTrack backend berjalan di http://${env.HOST}:${env.PORT}`);
});
