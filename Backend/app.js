import 'dotenv/config';
import fs from 'fs';
import path from "path";
import http from "http";
import https from "https";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import configureApp, { configureSocket } from "./src/config/routes.js";


import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT;
const NODE_ENV = process.env.NODE_ENV;

const app = express();

const server = http.createServer(app);


const io = new Server(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "user-type", "Accept-Language", "language"]
  },
  allowEIO3: true,
  transports: ['websocket', 'polling'],
  upgrade: true,
  rememberUpgrade: true,
  pingTimeout: 120000,
  pingInterval: 30000,
  connectTimeout: 60000,
  maxHttpBufferSize: 5e8,
  allowUpgrades: true,
  perMessageDeflate: false
});

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, 'src', 'views'));

// CORS must be before static files for PWA/Web to load images
app.use(cors({
  origin: true,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "user-type", "x-requested-with", "Accept-Language", "language"]
}));

app.use(express.static(__dirname + '/public'));
app.use('/uploads', express.static(path.join(__dirname, 'src/uploads')));


app.set("io", io);

(async () => {
  configureApp(app);
  configureSocket(io);
})();

let socketIO = io;

app.get("/", (req, res) => {
  return res.send("Isse backend");
});

let useHttps = false;
let options = {};

if (NODE_ENV === 'production') {
  try {
    const keyPath = process.env.SSL_KEY;
    const certPath = process.env.SSL_CERT;

    if (keyPath && certPath && fs.existsSync(keyPath) && fs.existsSync(certPath)) {
      options = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      };
      useHttps = true;
    } else {
      console.warn("⚠️ Production mode active, but SSL certificates were not found at the configured paths. Falling back to HTTP.");
    }
  } catch (error) {
    console.error("❌ Failed to load SSL certificates, falling back to HTTP:", error.message);
  }
}

if (useHttps) {
  const httpsServer = https.createServer(options, app);

  const prodSocketIO = new Server(httpsServer, {
    cors: {
      origin: true,
      methods: ["GET", "POST", "PUT", "DELETE"],
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization", "user-type", "x-requested-with", "Accept-Language", "language"]
    },
    allowEIO3: true,
    transports: ['websocket', 'polling'],
    upgrade: true,
    rememberUpgrade: true,
    pingTimeout: 120000,
    pingInterval: 30000,
    connectTimeout: 60000,
    maxHttpBufferSize: 5e8,
    allowUpgrades: true,
    perMessageDeflate: false
  });

  socketIO = prodSocketIO;

  configureSocket(prodSocketIO);

  prodSocketIO.on('connect_error', (error) => {
    console.error(`Production Socket.IO connection error: ${error}`);
  });

  httpsServer.listen(PORT, () => {
    console.log(`HTTPS server is running on port ${PORT}`);
  });
} else {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server Connected on port ${PORT}!`);
  });

  io.on('connection', (socket) => {
    console.log('Development Socket.IO connection active.');
  });

  io.on('connect_error', (error) => {
    console.error('❌ Development Socket.IO connection error:', error);
  });
}

export { io, app, server, socketIO }
