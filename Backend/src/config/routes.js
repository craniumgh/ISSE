import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

//==================================== Import Routes ==============================

import api_routes from "../routes/api.js";
import admin_routes from "../routes/admin.js";

import configureSocketIO from "../utils/socket.js";
import configureSupportSocket from "./supportSocket.js";
import { localizedResponseMiddleware } from "../middleware/localizedResponse.js";

//==================================== configureApp ==============================

const configureApp = (app) => {
  app.use(express.json({ limit: '500mb' }));
  app.use(express.urlencoded({ extended: true, limit: '500mb' }));
  app.use(cookieParser());
  app.use(localizedResponseMiddleware);
  app.use(cors({
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "user-type", "x-requested-with", "Accept-Language", "language"]
  }));

  app.use("/api", api_routes);
  app.use("/", api_routes);
  app.use("/admin", admin_routes);
};

export const configureSocket = (io) => {
  configureSocketIO(io);
  configureSupportSocket(io);
};

export default configureApp;
